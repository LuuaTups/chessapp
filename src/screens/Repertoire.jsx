import { useMemo, useState } from 'preact/hooks';
import { Chess } from 'chess.js';
import { Board, legalDests } from '../components/Board.jsx';
import { MoveList } from '../components/MoveList.jsx';
import { allLines, mergeLine, removeLine, buildTree } from '../lib/tree.js';
import { pruneCards, repStats } from '../lib/session.js';
import { openingName } from '../lib/openings.js';
import { soundForMove } from '../lib/sound.js';
import { STARTERS } from '../data/repertoires.js';
import { noteFor } from '../data/notes.js';

export function Repertoire({ state, update, rep, go }) {
  const [view, setView] = useState(null); // {line, ply} | {edit: true, moves}
  const lines = useMemo(() => allLines(rep.tree), [rep.tree]);
  const stats = repStats(rep, state.cards, Date.now());

  function setTree(tree) {
    update((s) => {
      const repertoires = s.repertoires.map((r) => (r.id === rep.id ? { ...r, tree } : r));
      return { ...s, repertoires, cards: pruneCards(repertoires, s.cards) };
    });
  }

  if (view?.edit) return <Editor rep={rep} initial={view.moves} onCancel={() => setView(null)} onSave={(sans) => {
    const { tree, replaced } = mergeLine(rep, sans);
    if (replaced.length) {
      const r = replaced[0];
      const where = r.path.length ? `pärast ${r.path.join(' ')}` : 'esimesel käigul';
      if (!confirm(`${where} on repertuaaris praegu ${r.old.join(', ')}. Asendan selle käiguga ${r.new}? Vana haru ja selle edenemine kustuvad.`)) return;
    }
    setTree(tree);
    setView(null);
  }} />;

  if (view) {
    const { line, ply } = view;
    const chess = new Chess();
    for (const s of line.slice(0, ply)) chess.move(s);
    const h = chess.history({ verbose: true });
    const last = h[h.length - 1];
    const name = openingName(line);
    return (
      <div class="screen">
        <div class="topbar">
          <button class="link" onClick={() => setView(null)}>‹ Liinid</button>
          <span class="muted">{rep.name}</span>
        </div>
        <div class="opening">{name ? <><b>{name.eco}</b> {name.name}</> : 'Liin'}</div>
        <Board fen={chess.fen()} orientation={rep.color} lastMove={last ? [last.from, last.to] : null} check={chess.inCheck()} />
        <MoveList line={line} ply={line.length} cur={ply} hideFuture={false} onJump={(p) => setView({ line, ply: p })} />
        <div class="panel">
          {ply > 0 && <p class="why">{noteFor(rep, line.slice(0, ply)) || <span class="muted">Sellel käigul pole selgitust.</span>}</p>}
          <div class="row">
            <button class="btn" disabled={ply === 0} onClick={() => setView({ line, ply: ply - 1 })}>◀</button>
            <button class="btn" disabled={ply >= line.length} onClick={() => setView({ line, ply: ply + 1 })}>▶</button>
          </div>
          <div class="row">
            <button class="btn" onClick={() => setView({ edit: true, moves: line.slice(0, ply) })}>Lisa haru siit</button>
            {ply > 0 && (
              <button
                class="btn"
                onClick={() => {
                  const key = line.slice(0, ply).join(' ');
                  const t = prompt(`Miks mängitakse ${line[ply - 1]}? (tühi = eemalda sinu selgitus)`, noteFor(rep, line.slice(0, ply)) || '');
                  if (t == null) return;
                  update((s) => ({
                    ...s,
                    repertoires: s.repertoires.map((r) => {
                      if (r.id !== rep.id) return r;
                      const notes = { ...(r.notes || {}) };
                      if (t.trim()) notes[key] = t.trim().slice(0, 400);
                      else delete notes[key];
                      return { ...r, notes };
                    }),
                  }));
                }}
              >
                Selgitus
              </button>
            )}
            <button class="btn" onClick={() => go({ name: 'play', repId: rep.id, start: line.slice(0, ply) })}>Mängi siit</button>
            <button
              class="btn danger"
              onClick={() => {
                if (confirm('Kustutan selle liini repertuaarist?')) {
                  setTree(removeLine(rep, line));
                  setView(null);
                }
              }}
            >
              Kustuta liin
            </button>
          </div>
        </div>
      </div>
    );
  }

  const starter = STARTERS.find((s) => s.id === rep.id);
  return (
    <div class="screen">
      <div class="topbar">
        <button class="link" onClick={() => go({ name: 'home' })}>‹ Avaleht</button>
        <span class="muted">{rep.color === 'w' ? 'Valged' : 'Mustad'}</span>
      </div>
      <h2>{rep.name}</h2>
      {rep.about && <p class="muted">{rep.about}</p>}
      <p class="muted">
        {stats.lines} liini · {stats.learned}/{stats.total} käiku õpitud
      </p>
      <div class="row">
        <button class="btn primary" onClick={() => setView({ edit: true, moves: [] })}>+ Lisa liin</button>
        <button
          class="btn"
          onClick={() => {
            const n = prompt('Repertuaari uus nimi', rep.name);
            if (n && n.trim()) update((s) => ({ ...s, repertoires: s.repertoires.map((r) => (r.id === rep.id ? { ...r, name: n.trim() } : r)) }));
          }}
        >
          Nimeta ümber
        </button>
      </div>
      <ul class="lines">
        {lines.map((l) => {
          const n = openingName(l);
          return (
            <li key={l.join(' ')} onClick={() => setView({ line: l, ply: l.length })}>
              <div class="lname">{n ? n.name : 'Nimeta liin'}</div>
              <div class="lmoves">{fmt(l)}</div>
            </li>
          );
        })}
      </ul>
      <div class="row">
        {starter && (
          <button
            class="btn"
            onClick={() => {
              if (confirm('Taastan algse repertuaari? Sinu muudatused selles repertuaaris kaovad, õpitud käikude edenemine jääb alles.')) setTree(buildTree(starter.lines));
            }}
          >
            Taasta algne
          </button>
        )}
        <button
          class="btn danger"
          onClick={() => {
            if (confirm(`Kustutan repertuaari "${rep.name}" koos edenemisega?`)) {
              update((s) => {
                const repertoires = s.repertoires.filter((r) => r.id !== rep.id);
                return { ...s, repertoires, cards: pruneCards(repertoires, s.cards) };
              });
              go({ name: 'home' });
            }
          }}
        >
          Kustuta repertuaar
        </button>
      </div>
    </div>
  );
}

