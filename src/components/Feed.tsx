// Friends' photos on the Community tab.
import React, { useCallback, useState } from 'react';
import { View, Text, Image, Pressable, Alert } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../store/Auth';
import { avatarSource } from '../lib/social';
import { deletePost, loadFeed, Post, setLike } from '../lib/feed';
import { Avatar, Choice, Section } from './ui';
import { UserMenu } from './UserMenu';

function ago(iso: string) {
  const m = Math.floor((Date.now() - Date.parse(iso)) / 60000);
  return m < 1 ? 'now' : m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h` : `${Math.floor(m / 1440)}d`;
}

export function Feed() {
  const { colors } = useTheme();
  const me = useAuth().session?.user.id;
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [more, setMore] = useState(false);
  const [ratios, setRatios] = useState<Record<string, number>>({});   // photo shapes, known once loaded

  const load = useCallback(() => {
    if (!me) { setPosts(null); return; }
    loadFeed().then(p => { setPosts(p); setMore(p.length === 20); setFailed(false); }).catch(() => setFailed(true));
  }, [me]);
  useFocusEffect(load);

  const older = () => loadFeed(posts![posts!.length - 1].created_at)
    .then(p => { setPosts([...posts!, ...p]); setMore(p.length === 20); }).catch(() => Alert.alert('Could not load more', 'Check your internet and try again.'));
  function like(p: Post) {
    const flip = (on: boolean) => setPosts(l => l!.map(x => x.id === p.id ? { ...x, liked: on, likes: x.likes + (on ? 1 : -1) } : x));
    flip(!p.liked);
    setLike(p.id, me!, !p.liked).catch(() => flip(p.liked));
  }
  const remove = (p: Post) => Alert.alert('Delete this photo?', 'Your friends will not see it any more. This cannot be undone.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => deletePost(p).then(load).catch(e => Alert.alert('Could not delete', e?.message ?? 'Try again')) }]);

  const note = !me ? 'Sign in and add friends to see their photos here.'
    : failed ? 'Could not load photos. Check your internet and open this tab again.'
    : !posts ? 'Loading…' : !posts.length ? 'No photos yet. Post your first one, or invite friends to see theirs.' : null;
  return (
    <View>
      <Section title="Friends' photos" />
      {note ? <Text style={{ color: colors.sub, lineHeight: 20 }}>{note}</Text> : (
        <View style={{ gap: 14 }}>
          {posts!.map(p => {
            const mine = p.user_id === me;
            return (
              <View key={p.id} style={{ backgroundColor: colors.surface, borderRadius: 22, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 }}>
                  <Avatar source={avatarSource(p.avatar)} name={p.display_name} size={36} />
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={{ color: colors.text, fontWeight: '900' }}>{p.display_name}</Text>
                    <Text style={{ color: colors.sub, fontSize: 12 }}>@{p.username} · {ago(p.created_at)}</Text>
                  </View>
                  {mine ? (
                    <Pressable onPress={() => remove(p)} hitSlop={10} accessibilityLabel="Delete photo"><Ionicons name="trash-outline" size={20} color={colors.sub} /></Pressable>
                  ) : <UserMenu id={p.user_id} name={p.display_name} post={p.id} onChanged={load} />}
                </View>
                <Image source={{ uri: p.url }} accessibilityLabel={p.caption ?? 'Photo'} resizeMode="cover"
                  onLoad={e => { const s = e.nativeEvent.source; if (s?.width && s?.height) setRatios(r => ({ ...r, [p.id]: Math.min(1.91, Math.max(0.7, s.width / s.height)) })); }}
                  style={{ width: '100%', aspectRatio: ratios[p.id] ?? 0.8, backgroundColor: colors.surface2 }} />
                <View style={{ padding: 12, gap: 8 }}>
                  {p.hidden && <Text style={{ color: colors.danger, fontSize: 13 }}>Taken down after reports. Friends cannot see this photo.</Text>}
                  {!!p.caption && <Text style={{ color: colors.text, lineHeight: 20 }}>{p.caption}</Text>}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20 }}>
                    <Pressable onPress={() => like(p)} hitSlop={8} accessibilityLabel={p.liked ? 'Unlike' : 'Like'} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Ionicons name={p.liked ? 'flame' : 'flame-outline'} size={24} color={p.liked ? '#FF6A3D' : colors.sub} />
                      <Text style={{ color: colors.text, fontWeight: '800' }}>{p.likes}</Text>
                    </Pressable>
                    {/* Only your own photos: friends' photos are private */}
                    {mine && p.url && (
                      <Pressable onPress={() => router.push({ pathname: '/post', params: { uri: p.url!, caption: p.caption ?? '', ratio: String(ratios[p.id] ?? 0.8) } })} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Ionicons name="share-social-outline" size={22} color={colors.lime} />
                        <Text style={{ color: colors.text, fontWeight: '800' }}>Share with VYBE logo</Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              </View>
            );
          })}
          {more && <Choice label="Show older photos" onPress={older} />}
        </View>
      )}
    </View>
  );
}
