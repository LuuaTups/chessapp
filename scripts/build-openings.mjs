// Builds src/data/openings.json from the Lichess chess-openings TSV files (CC0).
// Key: EPD (first four FEN fields), value: [eco, name].
// If data/*.tsv is missing, it downloads them from a pinned commit of lichess-org/chess-openings.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { Chess } from 'chess.js';

const COMMIT = '48a8c0e733facfdc9a3723fe882e51ec28014074';
const dataDir = new URL('../data/', import.meta.url);
mkdirSync(dataDir, { recursive: true });

const out = {};
for (const letter of ['a', 'b', 'c', 'd', 'e']) {
  const file = new URL(`${letter}.tsv`, dataDir);
  if (!existsSync(file)) {
    const url = `https://raw.githubusercontent.com/lichess-org/chess-openings/${COMMIT}/${letter}.tsv`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`download failed ${url}: ${res.status}`);
    writeFileSync(file, await res.text());
  }
  const rows = readFileSync(file, 'utf8').trim().split('\n').slice(1);
  for (const row of rows) {
    const [eco, name, pgn] = row.split('\t');
    const chess = new Chess();
    chess.loadPgn(pgn);
    const epd = chess.fen().split(' ').slice(0, 4).join(' ');
    out[epd] = [eco, name];
  }
}
writeFileSync(new URL('../src/data/openings.json', import.meta.url), JSON.stringify(out));
console.log(`openings: ${Object.keys(out).length} positions`);