export function fmt(line) {
  return line.map((s, i) => (i % 2 === 0 ? `${i / 2 + 1}.${s}` : s)).join(' ');
}

function Editor({ rep, initial, onSave, onCancel }) {
  const [moves, setMoves] = useState(initial);
  const [version, setVersion] = useState(0);
  const chess = useMemo(() => {
    const c = new Chess();
    for (const s of moves) c.move(s);
    return c;
  }, [moves]);
  const h = chess.history({ verbose: true });
  const last = h[h.length - 1];
  const name = openingName(moves);

  return (
    <div class="screen">
      <div class="topbar">
        <button class="link" onClick={onCancel}>‹ Loobu</button>
        <span class="muted">Uus liin</span>
      </div>
      <div class="opening">{name ? <><b>{name.eco}</b> {name.name}</> : 'Mängi käigud mõlema poole eest'}</div>
      <Board
        fen={chess.fen()}
        orientation={rep.color}
        movable={chess.isGameOver() ? null : chess.turn()}
        dests={legalDests(chess)}
        lastMove={last ? [last.from, last.to] : null}
        check={chess.inCheck()}
        version={version}
        onMove={(from, to, promotion) => {
          const c = new Chess(chess.fen());
          try {
            const r = c.move({ from, to, promotion: promotion || 'q' });
            soundForMove(r);
            setMoves([...moves, r.san]);
          } catch {
            setVersion((v) => v + 1);
          }
        }}
      />
      <MoveList line={moves} ply={moves.length} />
      <div class="panel">
        <p class="muted">Mängi nii enda kui vastase käigud. Liin peaks lõppema sinu käiguga.</p>
        <div class="row">
          <button class="btn" disabled={!moves.length} onClick={() => setMoves(moves.slice(0, -1))}>↶ Võta tagasi</button>
          <button class="btn primary" disabled={moves.length < 2} onClick={() => onSave(moves)}>Salvesta liin</button>
        </div>
      </div>
    </div>
  );
}
