// Battle video: record a set, type the reps, get a clip with the VYBE logo and score to share.
// The video stays on the phone. Only the score goes to the challenge.
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, Alert, Platform, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { useTheme, FONT } from '../src/theme/ThemeContext';
import { useAuth } from '../src/store/Auth';
import { ScreenHeader, Choice, Logo } from '../src/components/ui';
import { GradientButton } from '../src/components/GradientButton';
import { stampVideo } from '../src/lib/videoStamp';
import { addEntry } from '../src/lib/social';
import { clock } from '../src/lib/gps';

const EXERCISES = ['Push-ups', 'Squats', 'Pull-ups', 'Burpees', 'Sit-ups', 'Lunges'];
const MAX_SECONDS = 60;

export default function Battle() {
  const { colors } = useTheme();
  const auth = useAuth();
  const { id, title, metric } = useLocalSearchParams<{ id: string; title: string; metric: string }>();
  const [perm, askPerm] = useCameraPermissions();
  const cam = useRef<CameraView>(null);
  const stamp = useRef<any>(null);   // captured as an image
  const [facing, setFacing] = useState<'front' | 'back'>('front');
  const [ready, setReady] = useState(false);
  const [count, setCount] = useState(0);            // 3, 2, 1 before recording
  const [startedAt, setStartedAt] = useState(0);    // 0 = not recording
  const [now, setNow] = useState(0);
  const [clip, setClip] = useState<{ uri: string; ms: number } | null>(null);
  const [exercise, setExercise] = useState(EXERCISES[0]);
  const [reps, setReps] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [scored, setScored] = useState(false);

  useEffect(() => {
    if (!count) return;
    const t = setTimeout(() => { if (count === 1) record(); setCount(count - 1); }, 1000);
    return () => clearTimeout(t);
  }, [count]);
  useEffect(() => {
    if (!startedAt) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [startedAt]);

  async function record() {
    const t0 = Date.now();
    setNow(t0); setStartedAt(t0);
    try {
      const v = await cam.current!.recordAsync({ maxDuration: MAX_SECONDS });
      if (v?.uri) setClip({ uri: v.uri, ms: Math.min(Date.now() - t0, MAX_SECONDS * 1000) });
    } catch (e: any) { Alert.alert('Recording stopped', e?.message ?? 'Try again'); }
    setStartedAt(0);
  }

  const n = parseInt(reps, 10) || 0;
  async function make() {
    setBusy(true);
    try {
      const png = await captureRef(stamp, { format: 'png', width: 720, height: 1280 });
      setDone(await stampVideo(clip!.uri, png));
    } catch (e: any) { Alert.alert('Could not make the video', e?.message ?? 'Try again'); }
    setBusy(false);
  }
  async function addScore() {
    setBusy(true);
    try {
      await addEntry(id, metric === 'reps' ? n : 1, `${n} ${exercise.toLowerCase()} in ${clock(clip!.ms)}`, 'video');
      setScored(true);
    } catch (e: any) { Alert.alert('Could not add your score', e?.message ?? 'Try again'); }
    setBusy(false);
  }
  const share = () => Sharing.shareAsync(done!, { mimeType: 'video/mp4', dialogTitle: 'Share your battle' })
    .catch((e: any) => Alert.alert('Could not share', e?.message ?? 'Try again'));

  if (Platform.OS === 'web' || !perm?.granted) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <ScreenHeader title="Battle video" />
        <View style={{ padding: 24, gap: 16 }}>
          <Text style={{ color: colors.text, fontSize: 17, fontWeight: '800', lineHeight: 24 }}>Record one set, up to {MAX_SECONDS} seconds. VYBE puts the logo and your score on the video.</Text>
          <Text style={{ color: colors.sub, lineHeight: 20 }}>The video stays on your phone until you share it. There is no sound, so you can add music in Instagram or WhatsApp.</Text>
          {Platform.OS !== 'web' && <GradientButton title="Allow camera" icon="videocam" variant="neon"
            onPress={async () => { const r = await askPerm(); if (!r.granted && !r.canAskAgain) Alert.alert('Camera is off', 'Allow it in phone Settings > Apps > VYBE > Permissions.'); }} />}
        </View>
      </View>
    );
  }

  if (!clip) {
    const secs = startedAt ? now - startedAt : 0;
    return (
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <CameraView ref={cam} style={StyleSheet.absoluteFill} mode="video" mute facing={facing} videoQuality="720p" onCameraReady={() => setReady(true)} />
        <ScreenHeader title={startedAt ? `● ${clock(secs)}` : 'Battle video'} />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          {count > 0 && <Text style={{ color: '#C8FF00', fontFamily: FONT.marker, fontSize: 140 }}>{count}</Text>}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 40, paddingBottom: 48 }}>
          <View style={{ width: 48 }} />
          <Pressable accessibilityLabel={startedAt ? 'Stop recording' : 'Start recording'} disabled={!ready || count > 0}
            onPress={() => startedAt ? cam.current?.stopRecording() : setCount(3)}
            style={{ width: 78, height: 78, borderRadius: 39, borderWidth: 5, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', opacity: ready ? 1 : 0.4 }}>
            <View style={{ width: startedAt ? 30 : 58, height: startedAt ? 30 : 58, borderRadius: startedAt ? 6 : 29, backgroundColor: '#FF3B5C' }} />
          </Pressable>
          <Pressable accessibilityLabel="Switch camera" disabled={!!startedAt || count > 0} onPress={() => { setReady(false); setFacing(f => f === 'front' ? 'back' : 'front'); }}
            style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center', opacity: startedAt ? 0 : 1 }}>
            <Ionicons name="camera-reverse" size={26} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScreenHeader title="Your score" />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {!done && (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {EXERCISES.map(x => <Choice key={x} label={x} selected={exercise === x} onPress={() => setExercise(x)} />)}
            </View>
            <TextInput value={reps} onChangeText={t => setReps(t.replace(/\D/g, '').slice(0, 4))} keyboardType="number-pad" placeholder="How many reps?" placeholderTextColor={colors.sub}
              style={{ backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, color: colors.text, fontSize: 22, fontWeight: '900', padding: 14, textAlign: 'center' }} />
          </>
        )}
        {/* This picture is drawn on every frame of the video, so it has no background */}
        <View style={{ alignSelf: 'center', backgroundColor: '#26263A', borderRadius: 18, overflow: 'hidden' }}>
          <View ref={stamp} collapsable={false} style={{ width: 225, height: 400, justifyContent: 'space-between', padding: 14 }}>
            <Logo size={26} onDark />
            <View style={{ backgroundColor: 'rgba(7,7,11,0.72)', borderRadius: 14, borderWidth: 1.5, borderColor: '#C8FF00', padding: 10 }}>
              <Text numberOfLines={1} style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 11 }}>@{auth.profile?.username ?? 'vyber'} · {title}</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: '#C8FF00', fontFamily: FONT.marker, fontSize: 24 }}>{n} {exercise}</Text>
              <Text style={{ color: '#D8D8E4', fontWeight: '700', fontSize: 10 }}>in {clock(clip.ms)} · govybe.fit</Text>
            </View>
          </View>
        </View>
        {!done ? (
          <>
            <GradientButton title="Make my video" icon="flash" variant="neon" busy={busy} disabled={!n} onPress={make} />
            <Choice label="Record again" onPress={() => { setClip(null); setReady(false); }} />
          </>
        ) : (
          <>
            <GradientButton title="Share or save video" icon="share-social" variant="neon" onPress={share} />
            {(metric === 'reps' || metric === 'sessions') && (
              <GradientButton title={scored ? 'Score added ✓' : metric === 'reps' ? `Add ${n} reps to the challenge` : 'Add 1 session to the challenge'} icon="add"
                busy={busy} disabled={scored} onPress={addScore} />
            )}
            <Choice label="Done" onPress={() => router.back()} />
          </>
        )}
        <Text style={{ color: colors.sub, fontSize: 12, textAlign: 'center' }}>Your opponent sees your score here, not the video. Share the clip with them to prove it.</Text>
      </ScrollView>
    </View>
  );
}
