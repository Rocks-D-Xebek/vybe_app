// Friends racing on one neon track. Places come from challenge scores, never from anyone's location.
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Animated, Easing } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../theme/ThemeContext';
import { Challenge, Member, avatarSource } from '../lib/social';
import { Avatar, Crown } from './ui';

const H = 190, SIZE = 36, STEPS = 40, UNIT: Record<string, string> = { km: 'km', minutes: 'min', kcal: 'kcal', sessions: 'sessions', reps: 'reps' };
const ts = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS);
const xAt = (t: number, w: number) => 34 + t * (w - 78);
const yAt = (t: number) => H / 2 - Math.sin(t * Math.PI * 2) * Math.sin(t * Math.PI) * 34;   // flat at both ends

function Runner({ t, lane, w, ring, first, children }: { t: number; lane: number; w: number; ring: string; first: boolean; children: React.ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.timing(v, { toValue: t, duration: 1600, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [t]);
  return (
    <Animated.View style={{ position: 'absolute', left: -SIZE / 2, top: lane - SIZE / 2, transform: [
      { translateX: v.interpolate({ inputRange: ts, outputRange: ts.map(s => xAt(s, w)) }) },
      { translateY: v.interpolate({ inputRange: ts, outputRange: ts.map(yAt) }) }] }}>
      {first && <View style={{ position: 'absolute', top: -15, left: SIZE / 2 - 9 }}><Crown size={18} color="#FFC83D" /></View>}
      <View style={{ borderRadius: SIZE, borderWidth: 2.5, borderColor: ring, backgroundColor: '#07070B' }}>{children}</View>
    </Animated.View>
  );
}

/** extra: what I have done right now but not saved yet (a GPS run in progress) */
export function RaceTrack({ c, members, me, extra = 0 }: { c: Challenge; members: Member[]; me?: string; extra?: number }) {
  const { colors } = useTheme();
  const [w, setW] = useState(0);
  const all = members.filter(m => m.status === 'accepted').map(m => ({ m, score: m.progress + (m.user_id === me ? extra : 0) })).sort((a, b) => b.score - a.score);
  if (all.length < 2) return null;
  const top = all.slice(0, 5), mine = all.find(r => r.m.user_id === me);
  if (mine && !top.includes(mine)) top[4] = mine;
  // Lanes stay the same when someone overtakes
  const lanes = top.map(r => r.m.user_id).sort();
  const gap = Math.min(40, 88 / (lanes.length - 1));
  const lane = (id: string) => (lanes.indexOf(id) - (lanes.length - 1) / 2) * gap;
  const end = Math.max(c.target ?? all[0].score * 1.2, 0.01);

  const round = (n: number) => Math.round(n * 10) / 10;
  const name = (r: typeof all[number]) => r.m.user_id === me ? 'You' : (r.m.profile?.display_name ?? 'VYBE user').split(' ')[0];
  const lead = round(all[0].score - all[1].score);
  const says = !all[0].score ? 'On your marks. Nobody has moved yet!' : !lead ? 'Neck and neck!'
    : `${name(all[0])} ${all[0].m.user_id === me ? 'lead' : 'leads'} by ${lead} ${UNIT[c.metric]}`;

  const d = `M0 ${H / 2}${ts.map(t => `L${xAt(t, w).toFixed(1)} ${yAt(t).toFixed(1)}`).join('')}H${w}`;
  const fx = xAt(1, w) + 20, fy = H / 2;
  return (
    <View style={{ borderRadius: 24, overflow: 'hidden', backgroundColor: '#07070B', borderWidth: 1.5, borderColor: colors.purple }}>
      <View onLayout={e => setW(e.nativeEvent.layout.width)} style={{ height: H }} accessibilityLabel={says}>
        {w > 0 && (
          <Svg width={w} height={H} style={{ position: 'absolute' }}>
            <Path d={d} stroke="#A855F7" strokeOpacity={0.22} strokeWidth={104} strokeLinejoin="round" fill="none" />
            <Path d={d} stroke="#15151F" strokeWidth={94} strokeLinejoin="round" fill="none" />
            <Path d={d} stroke="#C8FF00" strokeOpacity={0.45} strokeWidth={2} strokeDasharray="10 12" fill="none" />
            {c.target != null && Array.from({ length: 16 }, (_, i) => (
              <Path key={i} d={`M${fx + (i % 2) * 6} ${fy - 47 + Math.floor(i / 2) * 11.75 + (i % 2 ? 5.9 : 0)}h6v5.9h-6z`} fill="#F4F4F8" />
            ))}
          </Svg>
        )}
        {w > 0 && [...top].reverse().map(r => (
          <Runner key={r.m.user_id} w={w} t={Math.min(1, r.score / end)} lane={lane(r.m.user_id)} first={r === all[0] && r.score > 0}
            ring={r.m.user_id === me ? '#C8FF00' : '#A855F7'}>
            <Avatar source={avatarSource(r.m.profile?.avatar)} name={r.m.profile?.display_name} size={SIZE - 5} />
          </Runner>
        ))}
      </View>
      <Text style={{ color: '#F4F4F8', fontWeight: '900', textAlign: 'center', paddingBottom: 12, paddingHorizontal: 12 }}>{says}</Text>
    </View>
  );
}
