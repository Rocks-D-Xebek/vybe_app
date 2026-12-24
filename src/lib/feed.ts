// Friends feed (Supabase). Photos sit in a private bucket: only the owner and accepted friends can open them.
import { supabase, rpc } from './supabase';
import { toUploadBase64 } from './image';
import { clearAvatars } from './avatar';

export interface Post {
  id: string; user_id: string; username: string | null; display_name: string; avatar: string | null; photo: string; caption: string | null;
  hidden: boolean; created_at: string; likes: number; liked: boolean; url?: string;
}
export const POST_REASONS = [
  { key: 'nudity', label: 'Nudity or sexual content' }, { key: 'harassment', label: 'Bullying or hate' },
  { key: 'dangerous', label: 'Dangerous or self-harm' }, { key: 'spam', label: 'Spam' }, { key: 'other', label: 'Something else' },
] as const;

const files = () => supabase!.storage.from('feed');

export async function loadFeed(before?: string): Promise<Post[]> {
  const posts = await rpc<Post[]>('feed', { p_before: before ?? null });
  if (!posts.length) return [];
  const { data } = await files().createSignedUrls(posts.map(p => p.photo), 6 * 3600);
  const urls = new Map((data ?? []).map(d => [d.path, d.signedUrl]));
  return posts.map(p => ({ ...p, url: urls.get(p.photo) ?? undefined }));
}

/** Shrinks the photo first. Saving it again also removes the hidden location data that cameras add. */
export async function createPost(me: string, uri: string, caption: string) {
  const bytes = Uint8Array.from(atob(await toUploadBase64(uri)), c => c.charCodeAt(0));
  const photo = `${me}/${Date.now()}.jpg`;
  const { error } = await files().upload(photo, bytes.buffer, { contentType: 'image/jpeg' });
  if (error) throw error;
  try { await rpc('create_post', { p_photo: photo, p_caption: caption }); }
  catch (e) { await files().remove([photo]); throw e; }
}
export async function deletePost(p: Post) {
  const { error } = await files().remove([p.photo]);
  if (error) throw error;
  const r = await supabase!.from('posts').delete().eq('id', p.id);
  if (r.error) throw r.error;
}
export async function setLike(post: string, me: string, on: boolean) {
  const t = supabase!.from('post_likes');
  const { error } = on ? await t.insert({ post_id: post, user_id: me }) : await t.delete().eq('post_id', post).eq('user_id', me);
  if (error) throw error;
}
export const reportPost = (id: string, reason: string) => rpc('report_post', { p_post: id, p_reason: reason });

/** Used before deleting the account: the database cannot delete the photo files itself. */
export async function clearMyPhotos(me: string) {
  await clearAvatars(me);
  for (;;) {
    const { data, error } = await files().list(me, { limit: 100 });
    if (error) throw error;
    if (!data?.length) return;
    const r = await files().remove(data.map(f => `${me}/${f.name}`));
    if (r.error) throw r.error;
  }
}
