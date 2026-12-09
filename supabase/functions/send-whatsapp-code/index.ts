// Sends sign-in codes on WhatsApp through Meta's WhatsApp Business (Cloud) API, without Twilio.
// Owner (9 Dec 2026): Twilio could not reach her Lebanese number; codes go by WhatsApp instead.
//
// Supabase calls this function as its "Send SMS" Auth Hook: every phone code (the app's WhatsApp
// choice) comes here with the code, and we send it with an approved Authentication template.
//
// Secrets (Supabase → Edge Functions → Secrets; never in the app or in the code):
//   WHATSAPP_TOKEN        permanent access token of a Meta system user
//   WHATSAPP_PHONE_ID     the WhatsApp phone number ID (not the phone number)
//   WHATSAPP_TEMPLATE     name of the approved Authentication template (default: snapspotter_code)
//   WHATSAPP_LANG         the template's language code (default: en)
//   SEND_SMS_HOOK_SECRET  the hook secret Supabase shows when the Send SMS hook is created (v1,whsec_...)
// Deploy: supabase functions deploy send-whatsapp-code --no-verify-jwt
import { Webhook } from 'npm:standardwebhooks@1.0.0';

const GRAPH = 'https://graph.facebook.com/v21.0';

const fail = (status: number, message: string) =>
  new Response(JSON.stringify({ error: { http_code: status, message } }), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return fail(405, 'POST only');
  const body = await req.text();

  // Only Supabase Auth may call this (signed with the hook secret).
  const secret = (Deno.env.get('SEND_SMS_HOOK_SECRET') ?? '').replace(/^v1,whsec_/, '');
  if (!secret) return fail(500, 'WhatsApp codes are not set up yet');
  let payload: { user?: { phone?: string }; sms?: { otp?: string } };
  try {
    payload = new Webhook(secret).verify(body, Object.fromEntries(req.headers)) as typeof payload;
  } catch {
    return fail(401, 'Bad signature');
  }

  const token = Deno.env.get('WHATSAPP_TOKEN');
  const phoneId = Deno.env.get('WHATSAPP_PHONE_ID');
  if (!token || !phoneId) return fail(500, 'WhatsApp codes are not set up yet');
  const to = (payload.user?.phone ?? '').replace(/\D/g, '');
  const otp = payload.sms?.otp ?? '';
  if (!to || !/^\d{4,10}$/.test(otp)) return fail(400, 'Missing phone or code');

  const res = await fetch(`${GRAPH}/${phoneId}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to,
      type: 'template',
      template: {
        name: Deno.env.get('WHATSAPP_TEMPLATE') || 'snapspotter_code',
        language: { code: Deno.env.get('WHATSAPP_LANG') || 'en' },
        components: [
          { type: 'body', parameters: [{ type: 'text', text: otp }] },
          // The "Copy code" button of an Authentication template carries the code too.
          { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: otp }] },
        ],
      },
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    console.error('WhatsApp send failed', res.status, detail.slice(0, 500));
    return fail(502, 'Could not send the WhatsApp code');
  }
  return new Response('{}', { headers: { 'Content-Type': 'application/json' } });
});
