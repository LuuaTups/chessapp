// Copies the single-threaded lite Stockfish build into public/engine so it is served and precached.
import { mkdirSync, copyFileSync } from 'node:fs';
const dir = new URL('../public/engine/', import.meta.url);
mkdirSync(dir, { recursive: true });
for (const f of ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm']) {
  copyFileSync(new URL(`../node_modules/stockfish/bin/${f}`, import.meta.url), new URL(f, dir));
}
console.log('engine copied');
