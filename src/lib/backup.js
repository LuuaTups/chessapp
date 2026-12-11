import { exportPayload, validateImport } from './store.js';

/** Share or download a JSON backup. Returns 'shared' | 'downloaded' | 'cancelled'. */
export async function exportBackup(state) {
  const json = JSON.stringify(exportPayload(state), null, 1);
  const d = new Date();
  const name = `avang-varukoopia-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
  const file = new File([json], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Avangu varukoopia' });
      return 'shared';
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return 'downloaded';
}

export async function readBackup(file) {
  const text = await file.text();
  let obj;
  try {
    obj = JSON.parse(text);
  } catch {
    throw new Error('Faili ei saanud lugeda.');
  }
  return validateImport(obj);
}
