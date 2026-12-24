// Health Connect: Android's shared place for health data from watches and other apps. VYBE only reads, never writes.
import { Linking, Platform } from 'react-native';
import {
  initialize, getSdkStatus, SdkAvailabilityStatus, requestPermission, getGrantedPermissions, readRecords, aggregateRecord,
  openHealthConnectSettings, ExerciseType,
} from 'react-native-health-connect';
import { dayKey } from './dates';
import { HealthData, Session, toSleep, toWorkouts } from './healthMap';

const DAYS = 7;
const WANTED = (['Steps', 'ExerciseSession', 'SleepSession', 'Weight'] as const).map(recordType => ({ accessType: 'read' as const, recordType }));
const nameOf = Object.fromEntries(Object.entries(ExerciseType).map(([k, v]) => [v, k]));

/** Shows Android's permission screen. Returns false if the person allowed nothing. */
export async function connectHealth(): Promise<boolean> {
  if (Platform.OS !== 'android') throw new Error('This works in the VYBE Android app.');
  const status = await getSdkStatus();
  if (status === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) {
    await Linking.openURL('market://details?id=com.google.android.apps.healthdata');
    throw new Error('Install or update Health Connect from the Play Store, then come back and tap Connect again.');
  }
  if (status !== SdkAvailabilityStatus.SDK_AVAILABLE) throw new Error('Health Connect does not work on this phone.');
  await initialize();
  return (await requestPermission(WANTED)).length > 0;
}

export async function readHealth(weightKg: number): Promise<HealthData> {
  await initialize();
  const allowed = new Set((await getGrantedPermissions()).map(p => p.recordType));
  const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - (DAYS - 1));
  const timeRangeFilter = { operator: 'between' as const, startTime: start.toISOString(), endTime: new Date().toISOString() };
  const out: HealthData = { steps: {}, workouts: [], sleep: {}, weights: [] };

  if (allowed.has('Steps')) {
    for (let i = 0; i < DAYS; i++) {
      const from = new Date(start); from.setDate(from.getDate() + i);
      const to = new Date(from); to.setDate(to.getDate() + 1);
      // Android adds the apps together without counting the same steps twice
      const r = await aggregateRecord({ recordType: 'Steps', timeRangeFilter: { operator: 'between', startTime: from.toISOString(), endTime: to.toISOString() } });
      if (r.COUNT_TOTAL) out.steps[dayKey(from)] = r.COUNT_TOTAL;
    }
  }
  const session = (r: { startTime: string; endTime: string; metadata?: { id?: string }; exerciseType?: number }): Session =>
    ({ id: r.metadata?.id ?? r.startTime, name: nameOf[r.exerciseType ?? -1], start: Date.parse(r.startTime), end: Date.parse(r.endTime) });
  if (allowed.has('ExerciseSession')) out.workouts = toWorkouts((await readRecords('ExerciseSession', { timeRangeFilter })).records.map(session), weightKg);
  if (allowed.has('SleepSession')) out.sleep = toSleep((await readRecords('SleepSession', { timeRangeFilter })).records.map(session), t => dayKey(new Date(t)));
  if (allowed.has('Weight')) {
    out.weights = (await readRecords('Weight', { timeRangeFilter })).records.map(r => ({ kg: Math.round(r.weight.inKilograms * 10) / 10, at: Date.parse(r.time) }));
  }
  return out;
}

export const manageHealth = () => openHealthConnectSettings();
