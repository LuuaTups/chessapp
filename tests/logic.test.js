import { describe, it, expect } from 'vitest';
import { STARTERS } from '../src/data/repertoires.js';
import { buildTree, allLines, conflicts, lineCardKeys, mergeLine, removeLine, weightedPick, parseLine, allCardKeys } from '../src/lib/tree.js';
import { grade, newCard, DAY, RELEARN_MS } from '../src/lib/srs.js';
import { dueLines, newLines, repStats, pruneCards } from '../src/lib/session.js';
import { openingName } from '../src/lib/openings.js';

const reps = STARTERS.map((s) => ({ ...s, tree: buildTree(s.lines) }));

describe('starter repertoires', () => {
  it('every line is legal', () => {
    for (const s of STARTERS) expect(() => buildTree(s.lines)).not.toThrow();
  });
  it('the repertoire side never has two moves in one position', () => {
    for (const r of reps) expect(conflicts(r)).toEqual([]);
  });
  it('each repertoire has lines and cards', () => {
    for (const r of reps) {
      expect(allLines(r.tree).length).toBeGreaterThan(10);
      expect(allCardKeys(r).length).toBeGreaterThan(20);
    }
  });
  it('lines start with the right side to move', () => {
    const w = reps.find((r) => r.color === 'w');
    expect(lineCardKeys(w.id, 'w', ['e4', 'e5', 'Nf3'])).toEqual(['italian|e4', 'italian|e4 e5 Nf3']);
  });
  it('every line ends on a known opening name', () => {
    for (const r of reps) for (const l of allLines(r.tree)) expect(openingName(l)).not.toBeNull();
  });
});

describe('tree editing', () => {
  it('parses weights', () => {
    expect(parseLine('e4 e5@45')).toEqual([{ san: 'e4' }, { san: 'e5', w: 45 }]);
  });
  it('merges a new branch without touching others', () => {
    const r = { id: 't', color: 'w', tree: buildTree(['e4 e5 Nf3']) };
    const { tree, replaced } = mergeLine(r, ['e4', 'c5', 'Nf3']);
    expect(replaced).toEqual([]);
    expect(allLines(tree).length).toBe(2);
  });
  it('replaces a conflicting own move', () => {
    const r = { id: 't', color: 'w', tree: buildTree(['e4 e5 Nf3 Nc6 Bc4']) };
    const { tree, replaced } = mergeLine(r, ['e4', 'e5', 'Nc3']);
    expect(replaced[0].old).toEqual(['Nf3']);
    expect(allLines(tree)).toEqual([['e4', 'e5', 'Nc3']]);
  });
  it('removes only the branch of a line', () => {
    const r = { id: 't', color: 'w', tree: buildTree(['e4 e5 Nf3', 'e4 c5 c3']) };
    expect(allLines(removeLine(r, ['e4', 'c5', 'c3']))).toEqual([['e4', 'e5', 'Nf3']]);
  });
  it('weighted pick follows weights', () => {
    const kids = [{ san: 'a', w: 90 }, { san: 'b', w: 10 }];
    expect(weightedPick(kids, () => 0.5).san).toBe('a');
    expect(weightedPick(kids, () => 0.95).san).toBe('b');
  });
});

describe('spaced repetition', () => {
  const now = 1_000_000_000_000;
  it('grows intervals on correct answers', () => {
    let c = newCard(now);
    c = grade(c, true, now);
    expect(c.interval).toBe(1);
    c = grade(c, true, now);
    expect(c.interval).toBe(3);
    c = grade(c, true, now);
    expect(c.interval).toBeGreaterThan(7);
    expect(c.due).toBe(now + c.interval * DAY);
  });
  it('a mistake resets and comes back soon', () => {
    let c = grade(grade(newCard(now), true, now), true, now);
    c = grade(c, false, now);
    expect(c.reps).toBe(0);
    expect(c.lapses).toBe(1);
    expect(c.due).toBe(now + RELEARN_MS);
    expect(c.ease).toBeLessThan(2.5);
  });
  it('ease never drops below 1.3', () => {
    let c = newCard(now);
    for (let i = 0; i < 20; i++) c = grade(c, false, now);
    expect(c.ease).toBe(1.3);
  });
});

describe('sessions', () => {
  const now = 2_000_000_000_000;
  const rep = { id: 't', color: 'w', tree: buildTree(['e4 e5 Nf3', 'e4 c5 c3']) };
  it('all lines are new at first', () => {
    expect(newLines(rep, {}).length).toBe(2);
    expect(dueLines(rep, {}, now)).toEqual([]);
  });
  it('due lines show up after learning', () => {
    const cards = {};
    for (const k of ['t|e4', 't|e4 e5 Nf3', 't|e4 c5 c3']) cards[k] = { ...newCard(now), due: now - 1 };
    cards['t|e4 c5 c3'].due = now + DAY;
    const d = dueLines(rep, cards, now);
    expect(d.map((x) => x.line.join(' '))).toEqual(['e4 e5 Nf3', 'e4 c5 c3']);
    expect(repStats(rep, cards, now)).toMatchObject({ total: 3, learned: 3, due: 2 });
  });
  it('prunes cards of deleted lines', () => {
    const cards = { 't|e4': newCard(now), 'x|d4': newCard(now) };
    expect(Object.keys(pruneCards([rep], cards))).toEqual(['t|e4']);
  });
});
