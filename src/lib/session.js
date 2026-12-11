import { allLines, lineCardKeys } from './tree.js';
import { isDue, isWeak } from './srs.js';

/** Lines that contain at least one due card, most overdue first. */
export function dueLines(rep, cards, now) {
  const out = [];
  for (const line of allLines(rep.tree)) {
    const keys = lineCardKeys(rep.id, rep.color, line);
    const due = keys.filter((k) => isDue(cards[k], now));
    if (due.length && keys.every((k) => cards[k])) {
      out.push({ line, due: due.length, earliest: Math.min(...due.map((k) => cards[k].due)) });
    }
  }
  return out.sort((a, b) => a.earliest - b.earliest);
}

/** Lines that still have moves you have never learned, in study order. */
export function newLines(rep, cards) {
  const out = [];
  for (const line of allLines(rep.tree)) {
    const keys = lineCardKeys(rep.id, rep.color, line);
    const fresh = keys.filter((k) => !cards[k]);
    if (fresh.length) out.push({ line, fresh: fresh.length });
  }
  return out;
}

export function repStats(rep, cards, now) {
  const keys = new Set();
  for (const line of allLines(rep.tree)) for (const k of lineCardKeys(rep.id, rep.color, line)) keys.add(k);
  let learned = 0;
  let due = 0;
  for (const k of keys) {
    if (cards[k]) {
      learned++;
      if (isDue(cards[k], now)) due++;
    }
  }
  return { total: keys.size, learned, due, lines: allLines(rep.tree).length };
}

/** Drop cards whose moves are no longer in any repertoire. */
export function pruneCards(reps, cards) {
  const keep = new Set();
  for (const rep of reps) for (const line of allLines(rep.tree)) for (const k of lineCardKeys(rep.id, rep.color, line)) keep.add(k);
  const out = {};
  for (const [k, v] of Object.entries(cards)) if (keep.has(k)) out[k] = v;
  return out;
}

/**
 * Lines that contain moves you keep getting wrong, most recent mistake first.
 * A line is cut after the last move you have already learned, so unlearned moves are not quizzed.
 */
export function weakLines(rep, cards) {
  const out = [];
  const seen = new Set();
  const cuts = new Set();
  for (const line of allLines(rep.tree)) {
    const keys = lineCardKeys(rep.id, rep.color, line);
    const firstMissing = keys.findIndex((k) => !cards[k]);
    const known = firstMissing === -1 ? keys : keys.slice(0, firstMissing);
    if (!known.length) continue;
    const cutLen = known[known.length - 1].split('|')[1].split(' ').length;
    const cut = line.slice(0, cutLen);
    const weak = known.filter((k) => isWeak(cards[k]) && !seen.has(k));
    if (!weak.length || cuts.has(cut.join(' '))) continue;
    weak.forEach((k) => seen.add(k));
    cuts.add(cut.join(' '));
    out.push({ line: cut, weak: weak.length, latest: Math.max(...weak.map((k) => cards[k].last || 0)) });
  }
  return out.sort((a, b) => b.latest - a.latest);
}

export function weakCount(reps, cards) {
  const keys = new Set();
  for (const rep of reps) for (const line of allLines(rep.tree)) for (const k of lineCardKeys(rep.id, rep.color, line)) if (isWeak(cards[k])) keys.add(k);
  return keys.size;
}
