import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TextInput, Pressable, Alert, Switch, Image, ImageBackground, ActivityIndicator, Platform } from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, ThemeMode, FONT } from '../../src/theme/ThemeContext';
import { useApp, Reminders, AvatarChoice } from '../../src/store/AppStore';
import { Logo, Sheet, Choice } from '../../src/components/ui';
import { MyAvatar, LevelBar, Badge } from '../../src/components/vybe';
import { AVATARS, BADGE_ART, IMG } from '../../src/lib/images';
import { api } from '../../src/lib/api';
import { toUploadBase64 } from '../../src/lib/image';
import { badgeCounts, badgeInfo, tierOf } from '../../src/lib/challenges';
import { clearMyPhotos } from '../../src/lib/feed';
import { clearAvatars } from '../../src/lib/avatar';
import { AvatarMaker } from '../../src/components/AvatarMaker';
import { PERSONAL_FOR_ALL } from '../../src/lib/personal';
import { ensurePermission } from '../../src/lib/reminders';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { HealthCard } from '../../src/components/HealthCard';
import { useAuth, OWNER_KEY } from '../../src/store/Auth';
import { cloudReady, rpc, supabase } from '../../src/lib/supabase';
import { myBlocks, unblockUser } from '../../src/lib/social';
import { openLink, emailSupport, LINKS } from '../../src/lib/links';
import { billingReady, testBuild } from '../../src/lib/purchases';

