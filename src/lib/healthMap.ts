// Turns Health Connect records into VYBE data. No phone code here, so it can be tested on a computer.
import { kcalFor } from './workouts';

export interface HealthWorkout { id: string; type: string; minutes: number; at: number; kcal: number }
export interface HealthData {
  steps: Record<string, number>; workouts: HealthWorkout[]; sleep: Record<string, number>; weights: { kg: number; at: number }[];
}

const TYPES: Record<string, string> = {
  RUNNING: 'Run', RUNNING_TREADMILL: 'Run', WALKING: 'Walk', BIKING: 'Cycling', BIKING_STATIONARY: 'Cycling',
  STRENGTH_TRAINING: 'Weight training', WEIGHTLIFTING: 'Weight training', HIGH_INTENSITY_INTERVAL_TRAINING: 'HIIT', BOXING: 'Boxing',
  ELLIPTICAL: 'Cardio machine', ROWING_MACHINE: 'Cardio machine', STAIR_CLIMBING_MACHINE: 'Cardio machine',
  SWIMMING_POOL: 'Swimming', SWIMMING_OPEN_WATER: 'Swimming', YOGA: 'Yoga', STRETCHING: 'Stretching', DANCING: 'Dance',
  JUMP_ROPE: 'Skipping', CRICKET: 'Cricket', SOCCER: 'Football', BADMINTON: 'Badminton', HIKING: 'Trekking',
};

export interface Session { id: string; name?: string; start: number; end: number }

/** Two apps often save the same workout (watch + Strava): overlapping sessions count once, the longest wins. */
export function toWorkouts(sessions: Session[], weightKg: number): HealthWorkout[] {
  const kept: Session[] = [];
  for (const s of [...sessions].sort((a, b) => (b.end - b.start) - (a.end - a.start))) {
    if (s.end - s.start >= 3 * 60000 && !kept.some(k => s.start < k.end && k.start < s.end)) kept.push(s);
  }
  return kept.map(s => {
    const type = TYPES[s.name ?? ''] ?? 'Sports', minutes = Math.round((s.end - s.start) / 60000);
    return { id: 'hc-' + s.id, type, minutes, at: s.end, kcal: kcalFor(type, minutes, weightKg) };
  });
}

/** Hours slept per day, counted on the day you wake up. Overlapping recordings count once. */
export function toSleep(sessions: Session[], dayOf: (t: number) => string): Record<string, number> {
  const out: Record<string, number> = {};
  let covered = 0;
  for (const s of [...sessions].sort((a, b) => a.start - b.start)) {
    const from = Math.max(s.start, covered);
    if (s.end <= from) continue;
    out[dayOf(s.end)] = (out[dayOf(s.end)] ?? 0) + (s.end - from) / 3600000;
    covered = s.end;
  }
  for (const k in out) out[k] = Math.round(out[k] * 2) / 2;
  return out;
}

interface Current { workouts: HealthWorkout[]; weights: { kg: number; at: number }[]; dayLogs: Record<string, { sleepHrs?: number }>; stepsByDay: Record<string, number>; removed: string[] }
/** Adds new health data. What the person typed or deleted in VYBE always wins. */
export function mergeHealth<T extends Current>(d: T, h: HealthData): T {
  const known = new Set([...d.workouts.map(w => w.id), ...d.removed]);
  const typed = d.workouts.filter(w => !w.id.startsWith('hc-'));
  // Already logged in VYBE around the same time (for example a VYBE GPS run also seen by the watch)
  const fresh = h.workouts.filter(w => !known.has(w.id) && !typed.some(t => t.at >= w.at - w.minutes * 60000 && t.at <= w.at + 30 * 60000));
  const dayLogs = { ...d.dayLogs };
  for (const k in h.sleep) if (dayLogs[k]?.sleepHrs == null && h.sleep[k] > 0) dayLogs[k] = { ...dayLogs[k], sleepHrs: h.sleep[k] };
  const times = new Set(d.weights.map(w => w.at));
  return {
    ...d, dayLogs, stepsByDay: { ...d.stepsByDay, ...h.steps },
    workouts: [...fresh, ...d.workouts].sort((a, b) => b.at - a.at).slice(0, 1000),
    weights: [...h.weights.filter(w => !times.has(w.at)), ...d.weights].sort((a, b) => b.at - a.at).slice(0, 365),
  };
}
