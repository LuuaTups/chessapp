import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Chess } from 'chess.js';
import { Board, legalDests } from '../components/Board.jsx';
import { MoveList } from '../components/MoveList.jsx';
import { nodeAt, weightedPick, DEFAULT_WEIGHT } from '../lib/tree.js';
import { engine, LEVELS, uciToMove } from '../lib/engine.js';
import { openingName } from '../lib/openings.js';
import { soundForMove, sounds } from '../lib/sound.js';
import { gameFens, judgeMoves, leftBook, material, summary, terminalEval, KINDS } from '../lib/review.js';
import { noteFor } from '../data/notes.js';

const ROLE = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen' };
const MAX_REVIEW = 100;

function gameOverText(chess, user) {
  if (chess.isCheckmate()) return chess.turn() === user ? 'Matt. Stockfish võitis.' : 'Matt! Sina võitsid.';
  if (chess.isStalemate()) return 'Patt, viik.';
  if (chess.isThreefoldRepetition()) return 'Kolmekordne kordus, viik.';
  if (chess.isInsufficientMaterial()) return 'Matiks pole materjali, viik.';
  if (chess.isDraw()) return 'Viik (50 käigu reegel).';
  return null;
}

function fmtEval(cp, user) {
  const v = (cp * (user === 'w' ? 1 : -1)) / 100;
  if (Math.abs(v) >= 9.99) return v > 0 ? 'võidab' : 'kaotab';
  return (v > 0 ? '+' : '') + v.toFixed(1);
}

export function PlayerBar({ name, sub, taken, takenColor, diff, active }) {
  return (
    <div class={`player ${active ? 'active' : ''}`}>
      <span class={`avatar ${takenColor === 'b' ? 'w' : 'b'}`} />
      <div class="pinfo">
        <div class="pname">
          {name} {sub && <span class="muted small">{sub}</span>}
        </div>
        <div class="taken">
          <span class="cg-wrap pcs">
            {taken.map((t, i) => (
              <piece key={i} class={`${takenColor === 'w' ? 'white' : 'black'} ${ROLE[t]} ${i && taken[i - 1] !== t ? 'gap' : ''}`} />
            ))}
          </span>
          {diff > 0 && <span class="adv">+{diff}</span>}
        </div>
      </div>
    </div>
  );
}

