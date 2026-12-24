// AI avatars other VYBE users can see: a square cut out of the graffiti banner, so it costs no extra AI picture.
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { supabase } from './supabase';

const files = () => supabase!.storage.from('avatars');

/** 'ai:<user id>/<name>.jpg' → web address of the picture */
export const aiAvatarUrl = (avatar: string) => supabase ? files().getPublicUrl(avatar.slice(3)).data.publicUrl : undefined;

export interface Square { originX: number; originY: number; width: number; height: number }

/** Uploads the square and returns the value for profiles.avatar */
export async function uploadAvatar(me: string, uri: string, crop: Square): Promise<string> {
  const r = await manipulateAsync(uri, [{ crop }, { resize: { width: 384 } }], { compress: 0.8, format: SaveFormat.JPEG, base64: true });
  const bytes = Uint8Array.from(atob(r.base64!), c => c.charCodeAt(0));
  const name = `${me}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}.jpg`;
  const { error } = await files().upload(name, bytes.buffer, { contentType: 'image/jpeg' });
  if (error) throw error;
  return `ai:${name}`;
}

/** Deletes this person's uploaded pictures, except the one in use */
export async function clearAvatars(me: string, keep?: string) {
  const { data, error } = await files().list(me, { limit: 100 });
  if (error) throw error;
  const old = (data ?? []).map(f => `${me}/${f.name}`).filter(n => `ai:${n}` !== keep);
  if (!old.length) return;
  const r = await files().remove(old);
  if (r.error) throw r.error;
}
