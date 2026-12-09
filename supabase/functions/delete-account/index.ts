// Deletes the signed-in user's account and data (Account → Delete account).
//
// Deploy: supabase functions deploy delete-account
// The app calls it with the user's own session. It removes the user's files from
// storage, then the auth user; the database cascades to profile, pages, photos,
// messages, inquiries, saved items, reviews, contacts and tokens. Reports the user
// filed or received are kept without the account (needed to keep scams from
// coming back), as the privacy policy says.
import { createClient } from 'npm:@supabase/supabase-js@2';

const url = Deno.env.get('SUPABASE_URL')!;
const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const BUCKETS = ['portfolio', 'places', 'id-documents', 'sale-originals', 'sale-previews'];

async function removeFolder(bucket: string, folder: string) {
  // Lists in pages of 1000 and removes everything under "<user id>/".
  for (;;) {
    const { data, error } = await admin.storage.from(bucket).list(folder, { limit: 1000 });
    if (error || !data?.length) return;
    await admin.storage.from(bucket).remove(data.map((f) => `${folder}/${f.name}`));
    if (data.length < 1000) return;
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: who, error } = await admin.auth.getUser(jwt);
  if (error || !who.user) return new Response('Unauthorized', { status: 401 });
  const uid = who.user.id;

  const body = await req.json().catch(() => ({}));
  if (body?.confirm !== 'DELETE') return new Response('Confirmation missing', { status: 400 });

  for (const b of BUCKETS) await removeFolder(b, uid);
  // Keep reports as anonymous records (the foreign keys set the user to null).
  await admin.from('reports').update({ note: null }).eq('reporter_id', uid);
  const { error: delError } = await admin.auth.admin.deleteUser(uid);
  if (delError) return new Response(delError.message, { status: 500 });
  return Response.json({ deleted: true });
});
