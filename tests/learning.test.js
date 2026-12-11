import { describe, it, expect } from 'vitest';
import { Chess } from 'chess.js';
import { STARTERS } from '../src/data/repertoires.js';
import { NOTES, noteFor } from '../src/data/notes.js';
import { buildTree, allLines, lineCardKeys } from '../src/lib/tree.js';
import { grade, newCard, isWeak, practiceCorrect, touchActivity, currentStreak, DAY } from '../src/lib/srs.js';
import { weakLines, weakCount } from '../src/lib/session.js';
import { judgeMoves, leftBook, material, classify, toCp, terminalEval, summary } from '../src/lib/review.js';
import { parseScore } from '../src/lib/engine.js';

const reps = STARTERS.map((s) => ({ ...s, tree: buildTree(s.lines) }));

describe('move explanations', () => {
  it('every note is on a position of its repertoire and explains a move of the repertoire side', () => {
    for (const [id, table] of Object.entries(NOTES)) {
      const rep = reps.find((r) => r.id === id);
      expect(rep, id).toBeTruthy();
      const prefixes = new Set();
      for (const line of allLines(rep.tree)) for (let i = 1; i <= line.length; i++) prefixes.add(line.slice(0, i).join(' '));
      for (const key of Object.keys(table)) {
        expect(prefixes.has(key), `${id}: ${key}`).toBe(true);
        const n = key.split(' ').length;
        const mover = n % 2 === 1 ? 'w' : 'b';
        expect(mover, `${id}: ${key} explains an opponent move`).toBe(rep.color);
      }
    }
  });
  it('looks notes up, own notes first', () => {
    const rep = reps.find((r) => r.id === 'caro');
    expect(noteFor(rep, ['e4', 'c6'])).toMatch(/d5/);
    expect(noteFor({ ...rep, notes: { 'e4 c6': 'minu' } }, ['e4', 'c6'])).toBe('minu');
    expect(noteFor(rep, ['e4', 'c6', 'd4'])).toBe(null);
  });
});

describe('mistakes drill', () => {
  it('a missed move stays weak until 3 right answers in a row', () => {
    let c = grade(newCard(0), true, 0);
    expect(isWeak(c)).toBe(false);
    c = grade(c, false, 1);
    expect(isWeak(c)).toBe(true);
    c = practiceCorrect(c, 2);
    c = practiceCorrect(c, 3);
    expect(isWeak(c)).toBe(true);
    c = grade(c, true, 4);
    expect(isWeak(c)).toBe(false);
    c = grade(c, false, 5);
    expect(c.streak).toBe(0);
  });
  it('finds lines with weak moves', () => {
    const rep = reps.find((r) => r.id === 'italian');
    const line = allLines(rep.tree)[0];
    const keys = lineCardKeys(rep.id, rep.color, line);
    const cards = {};
    for (const k of keys) cards[k] = grade(newCard(0), true, 0);
    expect(weakLines(rep, cards)).toEqual([]);
    cards[keys[2]] = grade(cards[keys[2]], false, 10);
    const w = weakLines(rep, cards);
    expect(w.length).toBe(1);
    expect(w[0].line).toEqual(line);
    expect(weakCount(reps, cards)).toBe(1);
  });
  it('cuts a weak line after the last learned move', () => {
    const rep = reps.find((r) => r.id === 'italian');
    const cards = { 'italian|e4': grade(newCard(0), false, 5), 'italian|e4 e5 Nf3': grade(newCard(0), true, 5) };
    const w = weakLines(rep, cards);
    expect(w.length).toBe(1);
    expect(w[0].line).toEqual(['e4', 'e5', 'Nf3']);
  });
});

