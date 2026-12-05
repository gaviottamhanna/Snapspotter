// Checks one uploaded photo for nudity and violence (PLAN.md Section 9 "Content moderation").
//
// Called by the database (trigger request_photo_check, via pg_net) for every new photo while
// app_settings photo_moderation = 'on'. Answers 'ok' or 'flagged'; flagged photos stay hidden
// and wait in Admin → Photo checks. On any error the photo stays 'pending' (also in that queue).
//
// Deploy:  supabase functions deploy moderate-photo --no-verify-jwt
// Key:     supabase secrets set GOOGLE_VISION_KEY=...   (Google Cloud → Cloud Vision API; SETUP_KEYS.md 2e)
import { createClient } from 'npm:@supabase/supabase-js@2';
import { VISION_URL, annotateBody, isOurStorage, parseAnnotate, verdict } from './safesearch.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const VISION_KEY = Deno.env.get('GOOGLE_VISION_KEY') ?? '';
const db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
const TABLES = new Set(['portfolio_photos', 'place_photos']);

/** Only the database (with the service key) may call this. Constant-time compare. */
function fromDatabase(req: Request): boolean {
  const got = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (got.length !== SERVICE_KEY.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ SERVICE_KEY.charCodeAt(i);
  return diff === 0;
}

function base64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

Deno.serve(async (req) => {
  if (req.method !== 'POST' || !fromDatabase(req)) return new Response('Forbidden', { status: 403 });
  if (!VISION_KEY) return Response.json({ error: 'NO_KEY' }, { status: 503 });
  const { table, id, url } = (await req.json().catch(() => ({}))) as { table?: string; id?: string; url?: string };
  if (!table || !TABLES.has(table) || !id || !url) return Response.json({ error: 'BAD_REQUEST' }, { status: 400 });
  if (!isOurStorage(url, SUPABASE_URL)) return Response.json({ error: 'NOT_OUR_STORAGE' }, { status: 400 });

  try {
    const img = await fetch(url);
    if (!img.ok) throw new Error(`photo ${img.status}`);
    const bytes = new Uint8Array(await img.arrayBuffer());
    const res = await fetch(`${VISION_URL}?key=${encodeURIComponent(VISION_KEY)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(annotateBody(base64(bytes))),
    });
    const parsed = parseAnnotate(await res.json());
    if ('error' in parsed) throw new Error(parsed.error);
    const { flagged, labels } = verdict(parsed.safe);
    // Only a photo still waiting is changed (an admin may have decided meanwhile; the url may have changed).
    const { error } = await db
      .from(table)
      .update({ moderation: flagged ? 'flagged' : 'ok', moderation_labels: labels, moderated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('url', url)
      .eq('moderation', 'pending');
    if (error) throw error;
    return Response.json({ ok: true, flagged });
  } catch (e) {
    console.error('moderate-photo', id, e instanceof Error ? e.message : e);
    return Response.json({ error: 'CHECK_FAILED' }, { status: 502 });
  }
});
