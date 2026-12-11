import { Chess } from 'chess.js';
import { nodeAt } from './tree.js';

export const CAP = 1000;
export const KINDS = {
  blunder: { min: 300, sym: '??', label: 'Suur viga' },
  mistake: { min: 120, sym: '?', label: 'Viga' },
  inaccuracy: { min: 60, sym: '?!', label: 'Ebatäpsus' },
};

/** Engine result {cp, mate} (white's view) to a capped centipawn number. */
export function toCp(e) {
  if (!e) return 0;
  if (e.mate != null) return e.mate > 0 ? CAP : e.mate < 0 ? -CAP : 0;
  return Math.max(-CAP, Math.min(CAP, e.cp ?? 0));
}

/** Evaluation of a finished position without the engine (mate/draw), or null if the game goes on. */
export function terminalEval(fen) {
  const c = new Chess(fen);
  if (c.isCheckmate()) return { cp: c.turn() === 'w' ? -CAP : CAP, mate: null, best: null };
  if (c.isDraw() || c.isStalemate()) return { cp: 0, mate: null, best: null };
  return null;
}

export function classify(loss) {
  if (loss >= KINDS.blunder.min) return 'blunder';
  if (loss >= KINDS.mistake.min) return 'mistake';
  if (loss >= KINDS.inaccuracy.min) return 'inaccuracy';
  return null;
}

/** All FENs of a game: start position plus one after every move. */
export function gameFens(moves) {
  const c = new Chess();
  const out = [c.fen()];
  for (const san of moves) {
    c.move(san);
    out.push(c.fen());
  }
  return out;
}

/**
 * Judge the user's moves.
 * evals[i] = engine result for the position after i plies (white's view, with `best` UCI move).
 * Returns one entry per user move from `fromPly` on: { ply, san, loss, kind, best (SAN or null), bestUci }.
 */
export function judgeMoves(moves, evals, user, fromPly = 0) {
  const sign = user === 'w' ? 1 : -1;
  const c = new Chess();
  const out = [];
  for (let i = 0; i < moves.length; i++) {
    const mover = c.turn();
    const fenBefore = c.fen();
    const res = c.move(moves[i]);
    if (mover !== user || i < fromPly) continue;
    const before = toCp(evals[i]) * sign;
    const after = toCp(evals[i + 1]) * sign;
    const bestUci = evals[i]?.best || null;
    const played = res.from + res.to + (res.promotion || '');
    let loss = Math.max(0, before - after);
    if (bestUci && bestUci === played) loss = 0;
    let best = null;
    if (bestUci && bestUci !== played) {
      try {
        best = new Chess(fenBefore).move({ from: bestUci.slice(0, 2), to: bestUci.slice(2, 4), promotion: bestUci[4] }).san;
      } catch {
        best = null;
      }
    }
    out.push({ ply: i, san: res.san, loss: Math.round(loss), kind: classify(loss), best, bestUci });
  }
  return out;
}

export function summary(judged) {
  const s = { blunder: 0, mistake: 0, inaccuracy: 0, good: 0 };
  for (const j of judged) s[j.kind || 'good']++;
  return s;
}

/**
 * Where the game left the repertoire.
 * Returns null if every move was in the repertoire, otherwise
 * { ply, by: 'w'|'b', mine: bool, expected: [SAN of repertoire moves here] }.
 */
export function leftBook(tree, moves, user) {
  const c = new Chess();
  for (let i = 0; i < moves.length; i++) {
    const node = nodeAt(tree, moves.slice(0, i));
    const by = c.turn();
    c.move(moves[i]);
    if (!node || !node.children.length) return { ply: i, by, mine: by === user, expected: [], ended: true };
    if (!node.children.some((ch) => ch.san === moves[i])) {
      return { ply: i, by, mine: by === user, expected: node.children.map((ch) => ch.san), ended: false };
    }
  }
  return null;
}

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const ORDER = ['p', 'n', 'b', 'r', 'q'];

/**
 * Captured pieces and material balance for a position reached by `moves`.
 * Returns { w: [types white has captured], b: [...], diff } where diff > 0 means white is ahead.
 */
export function material(moves) {
  const c = new Chess();
  const taken = { w: [], b: [] };
  for (const san of moves) {
    const r = c.move(san);
    if (r.captured) taken[r.color].push(r.captured);
  }
  // The balance comes from the board, so a promoted pawn counts as its new piece.
  let score = 0;
  for (const row of c.board()) for (const sq of row) if (sq) score += (sq.color === 'w' ? 1 : -1) * VALUE[sq.type];
  const sort = (a) => [...a].sort((x, y) => ORDER.indexOf(x) - ORDER.indexOf(y));
  return { w: sort(taken.w), b: sort(taken.b), diff: score };
}
