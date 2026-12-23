// Sends queued notifications (public.notifications) to phones through Expo's push service.
//
// Called every minute by pg_cron (migration 20261205000500) with the service role key.
// Deploy:  supabase functions deploy send-push --no-verify-jwt
// Optional secret for higher Expo limits: supabase secrets set EXPO_ACCESS_TOKEN=<token>
// Admin emails for new reports and ID checks (optional, via Resend):
//   supabase secrets set RESEND_API_KEY=<key> ADMIN_EMAIL_FROM="SnapSpotter <alerts@your-domain>"
import { createClient } from 'npm:@supabase/supabase-js@2';

const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const db = createClient(Deno.env.get('SUPABASE_URL')!, SERVICE_KEY, { auth: { persistSession: false } });
const EXPO_TOKEN = Deno.env.get('EXPO_ACCESS_TOKEN');
const RESEND_KEY = Deno.env.get('RESEND_API_KEY');
const EMAIL_FROM = Deno.env.get('ADMIN_EMAIL_FROM');

/** Admin notifications also go out by email, so a report is seen even with the phone off. */
async function emailAdmins(rows: Row[]) {
  if (!RESEND_KEY || !EMAIL_FROM) return;
  const adminRows = rows.filter((r) => r.kind === 'admin');
  if (!adminRows.length) return;
  const { data: admins } = await db.from('admins').select('user_id');
  const ids = new Set((admins ?? []).map((a) => a.user_id));
  for (const r of adminRows) {
    if (!ids.has(r.user_id)) continue; // warnings to users are push only
    const { data } = await db.auth.admin.getUserById(r.user_id);
    const to = data.user?.email;
    if (!to) continue;
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: EMAIL_FROM, to, subject: r.data?.title ?? 'SnapSpotter admin', text: `${r.data?.body ?? ''}\n\nOpen the app: Account → Admin dashboard.` }),
    }).catch(() => {});
  }
}
const MAX_ATTEMPTS = 5;

type Row = { id: number; user_id: string; kind: string; data: Record<string, string>; attempts: number };
type Lang = 'en' | 'ar';

/** Title and text of each kind of notification, in English and Arabic. */
const TEXT: Record<string, Record<Lang, (d: Record<string, string>) => [string, string]>> = {
  message: {
    en: (d) => [d.from || 'New message', d.preview ?? ''],
    ar: (d) => [d.from || 'رسالة جديدة', d.preview ?? ''],
  },
  inquiry: {
    en: (d) => ['New inquiry', `${d.from || 'Someone'} sent an inquiry about ${d.target}.`],
    ar: (d) => ['استفسار جديد', `أرسل ${d.from || 'أحدهم'} استفساراً عن ${d.target}.`],
  },
  collab: {
    en: (d) => ['Collaboration invite', `${d.from || 'Someone'} invited you to collaborate.`],
    ar: (d) => ['دعوة للتعاون', `دعاك ${d.from || 'أحدهم'} للتعاون.`],
  },
  approved: {
    en: (d) => ['Your page is live', `${d.name} was approved and is now visible on SnapSpotter.`],
    ar: (d) => ['صفحتك منشورة', `تمت الموافقة على ${d.name} وأصبح ظاهراً على SnapSpotter.`],
  },
  rejected: {
    en: (d) => ['Changes needed', `${d.name} was not approved yet. Open the app to see what to change.`],
    ar: (d) => ['مطلوب تعديلات', `لم تتم الموافقة على ${d.name} بعد. افتح التطبيق لمعرفة ما يجب تعديله.`],
  },
  billing: {
    en: () => ['Payment failed', 'Top up your Whish / card balance to keep your page live.'],
    ar: () => ['فشل الدفع', 'اشحن رصيد Whish أو بطاقتك لتبقى صفحتك ظاهرة.'],
  },
  sale_screenshot: {
    en: (d) => ['Screenshot of your photo', `Someone took a screenshot of your photo for sale${d.title ? ` "${d.title}"` : ''}. It carries your mark.`],
    ar: (d) => ['لقطة شاشة لصورتك', `أخذ أحدهم لقطة شاشة لصورتك المعروضة للبيع${d.title ? ` «${d.title}»` : ''}. الصورة تحمل علامتك.`],
  },
  gem_approved: {
    en: (d) => ['Your Hidden Gem was approved', `"${d.title}" earned you ${d.points} points.`],
    ar: (d) => ['تمت الموافقة على جوهرتك المخفية', `ربحت ${d.points} نقطة عن «${d.title}».`],
  },
  gem_rejected: {
    en: (d) => ['Hidden Gem not approved', `"${d.title}" was not approved. Open the app to see why.`],
    ar: (d) => ['لم تتم الموافقة على الجوهرة المخفية', `لم تتم الموافقة على «${d.title}». افتح التطبيق لمعرفة السبب.`],
  },
  code_used: {
    en: (d) => ['Discount code used', `Your ${d.percent}% code ${d.code} was used for a booking.`],
    ar: (d) => ['تم استخدام رمز الخصم', `استُخدم رمز الخصم ${d.code} (${d.percent}٪) في حجز.`],
  },
  referral: {
    en: (d) => ['Your friend is live', `${d.name} joined SnapSpotter with your code: +${d.points} points.`],
    ar: (d) => ['صديقك أصبح على التطبيق', `انضمّ ${d.name} إلى SnapSpotter برمزك: +${d.points} نقطة.`],
  },
  admin: {
    en: (d) => [d.title || 'SnapSpotter admin', d.body || 'Something needs your attention.'],
    ar: (d) => [d.title || 'إدارة SnapSpotter', d.body || 'هناك ما يحتاج انتباهك.'],
  },
};

