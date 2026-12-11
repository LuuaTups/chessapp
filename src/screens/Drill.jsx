import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Chess } from 'chess.js';
import { Board, legalDests } from '../components/Board.jsx';
import { MoveList } from '../components/MoveList.jsx';
import { lineCardKeys, cardKey } from '../lib/tree.js';
import { grade, newCard, isDue, dayKey, practiceCorrect, touchActivity } from '../lib/srs.js';
import { dueLines, newLines, weakLines } from '../lib/session.js';
import { noteFor } from '../data/notes.js';
import { openingName } from '../lib/openings.js';
import { sounds, soundForMove } from '../lib/sound.js';

const OPP_DELAY = 450;

/** Build the list of lines for a session. */
export function buildQueue(state, mode, repId, now) {
  const reps = state.repertoires.filter((r) => !repId || r.id === repId);
  if (mode === 'mistakes') {
    const items = [];
    for (const rep of reps) for (const w of weakLines(rep, state.cards)) items.push({ repId: rep.id, line: w.line, latest: w.latest });
    return items.sort((a, b) => b.latest - a.latest).slice(0, 15);
  }
  if (mode === 'review') {
    const items = [];
    for (const rep of reps) for (const d of dueLines(rep, state.cards, now)) items.push({ repId: rep.id, line: d.line, earliest: d.earliest });
    return items.sort((a, b) => a.earliest - b.earliest).slice(0, 30);
  }
  const today = dayKey(now);
  const used = state.daily.day === today ? state.daily.newCount : 0;
  let left = Math.max(0, state.settings.newPerDay - used);
  const items = [];
  for (const rep of reps) {
    const seen = new Set();
    for (const n of newLines(rep, state.cards)) {
      if (left <= 0) break;
      const fresh = lineCardKeys(rep.id, rep.color, n.line).filter((k) => !state.cards[k] && !seen.has(k));
      if (!fresh.length) continue;
      fresh.forEach((k) => seen.add(k));
      items.push({ repId: rep.id, line: n.line });
      left -= fresh.length;
    }
  }
  return items;
}

