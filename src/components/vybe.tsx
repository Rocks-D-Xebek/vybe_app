// VYBE feature components: challenge badges, the user's avatar, nutrition facts, XP level bar.
import React from 'react';
import { View, Text, Image, Pressable } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';
import { useApp } from '../store/AppStore';
import { AVATARS, BADGE_ART, IMG } from '../lib/images';
import { levelFor } from '../lib/levels';
import { aiAvatarUrl } from '../lib/avatar';
import { TIERS } from '../lib/challenges';
import { Avatar } from './ui';

/* ---------- Badge ---------- */
/** tier: -1 = locked (dark outline), 0 to 3 = Bronze, Silver, Gold, Diamond */
export function Badge({ id, size = 72, tier = -1 }: { id: string; size?: number; tier?: number }) {
  const { colors } = useTheme();
  const t = TIERS[tier];
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {t && (
        <Svg width={size * 1.3} height={size * 1.3} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
          <Defs><RadialGradient id={`glow${tier}`} cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
            <Stop offset="0.35" stopColor={t.color} stopOpacity={0.55} /><Stop offset="1" stopColor={t.color} stopOpacity={0} />
          </RadialGradient></Defs>
          <Circle cx={50} cy={50} r={50} fill={`url(#glow${tier})`} />
        </Svg>
      )}
      <Image source={BADGE_ART[id]} resizeMode="contain" style={[{ width: size, height: size }, !t && { tintColor: colors.border }]} />
      {t ? (
        <View style={{ position: 'absolute', bottom: -size * 0.06, backgroundColor: '#07070B', borderColor: t.color, borderWidth: 1, borderRadius: 20, paddingHorizontal: size * 0.1, paddingVertical: 1 }}>
          <Text style={{ color: t.color, fontWeight: '900', fontSize: Math.max(8, size * 0.115), letterSpacing: 0.5 }}>{t.name.toUpperCase()}</Text>
        </View>
      ) : <MaterialCommunityIcons name="lock" size={size * 0.26} color={colors.sub} style={{ position: 'absolute' }} />}
    </View>
  );
}

/* ---------- The current user's avatar ---------- */
export function MyAvatar({ size = 42, ring, onPress }: { size?: number; ring?: string; onPress?: () => void }) {
  const { avatar, profile } = useApp();
  const src = avatar.kind === 'preset' ? (avatar.index === -1 ? IMG.mrvyb : AVATARS[avatar.index])
    : avatar.kind === 'photo' ? { uri: avatar.uri } : avatar.kind === 'ai' ? { uri: aiAvatarUrl(avatar.avatar) } : undefined;
  const el = <Avatar source={src} name={profile.name} size={size} ring={ring} />;
  return onPress ? <Pressable onPress={onPress}>{el}</Pressable> : el;
}

/* ---------- Nutrition facts table ---------- */
export function NutritionFacts({ n, compact }: {
  n: { calories: number; proteinG: number; carbsG: number; fatG: number; fiberG?: number; sugarG?: number; sodiumMg?: number };
  compact?: boolean;
}) {
  const { colors } = useTheme();
  const { targets } = useApp();
  const rows: [string, number, string, number | null, string][] = [
    ['Protein', n.proteinG, 'g', targets.proteinTarget, colors.lime],
    ['Carbs', n.carbsG, 'g', targets.carbsTarget, colors.cyan],
    ['Fat', n.fatG, 'g', targets.fatTarget, colors.magenta],
    ['Fibre', n.fiberG ?? 0, 'g', targets.fiberTarget, '#4ADE80'],
    ['Sugar', n.sugarG ?? 0, 'g', 50, '#FFC83D'],
    ['Sodium', n.sodiumMg ?? 0, 'mg', 2000, '#FF6A3D'],
  ];
  return (
    <View style={{ gap: compact ? 6 : 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
        <Text style={{ color: colors.text, fontSize: compact ? 24 : 32, fontWeight: '900' }}>{Math.round(n.calories)}</Text>
        <Text style={{ color: colors.sub, fontWeight: '700' }}>kcal</Text>
        <Text style={{ color: colors.sub, fontSize: 12, marginLeft: 'auto' }}>{Math.round((n.calories / targets.calorieTarget) * 100)}% of daily goal</Text>
      </View>
      {rows.map(([label, v, unit, target, color]) => (
        <View key={label} style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: colors.sub, fontWeight: '700', fontSize: 13 }}>{label}</Text>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
              {unit === 'mg' ? Math.round(v) : Math.round(v * 10) / 10}{unit}
              {target ? <Text style={{ color: colors.sub, fontWeight: '600' }}>  · {Math.round((v / target) * 100)}%</Text> : null}
            </Text>
          </View>
          <View style={{ height: 5, borderRadius: 3, backgroundColor: colors.surface2, overflow: 'hidden' }}>
            <View style={{ height: '100%', width: `${Math.min(100, target ? (v / target) * 100 : 0)}%`, backgroundColor: color }} />
          </View>
        </View>
      ))}
      {(n.sodiumMg ?? 0) > 800 && (
        <Text style={{ color: '#FFC83D', fontSize: 12 }}>⚠️ High in salt. Drink extra water and go easy on salty food later today.</Text>
      )}
    </View>
  );
}

/* ---------- XP level bar ---------- */
export function LevelBar({ compact }: { compact?: boolean }) {
  const { colors } = useTheme();
  const app = useApp();
  const xp = app.xp();
  const lv = levelFor(xp);
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ fontSize: compact ? 16 : 22 }}>{lv.emoji}</Text>
        <Text style={{ color: lv.color, fontWeight: '900', fontSize: compact ? 14 : 17 }}>Lv {lv.index} · {lv.name}</Text>
        <Text style={{ color: colors.sub, fontSize: 12, marginLeft: 'auto' }}>
          {xp.toLocaleString()} XP{lv.next ? ` · ${lv.toNext} to ${lv.next.name}` : ' · max level'}
        </Text>
      </View>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.surface2, overflow: 'hidden' }}>
        <LinearGradient colors={[colors.lime, colors.purple]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          style={{ height: '100%', width: `${Math.max(3, lv.progress * 100)}%` }} />
      </View>
    </View>
  );
}

/* ---------- Premium lock card ---------- */
export function PremiumLock({ title, text, onUnlock }: { title: string; text: string; onUnlock: () => void }) {
  const { colors } = useTheme();
  return (
    <LinearGradient colors={['#2A1550', '#4A0F35']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
      style={{ borderRadius: 22, padding: 18, borderWidth: 1.5, borderColor: '#FFC83D', gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <MaterialCommunityIcons name="crown" size={24} color="#FFC83D" />
        <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '900', flex: 1 }}>{title}</Text>
        <View style={{ backgroundColor: '#FFC83D', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
          <Text style={{ color: '#07070B', fontWeight: '900', fontSize: 11 }}>PREMIUM</Text>
        </View>
      </View>
      <Text style={{ color: '#E6E6EE', lineHeight: 20 }}>{text}</Text>
      <Pressable onPress={onUnlock} style={{ backgroundColor: '#FFC83D', borderRadius: 14, paddingVertical: 12, alignItems: 'center' }}>
        <Text style={{ color: '#07070B', fontWeight: '900' }}>Unlock VYBE Premium</Text>
      </Pressable>
    </LinearGradient>
  );
}