function authorized(req: Request) {
  const got = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (got.length !== SERVICE_KEY.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ SERVICE_KEY.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (!authorized(req)) return new Response('Unauthorized', { status: 401 });

  const { data: rows, error } = await db
    .from('notifications')
    .select('id,user_id,kind,data,attempts')
    .is('sent_at', null)
    .lt('attempts', MAX_ATTEMPTS)
    .order('created_at')
    .limit(300);
  if (error) return new Response(error.message, { status: 500 });
  if (!rows?.length) return Response.json({ sent: 0 });

  await emailAdmins(rows as Row[]);
  const users = [...new Set(rows.map((r) => r.user_id))];
  const [{ data: tokens }, { data: profiles }] = await Promise.all([
    db.from('push_tokens').select('token,user_id').in('user_id', users),
    db.from('profiles').select('id,language').in('id', users),
  ]);
  const langOf = new Map((profiles ?? []).map((p) => [p.id, (p.language === 'ar' ? 'ar' : 'en') as Lang]));
  const tokensOf = new Map<string, string[]>();
  for (const t of tokens ?? []) tokensOf.set(t.user_id, [...(tokensOf.get(t.user_id) ?? []), t.token]);

  // One Expo message per phone; remember which notification each belongs to.
  const messages: { to: string; title: string; body: string; data: Record<string, string>; sound: 'default'; channelId: string; badge?: number }[] = [];
  const owner: number[] = [];
  const noPhone: number[] = [];
  for (const r of rows as Row[]) {
    const to = tokensOf.get(r.user_id) ?? [];
    if (!to.length) {
      noPhone.push(r.id);
      continue;
    }
    const text = TEXT[r.kind] ?? TEXT.admin;
    const [title, body] = text[langOf.get(r.user_id) ?? 'en'](r.data ?? {});
    for (const token of to) {
      // Owner (23 Dec 2026): only a new message puts a mark on the app icon; the app clears it once read.
      messages.push({ to: token, title, body, data: { url: r.data?.url ?? '/' }, sound: 'default', channelId: 'default', ...(r.kind === 'message' ? { badge: 1 } : {}) });
      owner.push(r.id);
    }
  }

  const sent = new Set<number>();
  const failed = new Map<number, string>();
  const deadTokens: string[] = [];
  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100);
    try {
      const res = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(EXPO_TOKEN ? { Authorization: `Bearer ${EXPO_TOKEN}` } : {}) },
        body: JSON.stringify(chunk),
      });
      const json = await res.json();
      const tickets: { status: string; message?: string; details?: { error?: string } }[] = json.data ?? [];
      tickets.forEach((tk, j) => {
        const id = owner[i + j];
        if (tk.status === 'ok') sent.add(id);
        else {
          failed.set(id, tk.message ?? 'error');
          if (tk.details?.error === 'DeviceNotRegistered') deadTokens.push(chunk[j].to);
        }
      });
      if (!res.ok && !tickets.length) chunk.forEach((_, j) => failed.set(owner[i + j], `HTTP ${res.status}`));
    } catch (e) {
      chunk.forEach((_, j) => failed.set(owner[i + j], String(e)));
    }
  }

  const now = new Date().toISOString();
  // Sent to at least one phone, or nobody has a phone registered: done.
  const done = [...new Set([...sent, ...noPhone])];
  if (done.length) await db.from('notifications').update({ sent_at: now }).in('id', done);
  for (const [id, msg] of failed) {
    if (sent.has(id)) continue;
    const row = (rows as Row[]).find((r) => r.id === id)!;
    await db.from('notifications').update({ attempts: row.attempts + 1, error: msg.slice(0, 500) }).eq('id', id);
  }
  if (deadTokens.length) await db.from('push_tokens').delete().in('token', deadTokens);

  return Response.json({ sent: sent.size, withoutPhone: noPhone.length, failed: failed.size });
});
