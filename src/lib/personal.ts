// Personal reminders: written from the person's own numbers. No phone code here, so it can be tested on a computer.
import { SLOTS, dayKey } from './dates';

/** Everyone gets these until Premium can be bought. Then set to false to make them Premium only. */
export const PERSONAL_FOR_ALL: boolean = true;

export interface Nudge { id: string; at: Date; title: string; body: string }
export interface DuelInfo { title: string; rival: string; mine: number; theirs: number; metric: string }
export interface PersonalInput {
  now: Date; name: string; reminders: { water: boolean; meals: boolean; plan: boolean; duels: boolean };
  kcalTarget: number; proteinTarget: number; waterTargetMl: number;
  eatenKcal: number; burnedKcal: number; proteinG: number; waterMl: number;
  loggedSlots: string[]; streak: number; waterBadge: boolean; planTitle?: string; duel?: DuelInfo | null;
}

const DAYS = 7;   // days planned ahead. Opening VYBE plans the next 7 again.
const WATER_HOURS = [10, 12, 15, 17, 19];
const TITLES: Record<string, (n: string) => string> = {
  breakfast: n => `Morning, ${n} 🍳`, morning_snack: n => `Snack time, ${n}? 🍎`, lunch: n => `${n}, lunch time 🍛`,
  evening_snack: n => `Chai-time snack, ${n}? ☕`, dinner: n => `Dinner time, ${n} 🍲`,
};
const num = (n: number) => Math.round(n).toLocaleString('en-IN');
const amount = (n: number, metric: string) => metric === 'km' ? `${Math.round(n * 10) / 10} km` : `${num(n)} ${metric}`;

function mealBody(p: PersonalInput, slot: string, today: boolean): string {
  const goal = `${num(p.kcalTarget)} kcal and ${num(p.proteinTarget)} g protein`;
  if (!today) return slot === 'breakfast' ? `Today's target is ${goal}. Log breakfast to get going.` : `Log it in VYBE to stay on track for ${goal}.`;
  if (!p.loggedSlots.length) {
    if (p.streak > 1 && slot === 'dinner') return `Log one meal today to keep your ${p.streak}-day streak alive 🔥`;
    return `Today's target is ${goal}. Nothing logged yet, start with this one.`;
  }
  const kcal = Math.round(p.kcalTarget - p.eatenKcal + p.burnedKcal), protein = Math.round(p.proteinTarget - p.proteinG);
  if (kcal <= 0) return protein > 0 ? `You reached your calorie target. ${num(protein)} g protein to go. Log what you have.` : 'You reached your calorie and protein targets 💪 Log what you have.';
  return protein > 0 ? `You have ${num(kcal)} kcal and ${num(protein)} g protein left today.` : `Protein target done 💪 You have ${num(kcal)} kcal left today.`;
}

export function personalNudges(p: PersonalInput): Nudge[] {
  const out: Nudge[] = [];
  for (let d = 0; d < DAYS; d++) {
    const today = d === 0;
    const add = (key: string, h: number, m: number, title: string, body: string) => {
      const at = new Date(p.now.getFullYear(), p.now.getMonth(), p.now.getDate() + d, h, m);
      if (at > p.now) out.push({ id: `vybe-${dayKey(at)}-${key}`, at, title, body });
    };
    if (p.reminders.plan && p.planTitle) add('plan', 7, 0, 'Mr. Vyb ⚡', `Morning ${p.name}! Your next step on "${p.planTitle}" is ready.`);
    if (p.reminders.meals) {
      SLOTS.filter(s => !today || !p.loggedSlots.includes(s.key))
        .forEach(s => add(s.key, s.remind[0], s.remind[1], TITLES[s.key](p.name), mealBody(p, s.key, today)));
    }
    if (p.reminders.water) {
      const left = Math.ceil((p.waterTargetMl - (today ? p.waterMl : 0)) / 250);
      if (left > 0) WATER_HOURS.forEach(h => add(`water${h}`, h, 0, `Water break, ${p.name} 💧`,
        !today ? `Your goal is ${left} glasses today.${p.waterBadge ? ' It counts for your water badge.' : ''}`
          : `${left} glass${left === 1 ? '' : 'es'} to go today${p.waterBadge ? ' for your water badge' : ''}.`));
    }
    // Duel scores change, so only for today
    if (today && p.reminders.duels && p.duel) {
      const { rival, mine, theirs, metric, title } = p.duel, gap = theirs - mine;
      add('duel', 18, 0, title, gap > 0 ? `${rival} is ${amount(gap, metric)} ahead. Time to catch up?`
        : gap < 0 ? `You lead ${rival} by ${amount(-gap, metric)}. Don't let up 😤` : `You and ${rival} are level. One session puts you in front.`);
    }
  }
  return out;
}
