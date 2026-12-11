import { useEffect, useRef } from 'preact/hooks';
import { KINDS } from '../lib/review.js';

/**
 * Horizontal move list like on the big chess sites.
 *  line: SAN moves, ply: how many are played/shown, cur: the highlighted ply (defaults to ply),
 *  hideFuture: show "…" for moves not yet played (drills), onJump(plyAfterMove), marks: {plyIndex: kind}.
 */
export function MoveList({ line, ply, cur = ply, hideFuture = true, onJump, marks = {} }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current?.querySelector('.cur');
    if (el && ref.current) {
      const box = ref.current;
      box.scrollLeft = Math.max(0, el.offsetLeft - box.clientWidth / 2 + el.clientWidth / 2);
    }
  }, [cur, line.length]);
  return (
    <div class="moves" ref={ref}>
      {!line.length && <span class="mv todo">Käike veel pole</span>}
      {line.map((san, i) => {
        const shown = i < ply || !hideFuture;
        const kind = marks[i];
        return (
          <span
            key={i}
            class={`mv ${shown ? 'played' : 'todo'} ${i === cur - 1 ? 'cur' : ''} ${kind || ''} ${onJump && shown ? 'tap' : ''}`}
            onClick={onJump && shown ? () => onJump(i + 1) : undefined}
          >
            {i % 2 === 0 ? <i>{i / 2 + 1}.</i> : null}
            {shown ? san : '…'}
            {kind ? <b class="sym">{KINDS[kind].sym}</b> : null}
          </span>
        );
      })}
    </div>
  );
}
