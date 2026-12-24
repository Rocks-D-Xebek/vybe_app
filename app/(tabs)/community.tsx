// Community: invite friends, start battles and share your week. Friends' photos below.
import React from 'react';
import { View, Text, ScrollView, Pressable, ImageBackground, Share } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Logo } from '../../src/components/ui';
import { IMG } from '../../src/lib/images';
import { useTheme, FONT } from '../../src/theme/ThemeContext';
import { Feed } from '../../src/components/Feed';
import { GradientButton } from '../../src/components/GradientButton';
import { useApp } from '../../src/store/AppStore';
import { useAuth } from '../../src/store/Auth';
import { INVITE_BASE } from '../../src/lib/supabase';

export default function Community() {
  const { colors } = useTheme();
  const app = useApp();
  const auth = useAuth();
  const insets = useSafeAreaInsets();
  const code = auth.profile?.invite_code;
  const streak = app.streak();

  const invite = () => code
    ? Share.share({ message: `Race me on VYBE 🏁 Add me: ${INVITE_BASE}${code}` }).catch(() => {})
    : router.push(auth.session ? '/friends' : '/login');

  const tiles = [
    { icon: 'account-group', color: colors.cyan, label: 'Friends', hint: 'Find people by @username', go: () => router.push('/friends') },
    { icon: 'sword-cross', color: colors.magenta, label: 'Battles', hint: 'Duels and leaderboards', go: () => router.push('/(tabs)/race') },
    { icon: 'gift', color: '#FFC83D', label: 'Vybe Wrapped', hint: 'Share your week', go: () => router.push('/wrapped') },
    { icon: 'dice-5', color: colors.purple, label: 'Random match', hint: 'Battle someone near you',
      go: () => auth.session ? router.push({ pathname: '/challenge/new', params: { random: '1' } }) : router.push('/login') },
  ];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 8, paddingBottom: 40, gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Logo size={30} tagline={false} />
        <View style={{ flex: 1 }} />
        <Text style={{ color: colors.lime, fontWeight: '900', fontSize: 16 }}>Community</Text>
      </View>

      <View style={{ borderRadius: 24, overflow: 'hidden', borderWidth: 1.5, borderColor: colors.lime }}>
        <ImageBackground source={IMG.communityHero} style={{ width: '100%', height: 200, justifyContent: 'flex-end' }} resizeMode="cover">
          <LinearGradient colors={['transparent', 'rgba(7,7,11,0.92)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 130 }} />
          <Text style={{ fontFamily: FONT.marker, color: '#FFFFFF', fontSize: 26, padding: 16, transform: [{ rotate: '-3deg' }] }}>
            Your squad. <Text style={{ color: '#C8FF00' }}>Your wins.</Text>
          </Text>
        </ImageBackground>
      </View>

      <GradientButton title="Share a photo or video" icon="camera" variant="neon" onPress={() => router.push('/post')} />

      <LinearGradient colors={['#14142A', '#0B0B12']} style={{ borderRadius: 22, padding: 16, borderWidth: 1.5, borderColor: '#C8FF00', gap: 10 }}>
        <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '900' }}>Bring your squad</Text>
        <Text style={{ color: '#D8D8E4', lineHeight: 20 }}>
          {code ? 'Send your link. Anyone who opens it in VYBE becomes your friend and can battle you.' : 'Sign in to get your own invite link, add friends and battle them.'}
        </Text>
        <Pressable onPress={invite} style={{ backgroundColor: '#C8FF00', borderRadius: 14, paddingVertical: 13, flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
          <Ionicons name={code ? 'share-social' : 'log-in-outline'} size={20} color="#07070B" />
          <Text style={{ color: '#07070B', fontWeight: '900', fontSize: 15 }}>{code ? 'Share my invite link' : 'Sign in'}</Text>
        </Pressable>
      </LinearGradient>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {tiles.map(t => (
          <Pressable key={t.label} onPress={t.go} style={{ flexBasis: '47%', flexGrow: 1, backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1,
            borderColor: colors.border, padding: 16, gap: 6 }}>
            <MaterialCommunityIcons name={t.icon as any} size={28} color={t.color} />
            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 15 }}>{t.label}</Text>
            <Text style={{ color: colors.sub, fontSize: 12 }}>{t.hint}</Text>
          </Pressable>
        ))}
      </View>

      <Pressable onPress={() => Share.share({ message: streak > 0 ? `I'm on a ${streak}-day streak on VYBE 🔥 Move different. https://govybe.fit` : "I'm tracking my food and workouts on VYBE. Move different. https://govybe.fit" }).catch(() => {})}
        style={{ backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.border, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Text style={{ fontSize: 26 }}>🔥</Text>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontWeight: '900' }}>{streak > 0 ? `${streak}-day streak` : 'Start your streak today'}</Text>
          <Text style={{ color: colors.sub, fontSize: 12 }}>{streak > 0 ? 'Tap to brag about it' : 'Log a meal, then share it here'}</Text>
        </View>
        <Ionicons name="share-outline" size={20} color={colors.lime} />
      </Pressable>

      <Feed />
    </ScrollView>
  );
}
