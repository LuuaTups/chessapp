// Thin wrapper around the single-threaded lite Stockfish build running in a Web Worker.

export const LEVELS = {
  1: { label: 'Algaja (~800)', skill: 0, movetime: 150, depth: 4 },
  2: { label: 'Klubimängija (~1100)', skill: 3, movetime: 250, depth: 6 },
  3: { label: 'Kogenud (~1400)', skill: 7, movetime: 400, depth: 9 },
  4: { label: 'Tugev (~1800)', skill: 12, movetime: 700, depth: 12 },
};

class Engine {
  constructor() {
    this.worker = null;
    this.ready = null;
    this.listeners = new Set();
    this.queue = Promise.resolve();
  }

  start() {
    if (this.ready) return this.ready;
    this.ready = new Promise((resolve, reject) => {
      try {
        this.worker = new Worker('/engine/stockfish-19-lite-single.js');
      } catch (e) {
        reject(e);
        return;
      }
      this.worker.onmessage = (e) => {
        const line = typeof e.data === 'string' ? e.data : String(e.data);
        for (const l of this.listeners) l(line);
      };
      this.worker.onerror = (e) => reject(e);
      const onReady = (line) => {
        if (line === 'readyok') {
          this.listeners.delete(onReady);
          resolve();
        }
      };
      this.listeners.add(onReady);
      this.send('uci');
      this.send('setoption name Hash value 16');
      this.send('isready');
    });
    return this.ready;
  }

  send(cmd) {
    this.worker.postMessage(cmd);
  }

  /** Best move in UCI form for a FEN. opts: { skill, movetime, depth, multipv } */
  bestMove(fen, { skill = 20, movetime = 500, depth } = {}) {
    const run = async () => {
      await this.start();
      return new Promise((resolve) => {
        const onLine = (line) => {
          if (line.startsWith('bestmove')) {
            this.listeners.delete(onLine);
            const mv = line.split(' ')[1];
            resolve(mv && mv !== '(none)' ? mv : null);
          }
        };
        this.listeners.add(onLine);
        this.send('ucinewgame');
        this.send(`setoption name Skill Level value ${skill}`);
        this.send(`position fen ${fen}`);
        this.send(depth ? `go depth ${depth} movetime ${movetime}` : `go movetime ${movetime}`);
      });
    };
    this.queue = this.queue.then(run, run);
    return this.queue;
  }

  /**
   * Full-strength evaluation of a position.
   * Returns { cp, mate, best } with cp/mate from WHITE's point of view (mate: moves to mate, + = white mates).
   */
  analyse(fen, { depth = 11, movetime = 300 } = {}) {
    const run = async () => {
      await this.start();
      const stm = fen.split(' ')[1];
      return new Promise((resolve) => {
        let last = { cp: 0, mate: null };
        const onLine = (line) => {
          if (line.startsWith('info') && line.includes(' score ')) {
            const parsed = parseScore(line);
            if (parsed) last = parsed;
          } else if (line.startsWith('bestmove')) {
            this.listeners.delete(onLine);
            const mv = line.split(' ')[1];
            const sign = stm === 'w' ? 1 : -1;
            resolve({
              cp: last.cp == null ? null : last.cp * sign,
              mate: last.mate == null ? null : last.mate * sign,
              best: mv && mv !== '(none)' ? mv : null,
            });
          }
        };
        this.listeners.add(onLine);
        this.send('setoption name Skill Level value 20');
        this.send(`position fen ${fen}`);
        this.send(`go depth ${depth} movetime ${movetime}`);
      });
    };
    this.queue = this.queue.then(run, run);
    return this.queue;
  }
}

/** Parse "info ... score cp 34 ..." or "score mate -3" (side to move's view). */
export function parseScore(line) {
  if (/\bscore\b.*\b(lowerbound|upperbound)\b/.test(line)) return null;
  const m = line.match(/\bscore (cp|mate) (-?\d+)/);
  if (!m) return null;
  const v = Number(m[2]);
  return m[1] === 'cp' ? { cp: v, mate: null } : { cp: null, mate: v };
}

export const engine = new Engine();

export function uciToMove(uci) {
  if (!uci) return null;
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] };
}
