// GPS run, walk or ride. Saves a workout and adds the result to matching live challenges.
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, ScrollView, Alert, Platform } from 'react-native';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme, FONT } from '../src/theme/ThemeContext';
import { useApp } from '../src/store/AppStore';
import { useAuth } from '../src/store/Auth';
import { ScreenHeader, Choice } from '../src/components/ui';
import { GradientButton } from '../src/components/GradientButton';
import { NeonRoute } from '../src/components/NeonRoute';
import { RaceTrack } from '../src/components/RaceTrack';
import { GPS_ACTIVITIES, GpsActivity, GpsRun, currentRun, startRun, stopTracking, clearRun, clock, pace } from '../src/lib/gps';
import { kcalFor } from '../src/lib/workouts';
import { addEntry, myChallenges, Challenge, Member } from '../src/lib/social';

export default function Run() {
  const { colors } = useTheme();
  const app = useApp();
  const auth = useAuth();
  const me = auth.session?.user.id;
  const [activity, setActivity] = useState<GpsActivity>('run');
  const [run, setRun] = useState<GpsRun | null>(null);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const posted = useRef(new Set<string>());   // challenges already updated, if saving has to be tried again

  useEffect(() => {
    const tick = () => { currentRun().then(r => setRun(r && { ...r })); setNow(Date.now()); };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);

  // Live challenges this run counts for, so you can see friends on the race track while you move
  const [races, setRaces] = useState<{ c: Challenge; members: Member[] }[]>([]);
  const matching = async (a: GpsActivity) => !me ? [] : (await myChallenges(me)).filter(({ c, members }) => c.status === 'active'
    && (c.activity === a || c.activity === 'any') && new Date(c.ends_at!).getTime() > Date.now() && members.some(m => m.user_id === me && m.status === 'accepted'));
  useEffect(() => {
    if (!run) { setRaces([]); return; }
    const load = () => { matching(run.activity).then(setRaces).catch(() => {}); };
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, [run?.startedAt, me]);

  async function start() {
    if (Platform.OS === 'web') { Alert.alert('Phone only', 'GPS tracking works in the app on your phone.'); return; }
    setBusy(true);
    try { await startRun(activity); setRun(await currentRun()); } catch (e: any) { Alert.alert('Could not start', e?.message ?? 'Try again'); }
    setBusy(false);
  }

  const kind = GPS_ACTIVITIES.find(a => a.key === (run?.activity ?? activity))!;
  const minutes = run ? Math.round(run.movingMs / 60000) : 0;
  const kcal = kcalFor(kind.workout, minutes, app.profile.currentWeightKg);

  const km = Math.round((run?.meters ?? 0) / 10) / 100;
  const value = (c: Challenge) => c.metric === 'km' ? km : c.metric === 'minutes' ? minutes : c.metric === 'kcal' ? kcal : c.metric === 'sessions' ? 1 : 0;
  const race = races.find(r => r.c.metric !== 'reps' && r.members.filter(m => m.status === 'accepted').length > 1);

  async function finish(r: GpsRun) {
    setBusy(true);
    try {
      await stopTracking();
      const live = (await matching(r.activity)).filter(({ c }) => value(c) > 0);
      for (const { c } of live) {
        if (posted.current.has(c.id)) continue;
        await addEntry(c.id, value(c), `${km} km ${kind.label.toLowerCase()}`, 'gps');
        posted.current.add(c.id);
      }
      app.addWorkout({ type: kind.workout, minutes: Math.max(1, minutes), kcal });
      await clearRun();
      Alert.alert(`${km} km done 🔥`, live.length ? `Saved, and added to ${live.length} challenge${live.length > 1 ? 's' : ''}.` : 'Saved to your workouts.');
      router.back();
    } catch (e: any) { Alert.alert('Not saved yet', `${e?.message ?? 'Check your internet.'}\n\nYour distance is safe. Tap Finish to try again.`); }
    setBusy(false);
  }

  const askFinish = () => run && (run.meters < 50
    ? Alert.alert('Too short to save', 'VYBE needs at least 50 metres.', [{ text: 'Keep going', style: 'cancel' }, { text: 'Stop', style: 'destructive', onPress: discard }])
    : finish(run));
  async function discard() { await stopTracking(); await clearRun(); setRun(null); }

  const stat = (l: string, v: string) => (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={{ color: colors.text, fontSize: 24, fontWeight: '900' }}>{v}</Text>
      <Text style={{ color: colors.sub, fontSize: 12 }}>{l}</Text>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScreenHeader title={run ? `${kind.label} in progress` : 'GPS tracking'} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
        {!run && (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {GPS_ACTIVITIES.map(a => <Choice flex key={a.key} label={a.label} selected={activity === a.key} onPress={() => setActivity(a.key)} />)}
          </View>
        )}
        <View style={{ backgroundColor: colors.surface, borderRadius: 24, borderWidth: 1.5, borderColor: run ? colors.lime : colors.border, padding: 20, gap: 18 }}>
          <View style={{ alignItems: 'center' }}>
            <MaterialCommunityIcons name={kind.icon as any} size={34} color={colors.lime} />
            <Text style={{ color: colors.text, fontFamily: FONT.marker, fontSize: 64 }}>{((run?.meters ?? 0) / 1000).toFixed(2)}</Text>
            <Text style={{ color: colors.sub, fontWeight: '800' }}>KILOMETRES</Text>
          </View>
          <View style={{ flexDirection: 'row' }}>
            {stat('total time', run ? clock(now - run.startedAt) : '00:00')}
            {stat('moving time', run ? clock(run.movingMs) : '00:00')}
            {stat('min / km', run ? pace(run) : '--:--')}
          </View>
        </View>
        {run && <NeonRoute run={run} />}
        {race && (
          <View style={{ gap: 8 }}>
            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 16 }}>{race.c.title}</Text>
            <RaceTrack c={race.c} members={race.members} me={me} extra={posted.current.has(race.c.id) || race.c.metric === 'sessions' ? 0 : value(race.c)} />
          </View>
        )}
        {run ? (
          <>
            <GradientButton title="Finish and save" icon="checkmark" variant="neon" busy={busy} onPress={askFinish} />
            <Pressable onPress={() => Alert.alert('Discard this session?', 'The distance will be lost.', [{ text: 'Keep going', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: discard }])}>
              <Text style={{ color: colors.danger, fontWeight: '800', textAlign: 'center' }}>Discard</Text>
            </Pressable>
          </>
        ) : <GradientButton title={`Start ${kind.label.toLowerCase()}`} icon="play" variant="neon" busy={busy} onPress={start} />}
        <Text style={{ color: colors.sub, fontSize: 12, textAlign: 'center', lineHeight: 18 }}>
          You can lock your phone while it counts. Your route stays on this phone and is deleted when you finish. Friends see only your score, never where you are.
        </Text>
      </ScrollView>
    </View>
  );
}
