import { get, set } from 'idb-keyval';
import { STARTERS } from '../data/repertoires.js';
import { buildTree } from './tree.js';

export const STATE_VERSION = 1;
const KEY = 'avang-state';

export function defaultState() {
  return {
    version: STATE_VERSION,
    repertoires: STARTERS.map((s) => ({ id: s.id, name: s.name, color: s.color, about: s.about, tree: buildTree(s.lines) })),
    cards: {},
    settings: { level: 2, sound: true, newPerDay: 12 },
    daily: { day: null, newCount: 0 },
    lastBackup: null,
    activity: { last: null, streak: 0, best: 0 },
    createdAt: Date.now(),
  };
}

export async function loadState() {
  try {
    const s = await get(KEY);
    if (s && s.version === STATE_VERSION) return { ...defaultState(), ...s, settings: { ...defaultState().settings, ...s.settings } };
  } catch (e) {
    console.warn('load failed', e);
  }
  return defaultState();
}

let pending = null;
export function saveState(state) {
  pending = state;
  return set(KEY, state).catch((e) => console.warn('save failed', e));
}

/** Ask the browser to keep our data. Returns 'persisted' | 'not-persisted' | 'unsupported'. */
export async function requestPersist() {
  if (!navigator.storage?.persist) return 'unsupported';
  try {
    if (await navigator.storage.persisted()) return 'persisted';
    return (await navigator.storage.persist()) ? 'persisted' : 'not-persisted';
  } catch {
    return 'unsupported';
  }
}

export function validateImport(obj) {
  if (!obj || typeof obj !== 'object') throw new Error('Fail ei ole Avangu varukoopia.');
  if (obj.app !== 'avang' || !obj.state) throw new Error('Fail ei ole Avangu varukoopia.');
  const s = obj.state;
  if (s.version !== STATE_VERSION || !Array.isArray(s.repertoires) || typeof s.cards !== 'object') {
    throw new Error('Varukoopia versioon ei sobi.');
  }
  return s;
}

export function exportPayload(state) {
  return { app: 'avang', exportedAt: new Date().toISOString(), state };
}

export { pending as _pending };