describe('daily streak', () => {
  it('counts days in a row and resets after a gap', () => {
    const d0 = new Date(2026, 0, 10, 12).getTime();
    let a = touchActivity(null, d0);
    expect(a.streak).toBe(1);
    a = touchActivity(a, d0 + 1000);
    expect(a.streak).toBe(1);
    a = touchActivity(a, d0 + DAY);
    expect(a.streak).toBe(2);
    expect(currentStreak(a, d0 + 2 * DAY)).toBe(2);
    expect(currentStreak(a, d0 + 3 * DAY)).toBe(0);
    a = touchActivity(a, d0 + 4 * DAY);
    expect(a).toMatchObject({ streak: 1, best: 2 });
  });
});

describe('game review', () => {
  it('parses engine scores', () => {
    expect(parseScore('info depth 10 seldepth 12 multipv 1 score cp -35 nodes 1 pv e2e4')).toEqual({ cp: -35, mate: null });
    expect(parseScore('info depth 5 score mate 2 pv d1h5')).toEqual({ cp: null, mate: 2 });
    expect(parseScore('info depth 9 score cp 20 lowerbound nodes 4')).toBe(null);
    expect(parseScore('info string NNUE')).toBe(null);
  });
  it('classifies losses', () => {
    expect(classify(30)).toBe(null);
    expect(classify(70)).toBe('inaccuracy');
    expect(classify(150)).toBe('mistake');
    expect(classify(500)).toBe('blunder');
    expect(toCp({ mate: -3 })).toBe(-1000);
    expect(toCp({ cp: 5000 })).toBe(1000);
  });
  it('flags a hanging queen for the side that played it', () => {
    // 1.e4 e5 2.Qh5 g6?? 3.Qxe5+ wins the rook on h8 next.
    const moves = ['e4', 'e5', 'Qh5', 'g6', 'Qxe5+'];
    const evals = [
      { cp: 30, best: 'e2e4' },
      { cp: 30, best: 'e7e5' },
      { cp: 20, best: 'd1h5' },
      { cp: 10, best: 'b8c6' }, // black to move: Nc6 keeps it level
      { cp: 600, best: 'h5e5' }, // after ...g6?? white wins the rook
      { cp: 600, best: 'd8e7' },
    ];
    const black = judgeMoves(moves, evals, 'b');
    expect(black.map((j) => j.san)).toEqual(['e5', 'g6']);
    expect(black[1]).toMatchObject({ kind: 'blunder', best: 'Nc6' });
    const white = judgeMoves(moves, evals, 'w');
    expect(white.every((j) => !j.kind)).toBe(true);
    expect(summary(black)).toMatchObject({ blunder: 1, good: 1 });
  });
  it('only judges moves from the given ply on', () => {
    const moves = ['e4', 'e5', 'Nf3'];
    const evals = [{ cp: 0 }, { cp: -500 }, { cp: 0 }, { cp: 0 }];
    expect(judgeMoves(moves, evals, 'w', 2).map((j) => j.ply)).toEqual([2]);
  });
  it('knows where the game left the repertoire', () => {
    const rep = reps.find((r) => r.id === 'caro');
    expect(leftBook(rep.tree, ['e4', 'c6', 'd4', 'd5'], 'b')).toBe(null);
    expect(leftBook(rep.tree, ['e4', 'c6', 'd4', 'e5'], 'b')).toMatchObject({ ply: 3, mine: true, expected: ['d5'] });
    expect(leftBook(rep.tree, ['e4', 'c6', 'f4'], 'b')).toMatchObject({ ply: 2, mine: false });
  });
  it('counts captured material', () => {
    const m = material(['e4', 'd5', 'exd5', 'Qxd5', 'Nc3', 'Qxg2']);
    expect(m.w).toEqual(['p']);
    expect(m.b).toEqual(['p', 'p']);
    expect(m.diff).toBe(-1);
  });
  it('evaluates finished games without the engine', () => {
    const c = new Chess();
    for (const s of ['f3', 'e5', 'g4', 'Qh4#']) c.move(s);
    expect(terminalEval(c.fen()).cp).toBe(-1000);
    expect(terminalEval(new Chess().fen())).toBe(null);
  });
});
