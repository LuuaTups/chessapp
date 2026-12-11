import { useEffect, useState, useCallback, useRef } from 'preact/hooks';
import { loadState, saveState, requestPersist } from './lib/store.js';
import { setSound } from './lib/sound.js';
import { Home } from './screens/Home.jsx';
import { Drill } from './screens/Drill.jsx';
import { Play } from './screens/Play.jsx';
import { Repertoire } from './screens/Repertoire.jsx';
import { Settings } from './screens/Settings.jsx';

export function App() {
  const [state, setState] = useState(null);
  const [route, setRoute] = useState({ name: 'home' });
  const [updateReady, setUpdateReady] = useState(false);
  const updateSW = useRef(null);

  useEffect(() => {
    loadState().then((s) => {
      setState(s);
      window.__avangReady = true;
    });
    requestPersist();
    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      import('virtual:pwa-register').then(({ registerSW }) => {
        updateSW.current = registerSW({
          onNeedRefresh: () => setUpdateReady(true),
          onOfflineReady: () => {
            window.__avangOfflineReady = true;
          },
        });
      });
    }
  }, []);

  useEffect(() => {
    if (state) setSound(state.settings.sound);
  }, [state?.settings.sound]);

  const update = useCallback((fn) => {
    setState((s) => {
      const next = fn(s);
      saveState(next);
      return next;
    });
  }, []);
  const replace = useCallback((s) => {
    saveState(s);
    setState(s);
  }, []);
  const go = useCallback((r) => {
    setRoute(r);
    window.scrollTo(0, 0);
  }, []);

  if (!state) return <div class="screen center muted">Laen…</div>;

  const rep = route.repId ? state.repertoires.find((r) => r.id === route.repId) : null;
  const key = JSON.stringify(route);
  switch (route.name) {
    case 'drill':
      return <Drill key={key} state={state} update={update} mode={route.mode} repId={route.repId} go={go} />;
    case 'play':
      return rep ? <Play key={key} state={state} rep={rep} start={route.start} go={go} /> : null;
    case 'rep':
      return rep ? <Repertoire key={route.repId} state={state} update={update} rep={rep} go={go} /> : null;
    case 'settings':
      return <Settings state={state} update={update} replace={replace} go={go} />;
    default:
      return <Home state={state} update={update} go={go} updateReady={updateReady} onUpdate={() => updateSW.current?.(true)} />;
  }
}
