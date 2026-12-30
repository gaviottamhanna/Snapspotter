/**
 * Photo upload on the website. The app's way opens every photo at full size, several at a time.
 * iPhone browsers refuse pictures above about 16 megapixels there (new iPhones take 24) and run out
 * of memory, so nothing was sent (owner, 30 Dec 2026). Here the browser draws each photo straight at
 * the size we need, one after the other.
 */
import { sb } from '@/lib/supabase';
import { FULL_WIDTH, THUMB_WIDTH, type Bucket, type Uploaded } from '../../../../src/lib/upload';

export { FULL_WIDTH, THUMB_WIDTH, isLocalUri, removeStoredPhoto, type Bucket, type Uploaded } from '../../../../src/lib/upload';

function open(uri: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (/^https?:/.test(uri)) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('PHOTO_UNREADABLE'));
    img.src = uri;
  });
}

async function draw(uri: string, maxWidth: number, quality: number): Promise<string> {
  const img = await open(uri);
  const scale = Math.min(1, maxWidth / img.naturalWidth, 4096 / img.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('PHOTO_CANVAS');
    ctx.fillStyle = '#fff'; // a see-through picture gets a white background, not black
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', quality));
    if (!blob) throw new Error('PHOTO_ENCODE');
    return URL.createObjectURL(blob);
  } finally {
    // Gives the memory back at once; Safari is slow to do it by itself.
    canvas.width = 0;
    canvas.height = 0;
    img.src = '';
  }
}

let queue: Promise<unknown> = Promise.resolve();
export function compressForUpload(uri: string, maxWidth: number, quality: number): Promise<string> {
  const job = queue.then(() => draw(uri, maxWidth, quality));
  queue = job.catch(() => undefined);
  return job;
}

export async function readBytes(uri: string): Promise<ArrayBuffer> {
  const data = await (await fetch(uri)).arrayBuffer();
  URL.revokeObjectURL(uri);
  return data;
}

/** Sends a file; a connection that drops for a moment gets a second chance. */
async function send(bucket: string, path: string, data: ArrayBuffer, opts: { contentType: string; upsert: boolean; cacheControl?: string }) {
  for (let last = false; ; last = true) {
    const { error } = await sb().storage.from(bucket).upload(path, data, opts);
    if (!error) return;
    // Safari says "Load failed" where other browsers say "Failed to fetch".
    const offline = /load failed|fetch|network|connection/i.test(error.message);
    if (!offline) throw error;
    if (last) throw new Error('network: photo not sent');
    await new Promise((r) => setTimeout(r, 1200));
  }
}

export async function uploadPhoto(bucket: Bucket, userId: string, photoId: string, localUri: string): Promise<Uploaded> {
  const full = await compressForUpload(localUri, FULL_WIDTH, 0.8);
  const thumb = await compressForUpload(full, THUMB_WIDTH, 0.7);
  const path = `${userId}/${photoId}.jpg`;
  const thumbPath = `${userId}/${photoId}_thumb.jpg`;
  const opts = { contentType: 'image/jpeg', upsert: true, cacheControl: '31536000' };
  const [a, b] = [await readBytes(full), await readBytes(thumb)];
  await Promise.all([send(bucket, path, a, opts), send(bucket, thumbPath, b, opts)]);
  const store = sb().storage.from(bucket);
  return { path, url: store.getPublicUrl(path).data.publicUrl, thumbUrl: store.getPublicUrl(thumbPath).data.publicUrl };
}

export async function uploadIdDocument(userId: string, name: 'front' | 'back' | 'selfie', localUri: string): Promise<string> {
  const path = `${userId}/${name}-${Date.now()}.jpg`;
  await send('id-documents', path, await readBytes(await compressForUpload(localUri, FULL_WIDTH, 0.85)), { contentType: 'image/jpeg', upsert: true });
  return path;
}
