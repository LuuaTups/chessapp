// Sanity check: evaluate the end position of every starter line with Stockfish and
// flag lines where the repertoire side is clearly worse.
import { createRequire } from 'node:module';
import { STARTERS } from '../src/data/repertoires.js';
import { buildTree, allLines, playLine } from '../src/lib/tree.js';
const require = createRequire(import.meta.url);

const sf = require('stockfish')('lite-single', onLine);
let waiter = null;
let lastCp = null;
function onLine(line) {
  const m = line.match(/score (cp|mate) (-?\d+)/);
  if (m) lastCp = m[1] === 'mate' ? (Number(m[2]) > 0 ? 10000 : -10000) : Number(m[2]);
  if (line.startsWith('bestmove') && waiter) { const w = waiter; waiter = null; w(lastCp); }
  if (line === 'readyok' && waiter) { const w = waiter; waiter = null; w(); }
}
const keepAlive = setInterval(() => {}, 1000);
const send = (c) => sf.processCommand(c);
const wait = () => new Promise((r) => (waiter = r));
send('uci'); send('isready'); await wait();
let bad = 0;
for (const s of STARTERS) {
  for (const line of allLines(buildTree(s.lines))) {
    const chess = playLine(line);
    lastCp = null;
    send(`position fen ${chess.fen()}`); send(`go depth ${process.env.DEPTH || 14}`);
    const cp = await wait();
    const forSide = chess.turn() === s.color ? cp : -cp; // score is from side to move
    const flag = forSide < -100 ? '  <-- check' : '';
    if (flag) bad++;
    console.log(`${s.id}\t${(forSide / 100).toFixed(2)}\t${line.join(' ')}${flag}`);
  }
}
console.log(bad ? `${bad} line(s) to check` : 'all lines OK');
sf.terminate?.();
clearInterval(keepAlive);
process.exit(0);
