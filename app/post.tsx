// Share a photo or video: post a photo to friends, or send it to other apps with the VYBE logo and web address on it.
import React, { useRef, useState } from 'react';
import { View, Text, TextInput, ScrollView, Image, Alert, Platform, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { useTheme } from '../src/theme/ThemeContext';
import { useApp } from '../src/store/AppStore';
import { useAuth } from '../src/store/Auth';
import { ScreenHeader, Choice, Logo } from '../src/components/ui';
import { GradientButton } from '../src/components/GradientButton';
import { stampVideo } from '../src/lib/videoStamp';
import { createPost } from '../src/lib/feed';

const MAX_VIDEO_MIN = 3;
interface Media { uri: string; video: boolean; ratio: number }

export default function PostScreen() {
  const { colors } = useTheme();
  const app = useApp();
  const auth = useAuth();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ uri?: string; caption?: string; ratio?: string }>();
  const posted = !!params.uri;   // already in the feed: only share it to other apps
  const [media, setMedia] = useState<Media | null>(params.uri ? { uri: params.uri, video: false, ratio: Number(params.ratio) || 0.8 } : null);
  const [caption, setCaption] = useState(params.caption ?? '');
  const [busy, setBusy] = useState<'share' | 'post' | null>(null);
  const frame = useRef<any>(null);

  async function pick(camera: boolean) {
    const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : { granted: true };   // the photo picker needs no permission
    if (!perm.granted) { Alert.alert('Camera is off', 'Allow it in phone Settings > Apps > VYBE > Permissions.'); return; }
    const r = camera ? await ImagePicker.launchCameraAsync({ quality: 0.9 }) : await ImagePicker.launchImageLibraryAsync({ quality: 0.9, mediaTypes: ['images', 'videos'] });
    const a = r.assets?.[0];
    if (!a) return;
    if (a.type === 'video' && (a.duration ?? 0) > MAX_VIDEO_MIN * 60000) { Alert.alert('Video is too long', `Pick one up to ${MAX_VIDEO_MIN} minutes.`); return; }
    // Tall 9:16 up to wide 1.91:1, the shapes Instagram accepts
    setMedia({ uri: a.uri, video: a.type === 'video', ratio: a.type === 'video' ? 9 / 16 : Math.min(1.91, Math.max(9 / 16, a.width / a.height || 0.8)) });
  }

  async function share() {
    if (Platform.OS === 'web') { Alert.alert('Phone only', 'Sharing works in the app on your phone.'); return; }
    setBusy('share');
    try {
      const w = media!.video ? 720 : 1080;
      const pic = await captureRef(frame, { format: media!.video ? 'png' : 'jpg', quality: 0.92, width: w, height: Math.round(w / media!.ratio) });
      const file = media!.video ? await stampVideo(media!.uri, pic, true) : pic;
      await Sharing.shareAsync(file, { mimeType: media!.video ? 'video/mp4' : 'image/jpeg', dialogTitle: 'Share from VYBE' });
    } catch (e: any) { Alert.alert('Could not share', e?.message ?? 'Try again'); }
    setBusy(null);
  }

  async function send() {
    setBusy('post');
    try { await createPost(auth.session!.user.id, media!.uri, caption); router.back(); }
    catch (e: any) { Alert.alert('Could not post', e?.message ?? 'Try again'); setBusy(null); }
  }
  function post() {
    if (!auth.session) { router.push('/login'); return; }
    if (!auth.profile?.username) { router.push('/account-setup'); return; }
    if (app.feedRulesOk) { send(); return; }
    Alert.alert('Before your first post', 'Only your friends see your photos. Post your own photos only. No nudity, bullying, hate, dangerous content or spam. We remove photos and accounts that break these rules.\n\nFull terms: govybe.fit/terms', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'I agree', onPress: () => { app.set('feedRulesOk', true); send(); } }]);
  }

  const w = Math.min(width - 32, media && media.ratio < 0.75 ? 260 : 420);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScreenHeader title="Share" />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {!media ? (
          <>
            <Text style={{ color: colors.text, fontSize: 17, fontWeight: '800', lineHeight: 24 }}>Show off your workout, your meal or your progress.</Text>
            <Text style={{ color: colors.sub, lineHeight: 20 }}>Post photos to your VYBE friends, or share photos and videos to Instagram, WhatsApp and other apps with the VYBE logo on them.</Text>
            <GradientButton title="Choose photo or video" icon="images" variant="neon" onPress={() => pick(false)} />
            <GradientButton title="Take a photo" icon="camera" onPress={() => pick(true)} />
          </>
        ) : (
          <>
            {/* For a video this is only the see-through layer that goes on top of it */}
            <View style={{ alignSelf: 'center', borderRadius: 18, overflow: 'hidden', backgroundColor: '#26263A' }}>
              {media.video && <Text style={{ position: 'absolute', top: '45%', left: 0, right: 0, textAlign: 'center', color: '#D8D8E4' }}>Your video plays here</Text>}
              <View ref={frame} collapsable={false} style={{ width: w, height: w / media.ratio, justifyContent: 'space-between' }}>
                {!media.video && <Image source={{ uri: media.uri }} resizeMode="cover" style={{ position: 'absolute', width: '100%', height: '100%' }} />}
                <View style={{ alignSelf: 'flex-start', margin: 10, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, backgroundColor: 'rgba(7,7,11,0.6)' }}><Logo size={24} tagline={false} onDark /></View>
                <View style={{ backgroundColor: 'rgba(7,7,11,0.66)', paddingHorizontal: 12, paddingVertical: 9 }}>
                  {!!caption && <Text numberOfLines={2} style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 13, marginBottom: 2 }}>{caption}</Text>}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                    <Text numberOfLines={1} style={{ color: '#D8D8E4', fontWeight: '700', fontSize: 12, flexShrink: 1 }}>{auth.profile?.username ? `@${auth.profile.username}` : 'Move different.'}</Text>
                    <Text style={{ color: '#C8FF00', fontWeight: '900', fontSize: 12 }}>govybe.fit</Text>
                  </View>
                </View>
              </View>
            </View>
            {media.video && <Text style={{ color: colors.sub, fontSize: 12, textAlign: 'center' }}>Videos become tall (9:16), so the sides of a wide video are cut.</Text>}
            <TextInput value={caption} onChangeText={setCaption} maxLength={200} placeholder="Add a caption" placeholderTextColor={colors.sub}
              style={{ backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, color: colors.text, fontSize: 16, padding: 14 }} />
            <GradientButton title={busy === 'share' && media.video ? 'Making your video…' : 'Share to other apps'} icon="share-social" variant="neon" busy={busy === 'share'} disabled={!!busy} onPress={share} />
            {!media.video && !posted && <GradientButton title="Post to my VYBE friends" icon="people" busy={busy === 'post'} disabled={!!busy} onPress={post} />}
            {media.video && <Text style={{ color: colors.sub, fontSize: 12, textAlign: 'center' }}>The VYBE friends feed takes photos only for now.</Text>}
            {!posted && <Choice label="Choose another" onPress={() => !busy && setMedia(null)} />}
          </>
        )}
      </ScrollView>
    </View>
  );
}
