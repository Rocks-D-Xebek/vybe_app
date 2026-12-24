// Full-screen badge: shown when one is unlocked, and when you tap a badge in Profile.
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Animated, Easing, Alert, Platform, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import * as Haptics from 'expo-haptics';
import { FONT } from '../src/theme/ThemeContext';
import { useApp } from '../src/store/AppStore';
import { Badge } from '../src/components/vybe';
import { ScreenHeader, Logo } from '../src/components/ui';
import { GradientButton } from '../src/components/GradientButton';
import { badgeInfo, DUEL_ID, tierOf, TIERS } from '../src/lib/challenges';

const RAYS = Array.from({ length: 12 }, (_, i) => {
  const p = (deg: number) => `${100 + 100 * Math.cos(deg * Math.PI / 180)} ${100 + 100 * Math.sin(deg * Math.PI / 180)}`;
  return `M100 100 L${p(i * 30)} L${p(i * 30 + 13)} Z`;
}).join(' ');

export default function BadgeScreen() {
  const app = useApp();
  const { id, count: c, fresh } = useLocalSearchParams<{ id: string; count: string; fresh?: string }>();
  const count = Number(c) || 0;
  const info = badgeInfo(id);
  const tier = tierOf(id, count);
  const spin = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(fresh ? 0.2 : 1)).current;
  const card = useRef<any>(null);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 24000, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    if (fresh) {
      Animated.spring(pop, { toValue: 1, friction: 4, tension: 60, useNativeDriver: true }).start();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    return () => loop.stop();
  }, []);

  if (!info || tier < 0) return <View style={{ flex: 1, backgroundColor: '#07070B' }}><ScreenHeader title="Badge" /></View>;
  const t = TIERS[tier], next = info.steps[tier + 1];
  const isNewLevel = info.steps.includes(count);

  async function share() {
    if (Platform.OS === 'web') { Alert.alert('Phone only', 'Sharing works in the app on your phone.'); return; }
    setSharing(true);
    try { await Sharing.shareAsync(await captureRef(card, { format: 'png' }), { mimeType: 'image/png', dialogTitle: 'Share your badge' }); }
    catch (e: any) { Alert.alert('Could not share', e?.message ?? 'Try again'); }
    setSharing(false);
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#07070B' }}>
      <View ref={card} collapsable={false} style={{ flex: 1, backgroundColor: '#07070B', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', padding: 24 }}>
        <LinearGradient colors={['#1A0B33', '#07070B', '#07070B']} style={StyleSheet.absoluteFill} />
        <View style={{ position: 'absolute', bottom: 18, alignItems: 'center' }}>
          <Logo size={26} tagline={false} onDark />
          <Text style={{ color: '#C8FF00', fontWeight: '900', marginTop: 4 }}>govybe.fit</Text>
        </View>
        <Text style={{ color: t.color, fontWeight: '900', letterSpacing: 2, fontSize: 14, marginBottom: 30 }}>
          {!fresh ? `${t.name.toUpperCase()} BADGE` : tier > 0 && isNewLevel ? 'LEVEL UP' : isNewLevel ? 'BADGE UNLOCKED' : 'CHALLENGE DONE'}
        </Text>
        <View style={{ width: 260, height: 260, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={{ position: 'absolute', transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
            <Svg width={460} height={460} viewBox="0 0 200 200"><Path d={RAYS} fill={t.color} opacity={0.09} /></Svg>
          </Animated.View>
          <Animated.View style={{ transform: [{ scale: pop }] }}><Badge id={id} size={250} tier={tier} /></Animated.View>
        </View>
        <Text style={{ fontFamily: FONT.marker, color: '#FFFFFF', fontSize: 34, textAlign: 'center', marginTop: 40 }}>{info.name}</Text>
        <Text style={{ color: '#D8D8E4', textAlign: 'center', marginTop: 6 }}>{info.desc}</Text>
        <Text style={{ color: t.color, fontWeight: '800', marginTop: 10, marginBottom: 60 }}>
          {id === DUEL_ID ? `${count} win${count === 1 ? '' : 's'}` : `Done ${count} time${count === 1 ? '' : 's'}`}{app.profile.name ? ` · ${app.profile.name}` : ''}{fresh && id !== DUEL_ID ? ' · +100 XP' : ''}
        </Text>
      </View>
      <View style={{ padding: 16, paddingBottom: 32, gap: 10 }}>
        <Text style={{ color: '#CFCFDA', textAlign: 'center', fontSize: 13 }}>
          {next ? `${next - count} more ${info.unit}${next - count === 1 ? '' : 's'} for ${TIERS[tier + 1].name}` : 'Top level reached 💎'}
        </Text>
        <GradientButton title="Share my badge" icon="share-social" variant="neon" busy={sharing} onPress={share} />
        <GradientButton title="Done" onPress={() => router.back()} />
      </View>
    </View>
  );
}
