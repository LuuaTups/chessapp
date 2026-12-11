import { useEffect, useRef, useState } from 'preact/hooks';
import { Chessground } from 'chessground';

/** Map of legal destinations for chessground from a chess.js instance. */
export function legalDests(chess) {
  const dests = new Map();
  for (const m of chess.moves({ verbose: true })) {
    if (!dests.has(m.from)) dests.set(m.from, []);
    if (!dests.get(m.from).includes(m.to)) dests.get(m.from).push(m.to);
  }
  return dests;
}

export function colorName(c) {
  return c === 'w' ? 'white' : 'black';
}

const PROMO = [
  ['q', 'queen'],
  ['n', 'knight'],
  ['r', 'rook'],
  ['b', 'bishop'],
];

/**
 * props:
 *  fen, orientation ('w'|'b'), movable ('w'|'b'|null), dests (Map), lastMove ([from,to]),
 *  check (bool), shapes ([{orig,dest,brush}]), onMove(from, to, promotion),
 *  version (bump to force a redraw), premove (bool: allow queuing a move while the other side
 *  thinks; `movable` must then be the user's color), highlight ({square: cssClass}).
 */
export function Board({
  fen,
  orientation = 'w',
  movable = null,
  dests,
  lastMove,
  check,
  shapes = [],
  onMove,
  version = 0,
  premove = false,
  highlight = null,
}) {
  const el = useRef(null);
  const api = useRef(null);
  const moveCb = useRef(onMove);
  moveCb.current = onMove;
  const [promo, setPromo] = useState(null); // {from, to, color}

  useEffect(() => {
    api.current = Chessground(el.current, {
      coordinates: true,
      animation: { enabled: true, duration: 160 },
      highlight: { lastMove: true, check: true },
      premovable: { enabled: false, showDests: true, castle: true },
      draggable: { enabled: true, showGhost: true, distance: 3 },
      selectable: { enabled: true },
      drawable: { enabled: true, visible: true, eraseOnClick: true },
      blockTouchScroll: true,
      movable: {
        free: false,
        showDests: true,
        events: {
          after: (orig, dest) => {
            const piece = api.current.state.pieces.get(dest);
            const lastRank = dest[1] === '8' || dest[1] === '1';
            if (piece && piece.role === 'pawn' && lastRank) {
              setPromo({ from: orig, to: dest, color: piece.color });
              return;
            }
            moveCb.current?.(orig, dest);
          },
        },
      },
    });
    return () => api.current?.destroy();
  }, []);

  useEffect(() => {
    if (!api.current) return;
    const turn = fen.split(' ')[1];
    const myTurn = movable && movable === turn;
    api.current.set({
      fen,
      orientation: colorName(orientation),
      turnColor: colorName(turn),
      lastMove: lastMove || undefined,
      check: check ? colorName(turn) : false,
      highlight: { custom: highlight ? new Map(Object.entries(highlight)) : new Map() },
      movable: {
        color: movable ? colorName(movable) : undefined,
        dests: myTurn ? dests : new Map(),
      },
      premovable: { enabled: !!(premove && movable && !myTurn) },
    });
    if (!movable) api.current.cancelPremove();
    api.current.setAutoShapes(shapes);
    // A queued premove fires as soon as it is the user's turn again.
    if (premove && myTurn) setTimeout(() => api.current?.playPremove(), 30);
  }, [fen, orientation, movable, dests, lastMove && lastMove.join(), check, JSON.stringify(shapes), version, premove, JSON.stringify(highlight)]);

  function choose(letter) {
    const p = promo;
    setPromo(null);
    if (letter) moveCb.current?.(p.from, p.to, letter);
    else api.current.set({ fen }); // cancelled: put the pawn back
  }

  // Promotion picker sits on the promotion file, like on the big sites.
  let picker = null;
  if (promo) {
    const file = promo.to.charCodeAt(0) - 97;
    const col = orientation === 'w' ? file : 7 - file;
    const fromTop = (promo.color === 'white') === (orientation === 'w');
    picker = (
      <div class="promo-backdrop" onClick={() => choose(null)}>
        <div class={`cg-wrap promo ${fromTop ? 'top' : 'bottom'}`} style={{ left: `${col * 12.5}%` }} onClick={(e) => e.stopPropagation()}>
          {PROMO.map(([letter, role]) => (
            <button key={letter} class="promo-piece" aria-label={role} onClick={() => choose(letter)}>
              <piece class={`${promo.color} ${role}`} />
            </button>
          ))}
          <button class="promo-cancel" onClick={() => choose(null)}>✕</button>
        </div>
      </div>
    );
  }

  return (
    <div class="board-wrap">
      <div ref={el} class="board" />
      {picker}
    </div>
  );
}
