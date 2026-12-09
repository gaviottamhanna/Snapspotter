import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';
import { sb } from './supabase';

export type Bucket = 'portfolio' | 'places';
export type Uploaded = { url: string; thumbUrl: string; path: string };

export const FULL_WIDTH = 1600;
export const THUMB_WIDTH = 400;

/** True for a photo that is still only on this device. */
export const isLocalUri = (uri: string) => !/^https?:\/\//.test(uri) && !uri.startsWith('/preview/');

/** Resize (never upscale) and re-encode as JPEG. Phone photos of 4–8 MB become ~300 KB. */
async function compress(uri: string, maxWidth: number, quality: number): Promise<string> {
  const ctx = ImageManipulator.manipulate(uri);
  const probe = await ctx.renderAsync();
  if (probe.width > maxWidth) ctx.resize({ width: maxWidth });
  const ref = probe.width > maxWidth ? await ctx.renderAsync() : probe;
  const out = await ref.saveAsync({ compress: quality, format: SaveFormat.JPEG });
  return out.uri;
}

async function bytes(uri: string): Promise<ArrayBuffer> {
  if (Platform.OS === 'web') return (await fetch(uri)).arrayBuffer();
  return new File(uri).arrayBuffer();
}

/**
 * Compress a local photo and upload it with a thumbnail to Supabase Storage under
 * "<user id>/<photo id>.jpg" (storage policies only allow your own folder).
 */
export async function uploadPhoto(bucket: Bucket, userId: string, photoId: string, localUri: string): Promise<Uploaded> {
  const client = sb();
  // The thumbnail is made from the small copy: decoding a 12 MP photo once instead of twice is faster.
  const full = await compress(localUri, FULL_WIDTH, 0.8);
  const thumb = await compress(full, THUMB_WIDTH, 0.7);
  const path = `${userId}/${photoId}.jpg`;
  const thumbPath = `${userId}/${photoId}_thumb.jpg`;
  const opts = { contentType: 'image/jpeg', upsert: true, cacheControl: '31536000' };
  const [a, b] = await Promise.all([
    client.storage.from(bucket).upload(path, await bytes(full), opts),
    client.storage.from(bucket).upload(thumbPath, await bytes(thumb), opts),
  ]);
  if (a.error) throw a.error;
  if (b.error) throw b.error;
  return {
    path,
    url: client.storage.from(bucket).getPublicUrl(path).data.publicUrl,
    thumbUrl: client.storage.from(bucket).getPublicUrl(thumbPath).data.publicUrl,
  };
}

export async function removeStoredPhoto(bucket: Bucket, path: string) {
  await sb().storage.from(bucket).remove([path, path.replace(/\.jpg$/, '_thumb.jpg')]);
}

/**
 * ID photos go to the private "id-documents" bucket, under "<user id>/". Only admins can open them
 * (with short-lived signed links) and they are deleted after the decision. No thumbnail, no public link.
 */
export async function uploadIdDocument(userId: string, name: 'front' | 'back' | 'selfie', localUri: string): Promise<string> {
  const full = await compress(localUri, FULL_WIDTH, 0.85);
  const path = `${userId}/${name}-${Date.now()}.jpg`;
  const { error } = await sb().storage.from('id-documents').upload(path, await bytes(full), { contentType: 'image/jpeg', upsert: true });
  if (error) throw error;
  return path;
}

/** For other uploads (photos for sale): resize and re-encode as JPEG, then read the bytes. */
export const compressForUpload = compress;
export const readBytes = bytes;
