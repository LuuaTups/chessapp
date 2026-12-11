import { repStats, weakCount } from '../lib/session.js';
import { buildTree } from '../lib/tree.js';
import { DAY, dayKey, currentStreak } from '../lib/srs.js';

export function Home({ state, update, go, updateReady, onUpdate }) {
  const now = Date.now();
  const all = state.repertoires.map((r) => ({ rep: r, s: repStats(r, state.cards, now) }));
  const due = all.reduce((n, x) => n + x.s.due, 0);
  const learned = all.reduce((n, x) => n + x.s.learned, 0);
  const today = dayKey(now);
  const newToday = state.daily.day === today ? state.daily.newCount : 0;
  const weak = weakCount(state.repertoires, state.cards);
  const streak = currentStreak(state.activity, now);
  const doneToday = state.activity?.last === today;
  const backupOld = learned > 0 && (!state.lastBackup || now - state.lastBackup > 14 * DAY);

  return (
    <div class="screen home">
      <header class="brand">
        <span class="logo">♞</span> Avang
      </header>
      {updateReady && (
        <div class="banner">
          Uus versioon on olemas.{' '}
          <button class="btn small primary" onClick={onUpdate}>Uuenda</button>
        </div>
      )}
      {backupOld && (
        <div class="banner warn" onClick={() => go({ name: 'settings' })}>
          {state.lastBackup ? 'Viimasest varukoopiast on üle 2 nädala.' : 'Sa pole veel varukoopiat teinud.'} Tee see seadetes.
        </div>
      )}
      <button class="btn hero" disabled={!due} onClick={() => go({ name: 'drill', mode: 'review' })}>
        {due ? `Korda ${due} käiku` : 'Kordamist pole praegu'}
      </button>
      {weak > 0 && (
        <button class="btn wide" onClick={() => go({ name: 'drill', mode: 'mistakes' })}>
          Paranda vigu ({weak} käiku)
        </button>
      )}
      <div class="daystats">
        <span>
          Täna uusi käike: <b>{newToday}/{state.settings.newPerDay}</b>
        </span>
        <span class={doneToday ? 'streak on' : 'streak'} title="Päevi järjest harjutatud">
          Päevi järjest: <b>{streak}</b>
        </span>
      </div>
      {all.map(({ rep, s }) => (
        <div class="card" key={rep.id}>
          <div class="card-head" onClick={() => go({ name: 'rep', repId: rep.id })}>
            <span class={`dot ${rep.color}`} />
            <div>
              <div class="title">{rep.name}</div>
              <div class="muted small">
                {s.learned}/{s.total} käiku õpitud{s.due ? ` · ${s.due} kordamiseks` : ''}
              </div>
            </div>
          </div>
          <div class="bar">
            <div style={{ width: `${s.total ? (s.learned / s.total) * 100 : 0}%` }} />
          </div>
          <div class="row">
            <button class="btn primary" onClick={() => go({ name: 'drill', mode: 'learn', repId: rep.id })} disabled={s.learned >= s.total}>
              Õpi uusi
            </button>
            <button class="btn" onClick={() => go({ name: 'drill', mode: 'review', repId: rep.id })} disabled={!s.due}>
              Korda
            </button>
            <button class="btn" onClick={() => go({ name: 'play', repId: rep.id, start: [] })}>Mängi</button>
            <button class="btn" onClick={() => go({ name: 'rep', repId: rep.id })}>Liinid</button>
          </div>
        </div>
      ))}
      <div class="row">
        <button
          class="btn"
          onClick={() => {
            const name = prompt('Uue repertuaari nimi');
            if (!name || !name.trim()) return;
            const white = confirm('Kas mängid selles repertuaaris valgetega? (OK = valged, Loobu = mustad)');
            const id = `r${Date.now().toString(36)}`;
            update((s) => ({ ...s, repertoires: [...s.repertoires, { id, name: name.trim(), color: white ? 'w' : 'b', tree: buildTree([]) }] }));
            go({ name: 'rep', repId: id });
          }}
        >
          + Uus repertuaar
        </button>
        <button class="btn" onClick={() => go({ name: 'settings' })}>Seaded ja varukoopia</button>
      </div>
    </div>
  );
}
