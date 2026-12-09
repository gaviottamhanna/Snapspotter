// Drafts a short photography story in English and Arabic for the Stories section (owner, 9 Dec 2026).
// Admins only. The draft is never published by itself: an admin reads, corrects and publishes it.
//
// Needs the secret ANTHROPIC_API_KEY (Supabase → Edge Functions → Secrets). Without it the
// function answers AI_NOT_CONFIGURED and the admin writes the story by hand.
// Deploy: supabase functions deploy story-draft --no-verify-jwt
import Anthropic from 'npm:@anthropic-ai/sdk';
import { createClient } from 'npm:@supabase/supabase-js@2';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const KINDS = ['tip', 'place', 'competition', 'story', 'spotlight'] as const;
type Kind = (typeof KINDS)[number];

const WHAT: Record<Kind, string> = {
  tip: 'one practical photography tip a beginner or a professional can use today',
  place: 'a photography spot (in Lebanon or elsewhere in the world): what to shoot there, the best light and season, and practical advice',
  competition: 'an international photography competition: who runs it, what it rewards, how to enter. Do not invent dates, prizes or fees; if you are not sure of them, tell readers to check the official website',
  story: 'the story behind a famous photograph or photographer, told accurately',
  spotlight: 'a short piece that celebrates a style or genre of photography',
};

const SYSTEM = `You write short pieces for SnapSpotter, a Lebanese app that connects people with photographers, studios and photo spots.
Write for a general audience who loves photography. Be accurate: never invent facts, dates, numbers, prizes or quotes. When unsure, say so plainly or leave it out.
Write the English version first, then the Arabic version: Modern Standard Arabic, natural (not a word-for-word translation), with the same facts.
Each body is 120 to 220 words, in short paragraphs, plain text without markdown, headings or emojis.
Titles are short and clear (under 70 characters).`;

const SCHEMA = {
  type: 'object',
  properties: {
    title_en: { type: 'string' },
    body_en: { type: 'string' },
    title_ar: { type: 'string' },
    body_ar: { type: 'string' },
    link_url: { type: 'string', description: 'Official website when you are sure of it (https), otherwise an empty string' },
  },
  required: ['title_en', 'body_en', 'title_ar', 'body_ar', 'link_url'],
  additionalProperties: false,
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: who, error } = await admin.auth.getUser(jwt);
  if (error || !who.user) return json({ error: 'NOT_SIGNED_IN' }, 401);
  const { data: isAdmin } = await admin.from('admins').select('user_id').eq('user_id', who.user.id).maybeSingle();
  if (!isAdmin) return json({ error: 'ADMINS_ONLY' }, 403);

  if (!Deno.env.get('ANTHROPIC_API_KEY')) return json({ error: 'AI_NOT_CONFIGURED' }, 503);

  const body = (await req.json().catch(() => ({}))) as { topic?: string; kind?: string };
  const topic = String(body.topic ?? '').trim().slice(0, 300);
  const kind: Kind = (KINDS as readonly string[]).includes(String(body.kind)) ? (body.kind as Kind) : 'tip';
  if (topic.length < 3) return json({ error: 'TOPIC_MISSING' }, 400);

  const client = new Anthropic();
  try {
    // If the model declines (a safety check), the API retries on a fallback model in the same call.
    const res = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      max_tokens: 16000,
      system: SYSTEM,
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
      messages: [{ role: 'user', content: `Write ${WHAT[kind]}.\nTopic: ${topic}` }],
    });
    if (res.stop_reason === 'refusal') return json({ error: 'AI_REFUSED' }, 422);
    const text = res.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
    const draft = JSON.parse(text) as Record<string, string>;
    const link = /^https:\/\//.test(draft.link_url ?? '') ? draft.link_url : null;
    return json({ title_en: draft.title_en, body_en: draft.body_en, title_ar: draft.title_ar, body_ar: draft.body_ar, link_url: link, kind });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return json({ error: 'AI_BUSY' }, 429);
    if (e instanceof Anthropic.AuthenticationError) return json({ error: 'AI_NOT_CONFIGURED' }, 503);
    if (e instanceof Anthropic.APIError) return json({ error: 'AI_FAILED', detail: e.message }, 502);
    return json({ error: 'AI_FAILED' }, 500);
  }
});
