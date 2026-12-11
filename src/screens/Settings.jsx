import { useEffect, useRef, useState } from 'preact/hooks';
import { LEVELS } from '../lib/engine.js';
import { exportBackup, readBackup } from '../lib/backup.js';
import { requestPersist, defaultState } from '../lib/store.js';

const fmtDate = (t) => (t ? new Date(t).toLocaleString('et-EE', { dateStyle: 'medium', timeStyle: 'short' }) : 'mitte kunagi');

export function Settings({ state, update, replace, go }) {
  const [persist, setPersist] = useState('…');
  const [msg, setMsg] = useState('');
  const file = useRef(null);
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone;

  useEffect(() => {
    requestPersist().then(setPersist);
  }, []);

  const set = (k, v) => update((s) => ({ ...s, settings: { ...s.settings, [k]: v } }));

  return (
    <div class="screen">
      <div class="topbar">
        <button class="link" onClick={() => go({ name: 'home' })}>‹ Avaleht</button>
        <span class="muted">Seaded</span>
      </div>

      <h3>Stockfishi tugevus</h3>
      <div class="col">
        {Object.entries(LEVELS).map(([k, l]) => (
          <label class="opt" key={k}>
            <input type="radio" name="lvl" checked={String(state.settings.level) === k} onChange={() => set('level', Number(k))} /> {l.label}
          </label>
        ))}
      </div>

      <h3>Treening</h3>
      <label class="opt">
        Uusi käike päevas{' '}
        <select value={state.settings.newPerDay} onChange={(e) => set('newPerDay', Number(e.currentTarget.value))}>
          {[5, 8, 12, 20, 30, 50].map((n) => (
            <option value={n} key={n}>{n}</option>
          ))}
        </select>
      </label>
      <label class="opt">
        <input type="checkbox" checked={state.settings.sound} onChange={(e) => set('sound', e.currentTarget.checked)} /> Helid
      </label>

      <h3>Varukoopia</h3>
      <p class="muted">
        Edenemine on ainult selles telefonis. Viimane varukoopia: <b>{fmtDate(state.lastBackup)}</b>.
      </p>
      <div class="row">
        <button
          class="btn primary"
          onClick={async () => {
            const r = await exportBackup(state);
            if (r !== 'cancelled') {
              update((s) => ({ ...s, lastBackup: Date.now() }));
              setMsg(r === 'shared' ? 'Varukoopia jagatud.' : 'Varukoopia salvestatud.');
            }
          }}
        >
          Tee varukoopia
        </button>
        <button class="btn" onClick={() => file.current.click()}>Taasta failist</button>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          style={{ display: 'none' }}
          onChange={async (e) => {
            const f = e.currentTarget.files[0];
            e.currentTarget.value = '';
            if (!f) return;
            try {
              const s = await readBackup(f);
              if (confirm('Asendan praeguse edenemise varukoopiast?')) {
                replace(s);
                setMsg('Varukoopia taastatud.');
              }
            } catch (err) {
              setMsg(err.message);
            }
          }}
        />
      </div>
      {msg && <p class="ok">{msg}</p>}
      <p class="muted small">
        Püsiv salvestus:{' '}
        {persist === 'persisted' ? 'jah, telefon hoiab andmeid alles' : persist === 'not-persisted' ? 'telefon ei lubanud; tee varukoopiaid' : persist === 'unsupported' ? 'pole toetatud; tee varukoopiaid' : '…'}
        <br />
        Avakuvalt avatud: {standalone ? 'jah' : 'ei (ava äpp avakuva ikoonilt, Safari vaheleht on eraldi)'}
      </p>

      <h3>Ohtlik</h3>
      <button
        class="btn danger"
        onClick={() => {
          if (confirm('Kustutan kogu edenemise ja taastan algsed repertuaarid?')) replace(defaultState());
        }}
      >
        Lähtesta kõik
      </button>

      <p class="muted small credits">
        Avang {__APP_VERSION__}. Mootor: Stockfish 19 lite (stockfish.js, GPL-3). Laud: chessground (Lichess, GPL-3). Reeglid: chess.js. Avangute nimed: lichess-org/chess-openings (CC0).
      </p>
    </div>
  );
}
