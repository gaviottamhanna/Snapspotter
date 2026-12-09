// Makes the public preview of a photo for sale (owner's request, 9 Dec 2026):
// a smaller copy with the seller's name and "SnapSpotter" printed across it, so the
// photo shown in the app is useless if someone saves it. The full photo stays private.
// Also records a fingerprint (SHA-256) of the full photo as proof of who uploaded it, and when.
//
// Deploy: supabase functions deploy make-sale-preview --no-verify-jwt
// The app calls it with the seller's own session, right after uploading.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { Image } from 'https://deno.land/x/imagescript@1.3.0/mod.ts';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const PREVIEW_WIDTH = 1000;
const FONT_URL = 'https://cdn.jsdelivr.net/fontsource/fonts/inter@latest/latin-700-normal.ttf';
let font: Uint8Array | null = null;

async function getFont() {
  if (font) return font;
  try {
    const res = await fetch(FONT_URL);
    if (res.ok) font = new Uint8Array(await res.arrayBuffer());
  } catch {
    // No font: the preview still gets the stripes, without words.
  }
  return font;
}

/** The mark: words repeated in slanted rows over the whole photo, plus a band at the bottom. */
async function watermark(img: Image, label: string) {
  const f = await getFont();
  const size = Math.max(22, Math.round(img.width / 28));
  if (f) {
    const light = Image.renderText(f, size, label, 0xffffffa8);
    const dark = Image.renderText(f, size, label, 0x00000070);
    // A square canvas around the words, so turning it doesn't cut the ends off.
    const side = light.width + 8;
    const tile = new Image(side, side);
    const top = Math.round((side - light.height) / 2);
    tile.composite(dark, 6, top + 2).composite(light, 4, top);
    const slanted = tile.rotate(-28, false);
    const stepX = Math.round(light.width * 1.3);
    const stepY = size * 7;
    for (let y = -slanted.height, row = 0; y < img.height + slanted.height; y += stepY, row++) {
      for (let x = -slanted.width + (row % 2) * Math.round(stepX / 2); x < img.width; x += stepX) {
        img.composite(slanted, x, y);
      }
    }
  } else {
    // Fallback: thin slanted stripes.
    for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
      if ((x + y) % 48 < 3) img.setPixelAt(x + 1, y + 1, (img.getPixelAt(x + 1, y + 1) & 0xffffff00) | 0x80);
    }
  }
  // Bottom band with the name, always readable.
  const bandH = Math.round(size * 1.8);
  const band = new Image(img.width, bandH).fill(0x00000099);
  img.composite(band, 0, img.height - bandH);
  if (f) {
    const text = Image.renderText(f, Math.round(size * 0.8), `© ${label}`, 0xffffffe6);
    img.composite(text, Math.round(size * 0.6), img.height - bandH + Math.round((bandH - text.height) / 2));
  }
  return img;
}

/** Latin letters only (the font has no Arabic); falls back to the app name. */
const latin = (s: string) => s.replace(/[^\x20-\x7E]/g, '').replace(/\s+/g, ' ').trim();

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: who, error } = await admin.auth.getUser(jwt);
  if (error || !who.user) return new Response('Unauthorized', { status: 401 });

  const { photo_id } = await req.json().catch(() => ({}));
  if (typeof photo_id !== 'string') return new Response('photo_id missing', { status: 400 });
  const { data: photo } = await admin.from('sale_photos').select('*').eq('id', photo_id).maybeSingle();
  if (!photo) return new Response('Not found', { status: 404 });
  const { data: adminRow } = await admin.from('admins').select('user_id').eq('user_id', who.user.id).maybeSingle();
  if (photo.owner_id !== who.user.id && !adminRow) return new Response('Not your photo', { status: 403 });

  // Seller's name for the mark.
  const table = photo.page_kind === 'studio' ? 'studios' : 'photographers';
  const nameCol = 'name';
  const { data: page } = await admin.from(table).select(nameCol).eq('id', photo.page_id).maybeSingle();
  const name = latin(String((page as Record<string, unknown> | null)?.[nameCol] ?? ''));
  const label = name ? `${name} · SnapSpotter` : 'SnapSpotter';

  const src = await admin.storage.from('sale-originals').download(photo.source_path);
  if (src.error || !src.data) return new Response('Photo file missing', { status: 400 });
  let img = (await Image.decode(new Uint8Array(await src.data.arrayBuffer()))) as Image;
  if (img.width > PREVIEW_WIDTH) img = img.resize(PREVIEW_WIDTH, Image.RESIZE_AUTO);
  img = await watermark(img, label);
  const jpeg = await img.encodeJPEG(78);

  const previewPath = `${photo.owner_id}/${photo.id}.jpg`;
  const up = await admin.storage.from('sale-previews').upload(previewPath, jpeg, { contentType: 'image/jpeg', upsert: true });
  if (up.error) return new Response(up.error.message, { status: 500 });
  const previewUrl = `${admin.storage.from('sale-previews').getPublicUrl(previewPath).data.publicUrl}?v=${Date.now()}`;

  // Fingerprint of the full photo: proof of ownership if it turns up elsewhere.
  let sha: string | null = null;
  const orig = await admin.storage.from('sale-originals').download(photo.original_path);
  if (orig.data) {
    const digest = await crypto.subtle.digest('SHA-256', await orig.data.arrayBuffer());
    sha = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  const { error: updError } = await admin
    .from('sale_photos')
    .update({ preview_url: previewUrl, original_sha256: sha, status: photo.status === 'processing' ? 'listed' : photo.status })
    .eq('id', photo.id);
  if (updError) return new Response(updError.message, { status: 500 });
  return Response.json({ ok: true, preview_url: previewUrl, sha256: sha });
});
