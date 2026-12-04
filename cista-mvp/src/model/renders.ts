import type { Shot } from './shots';
import { create } from 'zustand';
import { requestRender, type RenderLevel, type RenderQuality } from '../model3d/renderRequest';

/** un render salvato nella galleria «I miei render» */
export type RenderMeta = { id: string; projectId: string; projectName: string; createdAt: number; quality: RenderQuality; level?: RenderLevel };
type Row = RenderMeta & { blob: Blob };

// le immagini sono grandi: stanno in IndexedDB (localStorage regge pochi MB)
const DB = 'cista';
const STORE = 'renders';
function db(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise((res, rej) => {
    const q = fn(d.transaction(STORE, mode).objectStore(STORE));
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });
}

type Job = { id: string; projectName: string; progress: number; startedAt: number; level: RenderLevel };
type State = {
  list: RenderMeta[];
  job: Job | null;
  /** l'ultimo render finito, per l'avviso «è pronto» */
  ready: RenderMeta | null;
  error: string | null;
};
export const useRenders = create<State>(() => ({ list: [], job: null, ready: null, error: null }));

let controller: AbortController | null = null;
/** ferma il render in corso (non entra nella galleria) */
export function cancelRender() {
  controller?.abort();
  controller = null;
  useRenders.setState({ job: null, error: null });
}

const urls = new Map<string, string>();
/** indirizzo dell'immagine di un render salvato (creato una volta sola) */
export async function renderUrl(id: string): Promise<string | null> {
  const hit = urls.get(id);
  if (hit) return hit;
  const row = await tx<Row | undefined>('readonly', (s) => s.get(id) as IDBRequest<Row | undefined>).catch(() => undefined);
  if (!row) return null;
  const u = URL.createObjectURL(row.blob);
  urls.set(id, u);
  return u;
}

export async function loadRenders() {
  try {
    const rows = await tx<Row[]>('readonly', (s) => s.getAll() as IDBRequest<Row[]>);
    const list = rows.map(({ blob: _b, ...m }) => m).sort((a, b) => b.createdAt - a.createdAt);
    useRenders.setState({ list });
  } catch {
    /* navigazione privata senza IndexedDB: la galleria resta vuota */
  }
}

export async function deleteRender(id: string) {
  await tx('readwrite', (s) => s.delete(id)).catch(() => undefined);
  const u = urls.get(id);
  if (u) URL.revokeObjectURL(u);
  urls.delete(id);
  useRenders.setState((s) => ({ list: s.list.filter((r) => r.id !== id), ready: s.ready?.id === id ? null : s.ready }));
}

/**
 * Avvia un render in background: torna subito, l'app resta usabile.
 * A lavoro finito il render entra nella galleria e compare l'avviso «Render pronto».
 */
export function startRender(project: { id: string; name: string }, opts: { shot?: Shot; onCaptured?: () => void; level?: RenderLevel } = {}): boolean {
  const level = opts.level ?? 'hd';
  if (useRenders.getState().job) return false;
  const id = `r-${Date.now().toString(36)}`;
  useRenders.setState({ job: { id, projectName: project.name, progress: 0, startedAt: Date.now(), level }, error: null, ready: null });
  const ac = new AbortController();
  controller = ac;
  requestRender({
    signal: ac.signal,
    level,
    shot: opts.shot,
    onCaptured: opts.onCaptured,
    onProgress: (f) => !ac.signal.aborted && useRenders.setState((s) => (s.job?.id === id ? { job: { ...s.job, progress: f } } : {})),
  }).then(
    async ({ blob, quality }) => {
      if (ac.signal.aborted) return;
      controller = null;
      const meta: RenderMeta = { id, projectId: project.id, projectName: project.name, createdAt: Date.now(), quality, level };
      urls.set(id, URL.createObjectURL(blob));
      await tx('readwrite', (s) => s.put({ ...meta, blob } satisfies Row)).catch(() => undefined);
      useRenders.setState((s) => ({ job: null, ready: meta, list: [meta, ...s.list] }));
    },
    (e) => {
      if (ac.signal.aborted) return;
      controller = null;
      useRenders.setState({ job: null, error: e instanceof Error ? e.message : 'Render non riuscito' });
    },
  );
  return true;
}