export function Drill({ state, update, mode, repId, go }) {
  const [queue] = useState(() => buildQueue(state, mode, repId, Date.now()));
  const [idx, setIdx] = useState(0);
  const item = queue[idx];
  const rep = item && state.repertoires.find((r) => r.id === item.repId);

  const [ply, setPly] = useState(0);
  const [phase, setPhase] = useState(mode === 'learn' ? 'show' : 'quiz');
  const [version, setVersion] = useState(0);
  const [hint, setHint] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [stats, setStats] = useState({ right: 0, wrong: 0, lines: 0 });
  const missed = useRef(new Set());
  const busy = useRef(false);

  const chess = useMemo(() => {
    const c = new Chess();
    if (item) for (const s of item.line.slice(0, ply)) c.move(s);
    return c;
  }, [item, ply]);

  const name = useMemo(() => (item ? openingName(item.line.slice(0, Math.max(ply, 1))) : null), [item, ply]);
  const lastMove = useMemo(() => {
    const h = chess.history({ verbose: true });
    const m = h[h.length - 1];
    return m ? [m.from, m.to] : null;
  }, [chess]);

  const isUserTurn = item && ply < item.line.length && chess.turn() === rep.color;
  const lineDone = item && ply >= item.line.length;

  // Opponent moves play themselves (in quiz phase).
  useEffect(() => {
    if (!item || phase !== 'quiz' || lineDone || isUserTurn) return;
    busy.current = true;
    const t = setTimeout(() => {
      const c = new Chess(chess.fen());
      soundForMove(c.move(item.line[ply]));
      busy.current = false;
      setPly(ply + 1);
    }, ply === 0 ? 250 : OPP_DELAY);
    return () => clearTimeout(t);
  }, [item, ply, phase]);

  useEffect(() => {
    if (lineDone && phase === 'quiz') {
      sounds.done();
      setStats((s) => ({ ...s, lines: s.lines + 1 }));
      setPhase('done');
    }
  }, [lineDone, phase]);

  function gradeCard(key, correct) {
    update((s) => {
      const now = Date.now();
      const existing = s.cards[key];
      const cards = { ...s.cards };
      let daily = s.daily;
      const activity = touchActivity(s.activity, now);
      if (!existing) {
        const today = dayKey(now);
        daily = { day: today, newCount: (daily.day === today ? daily.newCount : 0) + 1 };
        cards[key] = grade(newCard(now), correct, now);
      } else if (!correct || isDue(existing, now) || mode === 'learn') {
        cards[key] = grade(existing, correct, now);
      } else {
        // Correct but not due yet (mistakes drill): counts toward fixing the mistake.
        cards[key] = practiceCorrect(existing, now);
      }
      return { ...s, cards, daily, activity };
    });
  }

  function onMove(from, to, promotion) {
    if (!isUserTurn || busy.current) {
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
    const expected = item.line[ply];
    const key = cardKey(rep.id, item.line.slice(0, ply + 1));
    const why = noteFor(rep, item.line.slice(0, ply + 1));
    if (res.san === expected) {
      soundForMove(res);
      if (!missed.current.has(key)) {
        gradeCard(key, true);
        setStats((s) => ({ ...s, right: s.right + 1 }));
        setFeedback({ ok: true, text: 'Õige!', why });
      } else {
        setFeedback({ ok: true, text: 'Nüüd õigesti.', why });
      }
      setHint(null);
      setPly(ply + 1);
    } else {
      sounds.bad();
      if (!missed.current.has(key)) {
        missed.current.add(key);
        gradeCard(key, false);
        setStats((s) => ({ ...s, wrong: s.wrong + 1 }));
      }
      const exp = new Chess(chess.fen()).move(expected);
      setHint({ orig: exp.from, dest: exp.to, brush: 'green' });
      setFeedback({ ok: false, text: `Repertuaaris on siin ${expected}. Mängi see käik.`, why });
      setVersion((v) => v + 1);
    }
  }

  function showHint() {
    const exp = new Chess(chess.fen()).move(item.line[ply]);
    const key = cardKey(rep.id, item.line.slice(0, ply + 1));
    if (!missed.current.has(key)) {
      missed.current.add(key);
      gradeCard(key, false);
      setStats((s) => ({ ...s, wrong: s.wrong + 1 }));
    }
    setHint({ orig: exp.from, dest: exp.to, brush: 'green' });
    setFeedback({ ok: false, text: `Siin mängid ${item.line[ply]}.`, why: noteFor(rep, item.line.slice(0, ply + 1)) });
  }

  function nextLine() {
    missed.current = new Set();
    setHint(null);
    setFeedback(null);
    setPly(0);
    setPhase(mode === 'learn' ? 'show' : 'quiz');
    setIdx(idx + 1);
  }

  if (!queue.length) {
    return (
      <div class="screen center">
        <h2>{mode === 'review' ? 'Midagi pole praegu korrata' : mode === 'mistakes' ? 'Vigu pole parandada' : 'Tänased uued käigud on õpitud'}</h2>
        <p class="muted">
          {mode === 'review'
            ? 'Kõik õpitud käigud on veel meeles. Õpi uusi või mängi Stockfishi vastu.'
            : mode === 'mistakes'
              ? 'Kõik käigud, kus oled eksinud, on nüüd kolm korda järjest õigesti mängitud.'
              : 'Päevane uute käikude piir on täis või repertuaaris pole uusi käike. Piiri saad muuta seadetes.'}
        </p>
        <button class="btn" onClick={() => go({ name: 'home' })}>Avalehele</button>
      </div>
    );
  }

  if (idx >= queue.length) {
    return (
      <div class="screen center">
        <h2>Sessioon tehtud</h2>
        <p class="big">{stats.lines} liini · {stats.right} õiget · {stats.wrong} viga</p>
        <button class="btn primary" onClick={() => go({ name: 'home' })}>Avalehele</button>
      </div>
    );
  }

  // Preview of a new line (learn mode): step through with arrows.
  const previewShapes = [];
  const previewNote = phase === 'show' && ply < item.line.length ? noteFor(rep, item.line.slice(0, ply + 1)) : null;
  if (phase === 'show' && ply < item.line.length) {
    const m = new Chess(chess.fen()).move(item.line[ply]);
    previewShapes.push({ orig: m.from, dest: m.to, brush: chess.turn() === rep.color ? 'green' : 'blue' });
  }

  return (
    <div class="screen drill">
      <div class="topbar">
        <button class="link" onClick={() => go({ name: 'home' })}>‹ Tagasi</button>
        <span class="muted">
          {mode === 'review' ? 'Kordamine' : mode === 'mistakes' ? 'Vigade parandus' : 'Õpi uut'} · {idx + 1}/{queue.length}
        </span>
      </div>
      <div class="opening">
        {name ? (
          <>
            <b>{name.eco}</b> {name.name}
          </>
        ) : (
          rep.name
        )}
      </div>
      <Board
        fen={chess.fen()}
        orientation={rep.color}
        movable={phase === 'quiz' && isUserTurn ? rep.color : null}
        dests={legalDests(chess)}
        lastMove={lastMove}
        check={chess.inCheck()}
        shapes={phase === 'show' ? previewShapes : hint ? [hint] : []}
        onMove={onMove}
        version={version}
      />
      <MoveList line={item.line} ply={ply} />
      <div class="panel">
        {phase === 'show' && (
          <>
            <p class="muted">
              Uus liin. Roheline nool on sinu käik, sinine vastase oma. Vaata läbi, siis mängid ise.
            </p>
            {previewNote && <p class="why">{previewNote}</p>}
            <div class="row">
              <button class="btn" disabled={ply === 0} onClick={() => setPly(ply - 1)}>◀</button>
              {ply < item.line.length ? (
                <button
                  class="btn"
                  onClick={() => {
                    soundForMove(new Chess(chess.fen()).move(item.line[ply]));
                    setPly(ply + 1);
                  }}
                >
                  ▶ Järgmine käik
                </button>
              ) : null}
              <button
                class="btn primary"
                onClick={() => {
                  setPly(0);
                  setPhase('quiz');
                }}
              >
                Nüüd ise
              </button>
            </div>
          </>
        )}
        {phase === 'quiz' && (
          <>
            <p class={feedback ? (feedback.ok ? 'ok' : 'bad') : 'muted'}>
              {feedback ? feedback.text : isUserTurn ? 'Sinu käik.' : 'Vastane mõtleb…'}
            </p>
            {feedback?.why && <p class="why">{feedback.why}</p>}
            {isUserTurn && !hint && (
              <button class="btn small" onClick={showHint}>
                Näita käiku
              </button>
            )}
          </>
        )}
        {phase === 'done' && (
          <>
            <p class="ok">Liin läbi! {missed.current.size ? `Vigu: ${missed.current.size}.` : 'Vigadeta.'}</p>
            <div class="row">
              <button class="btn primary" onClick={nextLine}>
                {idx + 1 < queue.length ? 'Järgmine liin' : 'Lõpeta'}
              </button>
              <button class="btn" onClick={() => go({ name: 'play', repId: rep.id, start: item.line })}>
                Mängi edasi
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}


