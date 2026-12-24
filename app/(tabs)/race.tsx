import React, { useEffect } from 'react';
import { View, Text, ScrollView, Pressable, ImageBackground } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useTheme, FONT } from '../../src/theme/ThemeContext';
import { useApp } from '../../src/store/AppStore';
import { Logo, Section } from '../../src/components/ui';
import { Badge, PremiumLock } from '../../src/components/vybe';
import { SocialRace } from '../../src/components/SocialRace';
import { useAuth } from '../../src/store/Auth';
import { GradientButton } from '../../src/components/GradientButton';
import { IMG } from '../../src/lib/images';
import { CHALLENGES, badgeCounts, challengeStatus, tierOf } from '../../src/lib/challenges';

export default function Race() {
  const { colors } = useTheme();
  const app = useApp();
  const insets = useSafeAreaInsets();
  const auth = useAuth();

  // Mark challenges complete as soon as the logs reach the target
  useEffect(() => {
    const newlyDone = app.challenges.filter(j => !j.completedAt).filter(j => {
      const c = CHALLENGES.find(x => x.id === j.id);
      return c && challengeStatus(c, app, j.joinedAt).done;
    });
    if (newlyDone.length) {
      app.set('challenges', prev => prev.map(j => newlyDone.some(n => n.id === j.id) ? { ...j, completedAt: Date.now() } : j));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      const before = badgeCounts(app);
      newlyDone.forEach(n => router.push({ pathname: '/badge', params: { id: n.id, count: String((before[n.id] ?? 0) + 1), fresh: '1' } }));
    }
  }, [app.meals, app.workouts, app.waterByDay]);

  // Completed entries stay forever (they are the earned badges); at most one running entry per challenge.
  const running = (id: string) => app.challenges.find(c => c.id === id && !c.completedAt);
  const join = (id: string) => {
    app.set('challenges', prev => [...prev.filter(c => !(c.id === id && !c.completedAt)), { id, joinedAt: Date.now() }]);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  };
  const active = CHALLENGES.filter(c => running(c.id));
  const available = CHALLENGES.filter(c => !running(c.id));
  const counts = badgeCounts(app);
  const tier = (id: string) => tierOf(id, counts[id] ?? 0);
  const openStreak = app.openStreak();

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
      <View style={{ paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' }}>
        <Logo size={30} tagline={false} />
        <View style={{ flex: 1 }} />
        <Text style={{ color: colors.lime, fontWeight: '900', fontSize: 16 }}>Race & Challenges</Text>
      </View>

      <View style={{ paddingHorizontal: 16, gap: 22, marginTop: 14 }}>
        {/* 1v1 / group challenges with friends, leaderboards */}
        <SocialRace />

        {/* Active solo challenges */}
        {active.length > 0 && (
          <View>
            <Section title="Your challenges" />
            <View style={{ gap: 12 }}>
              {active.map(c => {
                const j = running(c.id)!;
                const st = challengeStatus(c, app, j.joinedAt);
                return (
                  <View key={c.id} style={[card(colors), { flexDirection: 'row', gap: 14, alignItems: 'center', borderColor: c.badge.colors[0] }]}>
                    <Badge id={c.id} size={62} tier={tier(c.id)} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontWeight: '900', fontSize: 15 }}>{c.title}</Text>
                      <Text style={{ color: colors.sub, fontSize: 12, marginTop: 2 }}>{c.desc}</Text>
                      <View style={{ height: 7, borderRadius: 4, backgroundColor: colors.surface2, marginTop: 8, overflow: 'hidden' }}>
                        <LinearGradient colors={c.badge.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                          style={{ height: '100%', width: `${Math.min(100, (st.value / c.target) * 100)}%` }} />
                      </View>
                      <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700', marginTop: 5 }}>
                        {Math.round(st.value).toLocaleString()} / {c.target.toLocaleString()} {c.unit} · {st.expired ? 'time up, try again' : `${st.daysLeft} day${st.daysLeft === 1 ? '' : 's'} left`}
                      </Text>
                    </View>
                    {st.expired && <Pressable onPress={() => join(c.id)}><Ionicons name="refresh" size={22} color={colors.lime} /></Pressable>}
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* Available solo challenges */}
        <View>
          <Section title="Solo challenges" />
          <Text style={{ color: colors.sub, marginTop: -4, marginBottom: 12 }}>Tracked from your own logs. Finish one again to take its badge from Bronze to Silver, Gold and Diamond.</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {available.map(c => (
              <Pressable key={c.id} onPress={() => join(c.id)}
                style={[card(colors), { width: '47.5%', alignItems: 'center', gap: 8, paddingVertical: 18 }]}>
                <Badge id={c.id} size={96} tier={tier(c.id)} />
                <Text style={{ color: colors.text, fontWeight: '900', textAlign: 'center' }}>{c.title}</Text>
                <Text style={{ color: colors.sub, fontSize: 12, textAlign: 'center', minHeight: 32 }}>{c.desc}</Text>
                <View style={{ backgroundColor: tier(c.id) >= 0 ? colors.surface2 : colors.lime, marginTop: 4, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 7 }}>
                  <Text style={{ color: tier(c.id) >= 0 ? colors.text : colors.onAccent, fontWeight: '900', fontSize: 12 }}>
                    {tier(c.id) < 0 ? 'Join' : tier(c.id) < 3 ? 'Go again, level up' : 'Go again'}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Premium: race anyone. The weekly Global Race is not built yet, so it is not sold as a feature. */}
        <View>
          <Section title="Race the world 🌍" />
          <View style={{ gap: 12 }}>
            <ImageBackground source={IMG.raceHero} style={{ width: '100%', height: 150, borderRadius: 22, overflow: 'hidden', backgroundColor: '#07070B' }} imageStyle={{ opacity: 0.55 }} resizeMode="cover">
              <View style={{ flex: 1, padding: 16, justifyContent: 'center' }}>
                <Text style={{ fontFamily: FONT.marker, color: '#FFFFFF', fontSize: 28 }}>MOVE <Text style={{ color: '#C8FF00' }}>DIFFERENT.</Text></Text>
              </View>
            </ImageBackground>
            {auth.isPremium ? (
              <GradientButton title="Challenge someone anywhere" icon="arrow-forward"
                onPress={() => router.push(auth.session ? { pathname: '/challenge/new', params: { random: '1' } } : '/login')} />
            ) : (
              <PremiumLock title="Race the world"
                text="Challenge anyone in any country, create group challenges and run unlimited battles."
                onUnlock={() => router.push('/premium')} />
            )}
            <Text style={{ color: colors.sub, fontSize: 12, textAlign: 'center' }}>Weekly Global Race: coming in a later update.</Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const card = (c: any) => ({ backgroundColor: c.surface, borderRadius: 22, borderWidth: 1, borderColor: c.border, padding: 14 });
