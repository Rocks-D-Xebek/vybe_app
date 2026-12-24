// Keeps the phone's reminders up to date. Personal reminders use the latest numbers, so they are planned again after each change.
import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { useApp } from '../store/AppStore';
import { useAuth } from '../store/Auth';
import { dayKey } from '../lib/dates';
import { DuelInfo, PERSONAL_FOR_ALL, personalNudges } from '../lib/personal';
import { applyNudges, applyReminders } from '../lib/reminders';
import { myChallenges } from '../lib/social';

export function ReminderSync() {
  const app = useApp();
  const { isPremium, session } = useAuth();
  const personal = PERSONAL_FOR_ALL || isPremium;
  const me = session?.user.id;
  const [opened, setOpened] = useState(0);
  const [duel, setDuel] = useState<DuelInfo | null>(null);
  const r = app.reminders;
  const name = app.profile.name.split(' ')[0] || 'champ';

  useEffect(() => {
    const sub = AppState.addEventListener('change', s => { if (s === 'active') setOpened(Date.now()); });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!personal || !me || !r.duels) { setDuel(null); return; }
    myChallenges(me).then(list => {
      const x = list.filter(l => l.c.kind === 'duel' && l.c.status === 'active' && Date.parse(l.c.ends_at ?? '') > Date.now())
        .sort((a, b) => Date.parse(a.c.ends_at!) - Date.parse(b.c.ends_at!))[0];
      const mine = x?.members.find(m => m.user_id === me), rival = x?.members.find(m => m.user_id !== me);
      setDuel(x && mine && rival ? { title: x.c.title, rival: rival.profile?.display_name ?? 'Your rival', mine: mine.progress, theirs: rival.progress, metric: x.c.metric } : null);
    }).catch(() => {});
  }, [personal, me, r.duels, opened]);

  // Same fixed reminders every day
  useEffect(() => {
    if (Platform.OS !== 'web' && !personal) applyReminders(r, name, app.plan?.title);
  }, [personal, r, name, app.plan?.title]);

  useEffect(() => {
    if (Platform.OS === 'web' || !personal) return;
    const t = setTimeout(() => {
      const key = dayKey(), eaten = app.totalsFor(key);
      applyNudges(personalNudges({
        now: new Date(), name, reminders: r, kcalTarget: app.targets.calorieTarget, proteinTarget: app.targets.proteinTarget, waterTargetMl: app.targets.waterTargetMl,
        eatenKcal: eaten.calories, burnedKcal: app.burnedKcal(), proteinG: eaten.protein, waterMl: app.waterByDay[key] ?? 0,
        loggedSlots: app.todayMeals().map(m => m.category), streak: app.streak(),
        waterBadge: app.challenges.some(c => c.id === 'water-7' && !c.completedAt), planTitle: app.plan?.title, duel,
      }));
    }, 1500);
    return () => clearTimeout(t);
  }, [personal, r, name, app.meals, app.waterByDay, app.workouts, app.challenges, app.targets, app.plan, duel, opened]);

  return null;
}