export function Play({ state, rep, start = [], go }) {
  const user = rep.color;
  const opp = user === 'w' ? 'b' : 'w';
  const level = LEVELS[state.settings.level] || LEVELS[2];
  const [moves, setMoves] = useState(start);
  const [view, setView] = useState(null); // null = live position, otherwise a ply to look at
  const [version, setVersion] = useState(0);
  const [note, setNote] = useState(start.length ? 'Liin läbi. Mängi edasi.' : 'Mäng algab sinu repertuaarist.');
  const [thinking, setThinking] = useState(false);
  const [hint, setHint] = useState(null);
  const [resigned, setResigned] = useState(false);
  const [engineError, setEngineError] = useState(null);
  const [review, setReview] = useState(null); // {status, done, total, judged, book}
  const [pick, setPick] = useState(null); // index into review.judged
  const gen = useRef(0);
  const reviewGen = useRef(0);

  const chess = useMemo(() => {
    const c = new Chess();
    for (const s of moves) c.move(s);
    return c;
  }, [moves]);
  const fens = useMemo(() => gameFens(moves), [moves]);
  const verbose = useMemo(() => chess.history({ verbose: true }), [chess]);
  const over = resigned ? 'Sa loobusid. Stockfish võitis.' : gameOverText(chess, user);
  const name = useMemo(() => openingName(moves.slice(0, view ?? moves.length)), [moves, view]);
  const mat = useMemo(() => material(moves.slice(0, view ?? moves.length)), [moves, view]);

  const shownPly = view ?? moves.length;
  const lastMove = shownPly ? [verbose[shownPly - 1].from, verbose[shownPly - 1].to] : null;
  const browsing = view != null && view !== moves.length;

  useEffect(() => {
    engine.start().catch((e) => setEngineError(String(e?.message || e)));
  }, []);

  // Bot move.
  useEffect(() => {
    if (over || chess.turn() === user) return;
    const my = ++gen.current;
    setThinking(true);
    const node = nodeAt(rep.tree, moves);
    const book = node ? node.children.filter((c) => c.by !== user) : [];
    const delay = 350 + Math.random() * 300;
    const t = setTimeout(async () => {
      let san = null;
      let label = '';
      if (book.length) {
        const pick = weightedPick(book);
        const total = book.reduce((s, c) => s + (c.w ?? DEFAULT_WEIGHT), 0);
        san = pick.san;
        label = `Vastane valis repertuaarist ${san} (umbes ${Math.round(((pick.w ?? DEFAULT_WEIGHT) / total) * 100)}% juhtudest).`;
      } else {
        try {
          const uci = await engine.bestMove(chess.fen(), level);
          if (my !== gen.current) return;
          const c = new Chess(chess.fen());
          san = c.move(uciToMove(uci)).san;
        } catch (e) {
          setEngineError(String(e?.message || e));
          setThinking(false);
          return;
        }
      }
      if (my !== gen.current) return;
      const c = new Chess(chess.fen());
      soundForMove(c.move(san));
      setThinking(false);
      setView(null);
      if (label) setNote(label);
      setMoves([...moves, san]);
    }, delay);
    return () => clearTimeout(t);
  }, [moves, over]);

  useEffect(() => {
    if (over && !resigned) sounds.end();
  }, [!!over]);

  // Arrow keys step through the game on a computer.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'ArrowRight') step(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  function step(d) {
    const cur = view ?? moves.length;
    const next = Math.max(0, Math.min(moves.length, cur + d));
    if (next === cur) return;
    if (d > 0) soundForMove(verbose[next - 1]);
    setView(next === moves.length ? null : next);
    setPick(null);
  }

  function onMove(from, to, promotion) {
    if (over || browsing || chess.turn() !== user) {
      setVersion((v) => v + 1);
      return;
    }
    const c = new Chess(chess.fen());
    let res;
    try {
      res = c.move({ from, to, promotion: promotion || 'q' });
    } catch {
      setVersion((v) => v + 1);
      return;
    }
    soundForMove(res);
    setHint(null);
    const node = nodeAt(rep.tree, moves);
    const own = node ? node.children.find((ch) => ch.by === user) : null;
    if (own && own.san !== res.san) {
      sounds.bad();
      setNote(`Repertuaaris on siin ${own.san}. Mäng jätkub sinu käiguga.`);
    } else if (own) setNote(noteFor(rep, [...moves, res.san]) || 'Repertuaari käik.');
    else setNote('');
    setMoves([...moves, res.san]);
  }

  async function askHint() {
    setHint({ loading: true });
    try {
      const uci = await engine.bestMove(chess.fen(), { skill: 20, movetime: 900 });
      const m = uciToMove(uci);
      setHint({ orig: m.from, dest: m.to, brush: 'paleGreen' });
    } catch {
      setHint(null);
    }
  }

  function reset(to = start, msg = 'Uus mäng.') {
    gen.current++;
    reviewGen.current++;
    setThinking(false);
    setHint(null);
    setResigned(false);
    setReview(null);
    setPick(null);
    setView(null);
    setMoves(to);
    setNote(msg);
  }

  function undo() {
    // Take back to the last position where it was your move.
    reset(moves.slice(0, Math.max(0, moves.length - (chess.turn() === user ? 2 : 1))), 'Käik võetud tagasi.');
  }

  async function runReview() {
    const my = ++reviewGen.current;
    const book = leftBook(rep.tree, moves, user);
    const fromPly = book ? book.ply : moves.length;
    const lastPly = Math.min(moves.length, fromPly + MAX_REVIEW);
    const evals = [];
    const total = lastPly - fromPly + 1;
    setReview({ status: 'running', done: 0, total, book });
    setView(null);
    for (let i = fromPly; i <= lastPly; i++) {
      if (my !== reviewGen.current) return;
      evals[i] = terminalEval(fens[i]) || (await engine.analyse(fens[i]).catch(() => null));
      setReview((r) => (r && r.status === 'running' ? { ...r, done: i - fromPly + 1 } : r));
    }
    if (my !== reviewGen.current) return;
    const judged = judgeMoves(moves.slice(0, lastPly), evals, user, fromPly);
    setReview({ status: 'done', total, book, judged, evals });
    const first = judged.findIndex((j) => j.kind);
    if (first >= 0) choose(first, judged);
  }

  function choose(i, judged = review?.judged) {
    setPick(i);
    if (judged && judged[i]) setView(judged[i].ply);
  }

  const marks = {};
  if (review?.judged) for (const j of review.judged) if (j.kind) marks[j.ply] = j.kind;
  const sel = review?.judged && pick != null ? review.judged[pick] : null;

  let shapes = [];
  if (sel && view === sel.ply) {
    const played = verbose[sel.ply];
    shapes.push({ orig: played.from, dest: played.to, brush: sel.kind ? 'red' : 'blue' });
    if (sel.bestUci) shapes.push({ orig: sel.bestUci.slice(0, 2), dest: sel.bestUci.slice(2, 4), brush: 'green' });
  } else if (hint && hint.orig && !browsing) shapes = [hint];

  const userBar = <PlayerBar name="Sina" taken={mat[user]} takenColor={opp} diff={user === 'w' ? mat.diff : -mat.diff} active={!over && chess.turn() === user} />;
  const botBar = (
    <PlayerBar name="Stockfish" sub={level.label} taken={mat[opp]} takenColor={user} diff={opp === 'w' ? mat.diff : -mat.diff} active={!over && chess.turn() === opp} />
  );
  const flagged = review?.judged ? review.judged.map((j, i) => [j, i]).filter(([j]) => j.kind) : [];
  const counts = review?.judged ? summary(review.judged) : null;

  return (
    <div class="screen play">
      <div class="topbar">
        <button class="link" onClick={() => go({ name: 'home' })}>‹ Tagasi</button>
        <span class="muted">Mäng · {level.label}</span>
      </div>
      <div class="opening">{name ? <><b>{name.eco}</b> {name.name}</> : rep.name}</div>
      {botBar}
      <Board
        fen={fens[shownPly]}
        orientation={user}
        movable={!over && !browsing ? user : null}
        premove
        dests={legalDests(chess)}
        lastMove={lastMove}
        check={new Chess(fens[shownPly]).inCheck()}
        shapes={shapes}
        onMove={onMove}
        version={version}
      />
      {userBar}
      <MoveList line={moves} ply={moves.length} cur={shownPly} hideFuture={false} onJump={(p) => { setPick(null); setView(p === moves.length ? null : p); }} marks={marks} />
      <div class="nav">
        <button class="btn" aria-label="Algusesse" onClick={() => { setPick(null); setView(0); }} disabled={!shownPly}>⏮</button>
        <button class="btn" aria-label="Eelmine käik" onClick={() => step(-1)} disabled={!shownPly}>◀</button>
        <button class="btn" aria-label="Järgmine käik" onClick={() => step(1)} disabled={!browsing}>▶</button>
        <button class="btn" aria-label="Praegune seis" onClick={() => { setPick(null); setView(null); }} disabled={!browsing}>⏭</button>
      </div>
      <div class="panel">
        {engineError && <p class="bad">Stockfish ei käivitunud: {engineError}</p>}
        {review ? (
          <ReviewPanel review={review} counts={counts} flagged={flagged} sel={sel} pick={pick} choose={choose} moves={moves} user={user} />
        ) : (
          <p class={over ? 'big' : 'muted'}>
            {over || (browsing ? 'Vaatad varasemat seisu. ⏭ viib tagasi mängu.' : thinking ? 'Stockfish mõtleb… Võid eelkäigu ette teha.' : note || 'Sinu käik.')}
          </p>
        )}
        {over ? (
          <div class="row">
            {!review && (
              <button class="btn primary" onClick={runReview} disabled={!!engineError}>
                Analüüsi mängu
              </button>
            )}
            <button class="btn" onClick={() => reset()}>Uus mäng</button>
            {!resigned && <button class="btn" onClick={undo} disabled={!moves.length}>↶ Võta tagasi</button>}
          </div>
        ) : (
          <div class="row">
            <button class="btn" onClick={undo} disabled={!moves.length}>↶ Tagasi</button>
            <button class="btn" onClick={askHint} disabled={thinking || chess.turn() !== user || browsing}>
              {hint?.loading ? '…' : 'Vihje'}
            </button>
            <button
              class="btn"
              onClick={() => {
                if (!confirm('Kas loobud sellest mängust?')) return;
                gen.current++;
                setThinking(false);
                setResigned(true);
                sounds.end();
              }}
            >
              Loobu
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function ReviewPanel({ review, counts, flagged, sel, pick, choose, moves, user }) {
  if (review.status === 'running') {
    return (
      <>
        <p class="muted">Stockfish analüüsib mängu… {review.done}/{review.total}</p>
        <div class="bar"><div style={{ width: `${(review.done / review.total) * 100}%` }} /></div>
      </>
    );
  }
  const b = review.book;
  const moveNo = (ply) => `${Math.floor(ply / 2) + 1}${ply % 2 ? '...' : '.'}`;
  let bookText = 'Kogu mäng oli sinu repertuaaris.';
  if (b && b.ended) bookText = `Repertuaar sai otsa pärast ${b.ply} poolkäiku. Edasi mängisid omal käel.`;
  else if (b && b.mine) bookText = `Sa lahkusid repertuaarist käigul ${moveNo(b.ply)} ${moves[b.ply]}. Repertuaaris oli ${b.expected.join(' või ')}.`;
  else if (b) bookText = `Vastane lahkus repertuaarist käigul ${moveNo(b.ply)} ${moves[b.ply]}.`;
  return (
    <>
      <p class="small muted">{bookText}</p>
      <div class="stats">
        <span class="k-blunder">{counts.blunder} suurt viga</span>
        <span class="k-mistake">{counts.mistake} viga</span>
        <span class="k-inaccuracy">{counts.inaccuracy} ebatäpsust</span>
      </div>
      {sel ? (
        <p class={sel.kind ? `k-${sel.kind}` : 'ok'}>
          {moveNo(sel.ply)} {sel.san}
          {sel.kind ? `${KINDS[sel.kind].sym} ${KINDS[sel.kind].label}` : ' hea käik'}
          {sel.kind ? ` (kaotasid ${(sel.loss / 100).toFixed(1)} etturit).` : '.'}
          {sel.best ? ` Parem oli ${sel.best} (roheline nool).` : ''}
          {review.evals[sel.ply + 1] && <span class="muted"> Hinnang pärast käiku: {fmtEval(toCpSafe(review.evals[sel.ply + 1]), user)}</span>}
        </p>
      ) : (
        <p class="muted">{flagged.length ? 'Puuduta viga, et seda laual näha.' : 'Pärast repertuaari ei teinud sa ühtegi märgatavat viga. Tubli!'}</p>
      )}
      {flagged.length > 0 && (
        <div class="flags">
          {flagged.map(([j, i]) => (
            <button key={i} class={`chip k-${j.kind} ${pick === i ? 'on' : ''}`} onClick={() => choose(i)}>
              {moveNo(j.ply)} {j.san}
              {KINDS[j.kind].sym}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function toCpSafe(e) {
  if (!e) return 0;
  if (e.mate != null) return e.mate > 0 ? 1000 : -1000;
  return e.cp ?? 0;
}