export default function Profile() {
  const { colors, mode, setMode } = useTheme();
  const app = useApp();
  const { profile, targets } = app;
  const insets = useSafeAreaInsets();
  const auth = useAuth();
  const [name, setName] = useState(profile.name);
  const [pickAvatar, setPickAvatar] = useState(false);
  const [making, setMaking] = useState(false);
  const [cutFrom, setCutFrom] = useState<string | null>(null);   // banner picture being cut into an avatar
  const [showBlocked, setShowBlocked] = useState(false);
  const [blocked, setBlocked] = useState<Awaited<ReturnType<typeof myBlocks>> | null>(null);
  useEffect(() => { if (showBlocked) { setBlocked(null); myBlocks().then(setBlocked).catch(() => setBlocked([])); } }, [showBlocked]);

  const counts = badgeCounts(app);
  const earned = Object.keys(counts);

  async function usePhoto() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (r.canceled || !r.assets[0]?.uri) return;
    const dest = FileSystem.documentDirectory + `avatar-${Date.now()}.jpg`;
    await FileSystem.copyAsync({ from: r.assets[0].uri, to: dest });
    app.set('avatar', { kind: 'photo', uri: dest });
    setPickAvatar(false);
  }

  /** Avatars other people can see are saved online too; a replaced AI picture is deleted there */
  async function saveAvatar(choice: AvatarChoice, online: string | null) {
    if (auth.session) {
      await auth.saveProfile({ avatar: online });
      await clearAvatars(auth.session.user.id, online ?? undefined).catch(() => {});
    }
    app.set('avatar', choice);
  }
  const pick = (choice: AvatarChoice, online: string | null) => {
    setPickAvatar(false);
    saveAvatar(choice, online).catch((e: any) => Alert.alert('Avatar not changed', e?.message ?? 'Check your internet and try again.'));
  };

  async function makeover(fromCamera: boolean) {
    if (!supabase || !auth.session) {
      Alert.alert('Sign in first', 'You get 1 free graffiti selfie every month with a VYBE account.', [
        { text: 'Not now', style: 'cancel' }, { text: 'Sign in', onPress: () => router.push('/login') }]);
      return;
    }
    // If this check can't run, carry on: the server checks again
    if (!(await rpc<boolean>('selfie_ready').catch(() => true))) {
      Alert.alert('Come back on the 1st', 'You already made your graffiti selfie this month. A new one unlocks on the 1st.');
      return;
    }
    const perm = fromCamera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const r = fromCamera
      ? await ImagePicker.launchCameraAsync({ cameraType: ImagePicker.CameraType.front, quality: 0.8 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (r.canceled || !r.assets[0]?.uri) return;
    setMaking(true);
    try {
      const res = await api.avatarMakeover(await toUploadBase64(r.assets[0].uri, 1024),
        (await supabase.auth.getSession()).data.session?.access_token ?? '');
      const ext = res.mimeType.includes('jpeg') ? 'jpg' : 'png';
      const dest = FileSystem.documentDirectory + `banner-${Date.now()}.${ext}`;
      await FileSystem.writeAsStringAsync(dest, res.imageBase64, { encoding: 'base64' });
      app.set('bannerUri', dest);
      Alert.alert('Looking fresh 🔥', 'Your graffiti banner is now on your Home screen. Want it as your avatar too?', [
        { text: 'Not now', style: 'cancel' }, { text: 'Make my avatar', onPress: () => setCutFrom(dest) }]);
    } catch (e: any) {
      Alert.alert('Makeover failed', e?.message ?? 'Try again with a clear, well-lit photo of your face.');
    }
    setMaking(false);
  }

  const personal = PERSONAL_FOR_ALL || auth.isPremium;
  async function toggleReminder(key: keyof Reminders, value: boolean) {
    if (Platform.OS === 'web') { Alert.alert('Phone only', 'Reminders work in the app on your phone.'); return; }
    if (value && !(await ensurePermission())) { Alert.alert('Notifications are off', 'Allow notifications for VYBE in your phone settings.'); return; }
    app.set('reminders', prev => ({ ...prev, [key]: value }));
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 8, paddingBottom: 40, gap: 18 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Logo size={30} tagline={false} />
        <View style={{ flex: 1 }} />
        <Text style={{ color: colors.lime, fontWeight: '900', fontSize: 16 }}>Profile</Text>
      </View>

      {/* Banner + identity */}
      <View style={{ borderRadius: 24, overflow: 'hidden', borderWidth: 1.5, borderColor: colors.purple }}>
        <ImageBackground source={app.bannerUri ? { uri: app.bannerUri } : IMG.homeHero} style={{ width: '100%', height: 170 }} resizeMode="cover">
          <LinearGradient colors={['transparent', 'rgba(7,7,11,0.95)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 110 }} />
          {making && (
            <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <ActivityIndicator color={colors.lime} size="large" />
              <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>Spraying your graffiti look… (~10s)</Text>
            </View>
          )}
        </ImageBackground>
        <View style={{ backgroundColor: colors.surface, padding: 14, paddingTop: 0, flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
          <View style={{ marginTop: -44 }}>
            <MyAvatar size={88} ring={colors.lime} onPress={() => setPickAvatar(true)} />
            <View style={{ position: 'absolute', right: 0, bottom: 0, width: 28, height: 28, borderRadius: 14, backgroundColor: colors.lime,
              alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="pencil" size={14} color={colors.onAccent} />
            </View>
          </View>
          <View style={{ flex: 1, paddingBottom: 4 }}>
            <TextInput style={{ color: colors.text, fontSize: 22, fontWeight: '900', padding: 0 }}
              value={name} onChangeText={setName} onBlur={() => app.updateProfile({ name: name.trim() || profile.name })} />
            <Text style={{ color: colors.sub, fontWeight: '600' }}>{app.plan ? app.plan.title : profile.goal}</Text>
          </View>
          {auth.isPremium && <MaterialCommunityIcons name="crown" size={26} color="#FFC83D" />}
        </View>
        <View style={{ backgroundColor: colors.surface, paddingHorizontal: 14, paddingBottom: 14, flexDirection: 'row', gap: 8 }}>
          <Choice flex label="✨ Graffiti selfie" selected onPress={() => makeover(true)} />
          <Choice flex label="From gallery" onPress={() => makeover(false)} />
        </View>
        <Text style={{ color: colors.sub, fontSize: 12, backgroundColor: colors.surface, paddingHorizontal: 14, paddingBottom: 12 }}>1 free graffiti selfie every month: your Home banner and your AI avatar</Text>
      </View>

      <View style={card(colors)}><LevelBar /></View>

      {/* Stats */}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[[String(app.meals.length), 'meals logged'], [String(app.streak()), 'day streak'], [String(app.workouts.length), 'workouts'],
          [String(earned.length), 'badges']].map(([v, l]) => (
          <View key={l} style={[card(colors), { flex: 1, alignItems: 'center', padding: 10 }]}>
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '900' }}>{v}</Text>
            <Text style={{ color: colors.sub, fontSize: 10, textAlign: 'center', marginTop: 3 }}>{l}</Text>
          </View>
        ))}
      </View>

      {/* Badges */}
      <View style={card(colors)}>
        <Text style={title(colors)}>My badges</Text>
        {earned.length === 0 && <Text style={{ color: colors.sub, marginBottom: 12 }}>Finish a challenge in Race to earn your first badge 🏅</Text>}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 18 }}>
          {Object.keys(BADGE_ART).sort((a, b) => tierOf(b, counts[b] ?? 0) - tierOf(a, counts[a] ?? 0)).map(id => (
            <Pressable key={id} onPress={() => counts[id] ? router.push({ pathname: '/badge', params: { id, count: String(counts[id]) } }) : router.push('/(tabs)/race')}
              style={{ alignItems: 'center', width: '33.3%' }}>
              <Badge id={id} size={84} tier={tierOf(id, counts[id] ?? 0)} />
              <Text style={{ color: counts[id] ? colors.text : colors.sub, fontSize: 11, fontWeight: '700', textAlign: 'center', marginTop: 9 }}>{badgeInfo(id)?.name}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Insights + Wrapped */}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Pressable style={[card(colors), { flex: 1, gap: 6 }]} onPress={() => router.push('/insights')}>
          <Ionicons name="stats-chart" size={24} color={colors.lime} />
          <Text style={{ color: colors.text, fontWeight: '900' }}>My Insights</Text>
          <Text style={{ color: colors.sub, fontSize: 12 }}>Trends & meal timing</Text>
        </Pressable>
        <Pressable style={[card(colors), { flex: 1, gap: 6 }]} onPress={() => router.push('/wrapped')}>
          <Text style={{ fontSize: 22 }}>🎁</Text>
          <Text style={{ color: colors.text, fontWeight: '900' }}>Vybe Wrapped</Text>
          <Text style={{ color: colors.sub, fontSize: 12 }}>Share your week</Text>
        </Pressable>
      </View>

      {/* Account */}
      <View style={card(colors)}>
        <Text style={title(colors)}>Account</Text>
        {!cloudReady ? (
          <Text style={{ color: colors.sub }}>Accounts launch soon. Everything is saved on this phone.</Text>
        ) : !auth.session ? (
          <>
            <Text style={{ color: colors.sub, marginBottom: 10 }}>Sign in to back up your data, add friends and join challenges.</Text>
            <Choice label="Sign in / Sign up" selected onPress={() => router.push('/login')} />
          </>
        ) : (
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: '900' }}>@{auth.profile?.username ?? '…'}</Text>
                <Text style={{ color: colors.sub, fontSize: 12 }}>
                  {auth.profile?.city || 'No city'} · {auth.session.user.email ?? auth.session.user.phone ?? ''}
                </Text>
              </View>
              <Choice label="Edit" onPress={() => router.push('/account-setup')} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="cloud-done" size={16} color={colors.lime} />
              <Text style={{ color: colors.sub, fontSize: 12, flex: 1 }}>
                {auth.lastSync ? `Backed up ${new Date(auth.lastSync).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : 'Backing up…'}
              </Text>
              <Pressable onPress={() => auth.syncNow()}><Text style={{ color: colors.cyan, fontWeight: '800', fontSize: 12 }}>Back up now</Text></Pressable>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Choice flex label="👥 Friends" onPress={() => router.push('/friends')} />
              <Choice flex label="Sign out" onPress={() => Alert.alert('Sign out?', 'Your data stays on this phone and in the cloud.', [
                { text: 'Cancel', style: 'cancel' }, { text: 'Sign out', onPress: () => auth.signOut() }])} />
            </View>
            <Pressable onPress={() => setShowBlocked(true)}>
              <Text style={{ color: colors.sub, fontSize: 12, fontWeight: '700', textAlign: 'center' }}>Blocked people</Text>
            </Pressable>
            <Pressable onPress={() => Alert.alert('Delete account?', 'This permanently deletes your VYBE account, friends, challenges and cloud backup. Data on this phone stays until you uninstall.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Delete forever', style: 'destructive', onPress: async () => {
                try { await clearMyPhotos(auth.session!.user.id); await rpc('delete_my_account'); await AsyncStorage.removeItem(OWNER_KEY); await auth.signOut(); Alert.alert('Account deleted'); }
                catch (e: any) { Alert.alert('Could not delete', e?.message ?? 'Try again'); }
              } }])}>
              <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '700', textAlign: 'center' }}>Delete my account</Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* Premium */}
      <LinearGradient colors={['#2A1550', '#4A0F35']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={{ borderRadius: 22, padding: 16, borderWidth: 1.5, borderColor: '#FFC83D', gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <MaterialCommunityIcons name="crown" size={24} color="#FFC83D" />
          <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '900', flex: 1 }}>VYBE Premium</Text>
        </View>
        <Text style={{ color: '#E6E6EE', lineHeight: 20 }}>
          Personal AI diet & workout plans from Mr. Vyb · challenge anyone, anywhere · group challenges · unlimited challenges.
        </Text>
        <Pressable onPress={() => router.push('/premium')} style={{ backgroundColor: '#FFC83D', borderRadius: 14, paddingVertical: 12, alignItems: 'center' }}>
          <Text style={{ color: '#07070B', fontWeight: '900' }}>{auth.isPremium ? "You're Premium 👑" : 'See Premium plans'}</Text>
        </Pressable>
        {testBuild && !billingReady && (
          // Only before launch: lets you try Premium features on this phone (social limits still use the server's Premium flag)
          <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: 14, padding: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>Premium (testing mode)</Text>
              <Text style={{ color: '#CFCFDA', fontSize: 12 }}>Disappears once Google Play billing is connected</Text>
            </View>
            <Switch value={app.premium} onValueChange={v => app.set('premium', v)} trackColor={{ true: '#FFC83D', false: '#444' }} thumbColor="#FFFFFF" />
          </View>
        )}
      </LinearGradient>

      {/* Plan */}
      {app.plan && (
        <View style={card(colors)}>
          <Text style={title(colors)}>My plan</Text>
          <Text style={{ color: colors.text, fontWeight: '800' }}>{app.plan.title}</Text>
          <Text style={{ color: colors.sub, marginTop: 4, lineHeight: 19 }}>{app.plan.summary}</Text>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <Choice flex label="Open plan" selected onPress={() => router.push('/(tabs)/coach')} />
            <Choice flex label="Stop this plan" onPress={() => Alert.alert('Stop following this plan?', 'Mr. Vyb will stop bringing it up. You can make a new one anytime.', [
              { text: 'Keep it', style: 'cancel' },
              { text: 'Stop plan', style: 'destructive', onPress: () => { app.set('plan', null); app.set('planStartedAt', null); app.set('planChat', []); } }])} />
          </View>
        </View>
      )}

      {/* Reminders */}
      <View style={card(colors)}>
        <Text style={title(colors)}>Smart reminders</Text>
        <Text style={{ color: colors.sub, fontSize: 13, lineHeight: 19, marginBottom: 4 }}>
          {personal ? 'Written from your own numbers, and skipped once you have logged.' : 'Premium reminders show what you have left today, like "1,240 kcal and 62 g protein".'}
        </Text>
        {([['water', 'Water breaks', '5 gentle nudges between 10 AM and 7 PM'], ['meals', 'Meal logging', 'Breakfast, snacks, lunch & dinner (5 a day)'],
          ['plan', "Today's plan step", '7 AM, when you have a plan'],
          ...(personal ? [['duels', 'Duel updates', '6 PM, when a duel is running'] as const] : [])] as const).map(([k, l, d]) => (
          <View key={k} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '700' }}>{l}</Text>
              <Text style={{ color: colors.sub, fontSize: 12 }}>{d}</Text>
            </View>
            <Switch value={app.reminders[k]} onValueChange={v => toggleReminder(k, v)} trackColor={{ true: colors.lime, false: colors.surface2 }} thumbColor="#FFFFFF" />
          </View>
        ))}
      </View>

      <HealthCard />

      {/* Theme */}
      <View style={card(colors)}>
        <Text style={title(colors)}>Appearance</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(['dark', 'light', 'system'] as ThemeMode[]).map(m => <Choice flex key={m} label={m[0].toUpperCase() + m.slice(1)} selected={mode === m} onPress={() => setMode(m)} />)}
        </View>
      </View>

      {/* Targets */}
      <View style={card(colors)}>
        <Text style={title(colors)}>Daily targets</Text>
        {([['Calories', `${targets.calorieTarget} kcal`], ['Protein', `${targets.proteinTarget} g`], ['Carbs', `${targets.carbsTarget} g`],
          ['Fat', `${targets.fatTarget} g`], ['Fibre', `${targets.fiberTarget} g`], ['Water', `${(targets.waterTargetMl / 1000).toFixed(1)} L`],
          ['Active minutes', `${targets.activeMinTarget} min`]] as const).map(([k, v]) => (
          <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <Text style={{ color: colors.sub, fontWeight: '600' }}>{k}</Text>
            <Text style={{ color: colors.text, fontWeight: '900' }}>{v}</Text>
          </View>
        ))}
        <Text style={{ color: colors.sub, fontSize: 12, marginTop: 8 }}>
          {app.plan ? 'Set by your Mr. Vyb plan.' : 'Get personal targets with a Mr. Vyb plan (Premium).'}
        </Text>
      </View>

      {/* Help + legal */}
      <View style={card(colors)}>
        <Text style={title(colors)}>Help & privacy</Text>
        {([['mail-outline', 'Contact support', () => emailSupport('VYBE help')], ['lock-closed-outline', 'Privacy Policy', () => openLink(LINKS.privacy)],
          ['document-text-outline', 'Terms of Service', () => openLink(LINKS.terms)]] as const).map(([icon, l, go]) => (
          <Pressable key={l} onPress={go} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 }}>
            <Ionicons name={icon} size={20} color={colors.lime} />
            <Text style={{ color: colors.text, fontWeight: '700', flex: 1 }}>{l}</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.sub} />
          </Pressable>
        ))}
        <Text style={{ color: colors.sub, fontSize: 12, marginTop: 6 }}>Calories and AI advice are estimates, not medical advice.</Text>
      </View>

      <Sheet visible={showBlocked} onClose={() => setShowBlocked(false)} title="Blocked people">
        {blocked === null ? <ActivityIndicator color={colors.lime} /> : blocked.length === 0 ? (
          <Text style={{ color: colors.sub }}>You haven't blocked anyone.</Text>
        ) : blocked.map(b => (
          <View key={b.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8 }}>
            <Text style={{ color: colors.text, fontWeight: '800', flex: 1 }}>{b.display_name}{b.username ? ` · @${b.username}` : ''}</Text>
            <Choice label="Unblock" onPress={() => unblockUser(b.id).then(() => setBlocked(x => (x ?? []).filter(y => y.id !== b.id)))
              .catch((e: any) => Alert.alert('Could not unblock', e?.message ?? 'Try again'))} />
          </View>
        ))}
      </Sheet>

      {/* Avatar picker */}
      <Sheet visible={pickAvatar} onClose={() => setPickAvatar(false)} title="Pick your look">
        <View style={{ marginBottom: 14 }}>
          <Choice selected label={app.bannerUri && auth.session ? '✨ Avatar from my graffiti selfie' : '✨ Make my AI avatar'}
            onPress={() => { setPickAvatar(false); if (app.bannerUri && auth.session) setCutFrom(app.bannerUri); else makeover(true); }} />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
          {[...AVATARS.map((a, i) => ({ src: a, i })), { src: IMG.mrvyb, i: -1 }].map(({ src, i }) => {
            const sel = app.avatar.kind === 'preset' && app.avatar.index === i;
            return (
              <Pressable key={i} onPress={() => pick({ kind: 'preset', index: i }, i === -1 ? 'mrvyb' : `preset:${i}`)}>
                <Image source={src} style={{ width: 70, height: 70, borderRadius: 35, borderWidth: 3, borderColor: sel ? colors.lime : 'transparent' }} />
              </Pressable>
            );
          })}
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
          <Choice flex label="📷 Use my photo" selected onPress={usePhoto} />
          <Choice flex label="Initial only" onPress={() => pick({ kind: 'initial' }, null)} />
        </View>
        <Text style={{ color: colors.sub, fontSize: 12, textAlign: 'center', marginTop: 8 }}>Your own photo shows only on this phone. Other people keep seeing your last avatar.</Text>
      </Sheet>
      <AvatarMaker uri={cutFrom} me={auth.session?.user.id ?? ''} onClose={() => setCutFrom(null)} onSave={a => saveAvatar({ kind: 'ai', avatar: a }, a)} />
    </ScrollView>
  );
}

const card = (c: any) => ({ backgroundColor: c.surface, borderRadius: 22, borderWidth: 1, borderColor: c.border, padding: 16 });
const title = (c: any) => ({ color: c.text, fontSize: 17, fontWeight: '800' as const, marginBottom: 10 });
