// GPS runs, walks and rides. The route stays on the phone while you move and is deleted at the end: only distance and time are kept.
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

export type GpsActivity = 'run' | 'walk' | 'cycling';
export const GPS_ACTIVITIES: { key: GpsActivity; label: string; icon: string; workout: string; maxSpeed: number }[] = [
  { key: 'run', label: 'Run', icon: 'run-fast', workout: 'Run', maxSpeed: 10 },
  { key: 'walk', label: 'Walk', icon: 'walk', workout: 'Walk', maxSpeed: 4 },
  { key: 'cycling', label: 'Ride', icon: 'bike', workout: 'Cycling', maxSpeed: 22 },   // metres per second
];
interface Point { lat: number; lon: number; t: number }
export interface GpsRun { activity: GpsActivity; startedAt: number; meters: number; movingMs: number; last: Point | null;
  /** Route so far, for the live drawing. Never sent anywhere. gap = metres between points */
  path?: { lat: number; lon: number }[]; gap?: number }
interface Fix { coords: { latitude: number; longitude: number; accuracy: number | null }; timestamp: number; mocked?: boolean }

const TASK = 'vybe-gps';
const KEY = 'vybe-gps-run';

export function metersBetween(a: Point, b: Point) {
  const rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(h));
}

const MAX_POINTS = 400;
/** Long routes keep every second point and then need points twice as far apart, so drawing stays fast */
function addToPath(path: NonNullable<GpsRun['path']>, gap: number, p: Point) {
  const end = path[path.length - 1];
  if (end && metersBetween({ ...end, t: 0 }, p) < gap) return { path, gap };
  const next = [...path, { lat: p.lat, lon: p.lon }];
  return next.length <= MAX_POINTS ? { path: next, gap } : { path: next.filter((_, i) => i % 2 === 0), gap: gap * 2 };
}

/** Adds new GPS readings. Skips weak or fake readings, standing still, and speeds too fast for the activity (a car). */
export function addFixes(run: GpsRun, fixes: Fix[]): GpsRun {
  const max = GPS_ACTIVITIES.find(a => a.key === run.activity)!.maxSpeed;
  let { meters, movingMs, last, path = [], gap = 8 } = run;
  for (const f of fixes) {
    const acc = f.coords.accuracy ?? 999;
    if (f.mocked || acc > 30 || f.timestamp < run.startedAt) continue;
    const p = { lat: f.coords.latitude, lon: f.coords.longitude, t: f.timestamp };
    if (!last) { last = p; ({ path, gap } = addToPath(path, gap, p)); continue; }
    const d = metersBetween(last, p), dt = p.t - last.t;
    if (dt <= 0 || d < Math.max(5, acc / 2)) continue;   // GPS wobble while standing
    const speed = d / (dt / 1000);
    if (speed <= max) { meters += d; if (speed >= 0.4) movingMs += dt; }
    last = p;
    ({ path, gap } = addToPath(path, gap, p));
  }
  return { ...run, meters, movingMs, last, path, gap };
}

let run: GpsRun | null = null;
export async function currentRun(): Promise<GpsRun | null> {
  if (!run) run = JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null');
  return run;
}

// Runs with the screen off too, and even if Android restarts the app in the background
if (Platform.OS !== 'web') {
  TaskManager.defineTask<{ locations: Fix[] }>(TASK, async ({ data, error }) => {
    if (error || !data) return;
    if (!(await currentRun())) return;
    run = addFixes(run!, data.locations);
    await AsyncStorage.setItem(KEY, JSON.stringify(run));
  });
}

export async function startRun(activity: GpsActivity) {
  const { granted, android } = await Location.requestForegroundPermissionsAsync();
  if (!granted) throw new Error('VYBE needs your location to measure distance. You can allow it in phone Settings > Apps > VYBE.');
  if (android?.accuracy === 'coarse') throw new Error('Choose "Precise" location for VYBE, or the distance will be wrong.');
  run = { activity, startedAt: Date.now(), meters: 0, movingMs: 0, last: null };
  await AsyncStorage.setItem(KEY, JSON.stringify(run));
  try {
    await Location.startLocationUpdatesAsync(TASK, {
      accuracy: Location.Accuracy.BestForNavigation, timeInterval: 2000, distanceInterval: 3,
      foregroundService: { notificationTitle: 'VYBE is tracking', notificationBody: 'Open VYBE to finish.', notificationColor: '#C8FF00' },
    });
  } catch (e) { await clearRun(); throw e; }
}

export async function stopTracking() {
  if (await Location.hasStartedLocationUpdatesAsync(TASK)) await Location.stopLocationUpdatesAsync(TASK);
}
export async function clearRun() {
  run = null;
  await AsyncStorage.removeItem(KEY);
}

export const clock = (ms: number) => {
  const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), two = (n: number) => String(n).padStart(2, '0');
  return `${h ? h + ':' : ''}${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
};
export const pace = (r: GpsRun) => r.meters < 50 ? '--:--' : clock(r.movingMs / (r.meters / 1000));
