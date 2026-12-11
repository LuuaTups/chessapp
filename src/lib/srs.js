// Spaced repetition: a small SM-2 style scheduler for single moves.
// card = { due, interval (days), ease, reps, lapses, last }

export const DAY = 24 * 60 * 60 * 1000;
export const RELEARN_MS = 10 * 60 * 1000;
export const MIN_EASE = 1.3;

export function newCard(now) {
  return { due: now, interval: 0, ease: 2.5, reps: 0, lapses: 0, last: null };
}

/** Grade a card. correct = played the right move on the first try. */
export function grade(card, correct, now) {
  const c = { ...card, last: now };
  if (correct) {
    if (c.reps === 0) c.interval = 1;
    else if (c.reps === 1) c.interval = 3;
    else c.interval = Math.round(c.interval * c.ease * 10) / 10;
    c.interval = Math.min(c.interval, 365);
    c.reps += 1;
    c.ease = Math.min(c.ease + 0.05, 3);
    c.due = now + c.interval * DAY;
    c.streak = (c.streak || 0) + 1;
  } else {
    c.lapses += 1;
    c.reps = 0;
    c.interval = 0;
    c.ease = Math.max(MIN_EASE, c.ease - 0.2);
    c.due = now + RELEARN_MS;
    c.streak = 0;
  }
  return c;
}

/** A move you have got wrong before and not yet answered right 3 times in a row. */
export function isWeak(card) {
  return !!card && card.lapses > 0 && (card.streak || 0) < 3;
}

/** Correct answer outside the schedule (e.g. in the mistakes drill): counts toward the streak only. */
export function practiceCorrect(card, now) {
  return { ...card, streak: (card.streak || 0) + 1, last: now };
}

/** Update the daily activity streak { last: dayKey, streak, best }. */
export function touchActivity(activity, now) {
  const today = dayKey(now);
  const a = activity || { last: null, streak: 0, best: 0 };
  if (a.last === today) return a;
  const streak = a.last === dayKey(now - DAY) ? a.streak + 1 : 1;
  return { last: today, streak, best: Math.max(a.best || 0, streak) };
}

/** Streak to show today: still alive if you practised today or yesterday. */
export function currentStreak(activity, now) {
  if (!activity || !activity.last) return 0;
  return activity.last === dayKey(now) || activity.last === dayKey(now - DAY) ? activity.streak : 0;
}

export function isDue(card, now) {
  return !!card && card.due <= now;
}

/** Local date string used for the daily new-move limit. */
export function dayKey(now) {
  const d = new Date(now);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}
