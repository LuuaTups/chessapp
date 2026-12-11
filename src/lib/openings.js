import { Chess } from 'chess.js';
import table from '../data/openings.json';

export const epd = (fen) => fen.split(' ').slice(0, 4).join(' ');

/** Name of the deepest named position along a SAN line, or null. */
export function openingName(sans) {
  const chess = new Chess();
  let best = null;
  for (const s of sans) {
    try {
      chess.move(s);
    } catch {
      break;
    }
    const hit = table[epd(chess.fen())];
    if (hit) best = { eco: hit[0], name: hit[1] };
  }
  return best;
}
