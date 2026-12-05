import { isDemo } from '../data/demos';
import { uid } from './geometry';
import { loadSaved, parkCurrent, pKey, readIndex, useStore, writeIndex, type ProjectMeta } from './store';
import type { Project } from './types';

/** i progetti dell'utente salvati in questo browser, dal più recente */
export function listProjects(): { meta: ProjectMeta; project: Project }[] {
  const cur = loadSaved();
  const out: { meta: ProjectMeta; project: Project }[] = [];
  for (const meta of readIndex()) {
    let project: Project | null = null;
    try {
      project = cur?.id === meta.id ? cur : (JSON.parse(localStorage.getItem(pKey(meta.id)) ?? 'null') as Project | null);
    } catch {
      project = null;
    }
    if (project) out.push({ meta, project });
  }
  return out.sort((a, b) => b.meta.updatedAt - a.meta.updatedAt);
}

/** il progetto da cui riprendere: quello aperto per ultimo */
export const lastProject = () => listProjects()[0];

/** apre un progetto salvato nell'editor */
export function openProject(id: string) {
  const cur = loadSaved();
  let p: Project | null = cur?.id === id ? cur : null;
  if (!p) {
    try {
      p = JSON.parse(localStorage.getItem(pKey(id)) ?? 'null') as Project | null;
    } catch {
      p = null;
    }
    if (!p) return;
    parkCurrent(id);
    localStorage.setItem('cista:project', JSON.stringify(p));
    localStorage.removeItem(pKey(id));
  }
  useStore.getState().load(p);
  location.hash = '#editor';
}

/** comincia un progetto nuovo (vuoto o da una pianta pronta): quello aperto resta tra i progetti */
export function startProject(p: Project) {
  parkCurrent(p.id);
  useStore.getState().load(p);
  location.hash = '#editor';
}

export function renameProject(id: string, name: string) {
  const n = name.trim().slice(0, 60);
  if (!n) return;
  const st = useStore.getState();
  if (st.project.id === id) st.apply((p) => ({ ...p, name: n }));
  const cur = loadSaved();
  if (cur?.id === id) localStorage.setItem('cista:project', JSON.stringify({ ...cur, name: n }));
  else {
    const raw = localStorage.getItem(pKey(id));
    if (raw) localStorage.setItem(pKey(id), JSON.stringify({ ...(JSON.parse(raw) as Project), name: n }));
  }
  writeIndex(readIndex().map((m) => (m.id === id ? { ...m, name: n } : m)));
}

export function duplicateProject(id: string): string | null {
  const src = listProjects().find((x) => x.meta.id === id)?.project;
  if (!src) return null;
  const copy: Project = { ...structuredClone(src), id: uid('p'), name: `${src.name} (copia)`.slice(0, 60) };
  try {
    localStorage.setItem(pKey(copy.id), JSON.stringify(copy));
    writeIndex([{ id: copy.id, name: copy.name, updatedAt: Date.now() }, ...readIndex()]);
    return copy.id;
  } catch {
    return null;
  }
}

export function deleteProject(id: string) {
  const cur = loadSaved();
  if (cur?.id === id) localStorage.removeItem('cista:project');
  localStorage.removeItem(pKey(id));
  writeIndex(readIndex().filter((m) => m.id !== id));
  try {
    const vs = JSON.parse(localStorage.getItem('cista:versions') ?? '[]') as { project: Project }[];
    localStorage.setItem('cista:versions', JSON.stringify(vs.filter((v) => v.project.id !== id)));
  } catch {
    /* niente versioni */
  }
  // se era aperto nell'editor, l'editor riparte dalla demo alla prossima apertura
  const st = useStore.getState();
  if (st.project.id === id) st.load({ ...st.project, id: `deleted-${id}` });
}

/** quanto spazio usano i dati dell'app nel browser (in kB) */
export function storageKB() {
  let n = 0;
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!;
    if (k.startsWith('cista:')) n += (localStorage.getItem(k)?.length ?? 0) * 2;
  }
  return Math.round(n / 1024);
}

/** tutti i progetti in un file (backup) */
export const exportAll = () => JSON.stringify({ app: 'cista', version: 1, at: new Date().toISOString(), projects: listProjects().map((x) => x.project) });

/** riprende i progetti da un file di backup: quelli con lo stesso id vengono aggiornati */
export function importAll(text: string): number {
  const data = JSON.parse(text) as { projects?: Project[] } | Project;
  const list = 'projects' in data && Array.isArray(data.projects) ? data.projects : [data as Project];
  let n = 0;
  const cur = loadSaved();
  let idx = readIndex();
  for (const p of list) {
    if (!p || p.version !== 1 || !Array.isArray(p.walls) || isDemo(p.id)) continue;
    if (cur?.id === p.id) localStorage.setItem('cista:project', JSON.stringify(p));
    else localStorage.setItem(pKey(p.id), JSON.stringify(p));
    idx = [{ id: p.id, name: p.name, updatedAt: Date.now() }, ...idx.filter((m) => m.id !== p.id)];
    n++;
  }
  writeIndex(idx);
  return n;
}

/** cancella tutti i dati dell'app da questo browser */
export function wipeAll() {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!;
    if (k.startsWith('cista:')) keys.push(k);
  }
  keys.forEach((k) => localStorage.removeItem(k));
}
