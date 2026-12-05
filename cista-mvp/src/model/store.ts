import { linkGuests } from './hosts';
import { create } from 'zustand';
import type { Project, RailKind } from './types';
import { demoProject } from '../data/demo-project';
import { isDemo } from '../data/demos';
import { track } from './analytics';

export type Tool =
  | 'select'
  | 'wall'
  | 'room'
  | 'terrace'
  | 'garden'
  | 'fence'
  | 'roof'
  | 'door'
  | 'sliding'
  | 'gap'
  | 'window'
  | 'window-fixed'
  | 'pillar'
  | 'radiator'
  | 'outlet'
  | 'obstacle'
  | 'closet'
  | 'measure'
  | 'calibrate'
  | 'place';

export type Sel =
  | { kind: 'item' | 'fixture' | 'opening' | 'wall' | 'node' | 'room' | 'dim'; id: string }
  | null;

export type ViewMode = '2d' | '3d' | 'split';
export type CamMode = 'orbit' | 'top' | 'walk';
export type SidePanel = 'inspector' | 'products' | 'library' | 'survey';

type State = {
  project: Project;
  past: Project[];
  future: Project[];
  sel: Sel;
  tool: Tool;
  placeType: string | null;
  view: ViewMode;
  cam: CamMode;
  lowWalls: boolean;
  /** luce della scena: giorno (sole dalle finestre) o sera (lampade accese) */
  daytime: 'day' | 'night';
  /** mobile sollevato col dito in 3D e ciò a cui si sta agganciando */
  lift: { id: string; snapTo: string[]; wall: boolean } | null;
  showZones: boolean;
  panel: SidePanel;
  wallKind: 'ext' | 'int';
  wallThickness: number;
  /** tipo di recinzione che si disegna con lo strumento Recinzione */
  fenceKind: RailKind;
  /** lato del muro toccato (1 = verso la normale sinistra a→b): per colorare una sola parete */
  wallSide: 1 | -1 | null;
  /** la stanza da cui si guarda la parete selezionata (per colorarne solo il tratto) */
  wallRoom: string | null;
  /** id del progetto salvato in locale, per non sovrascrivere la demo */
  saved: boolean;
  /** ora dell'ultimo salvataggio automatico nel browser (null se non ancora salvato o se è la demo) */
  savedAt: number | null;
  /** errore di salvataggio (archiviazione piena o bloccata) */
  saveError: boolean;
  load: (p: Project) => void;
  /** applica una modifica; `record=false` per i trascinamenti (la cronologia si salva una volta all'inizio) */
  apply: (fn: (p: Project) => Project, record?: boolean) => void;
  checkpoint: () => void;
  undo: () => void;
  redo: () => void;
  select: (s: Sel) => void;
  setTool: (t: Tool, placeType?: string | null) => void;
  set: (patch: Partial<Pick<State, 'view' | 'cam' | 'lowWalls' | 'daytime' | 'lift' | 'showZones' | 'panel' | 'wallKind' | 'wallThickness' | 'wallSide' | 'wallRoom' | 'fenceKind'>>) => void;
};

const KEY = 'cista:project';
const MAX_HISTORY = 100;

export function loadSaved(): Project | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Project) : null;
  } catch {
    return null;
  }
}

const VKEY = 'cista:versions';
const MAX_VERSIONS = 10;
const VERSION_EVERY = 10 * 60 * 1000;
export type Version = { at: number; name: string; project: Project };

/** copie del progetto tenute nel browser: una ogni 10 minuti di lavoro, al massimo 10 */
export function readVersions(): Version[] {
  try {
    return JSON.parse(localStorage.getItem(VKEY) ?? '[]') as Version[];
  } catch {
    return [];
  }
}

/** elenco dei progetti salvati in questo browser: il progetto aperto vive in KEY, gli altri in `cista:p:<id>` */
export const IKEY = 'cista:projects';
export const pKey = (id: string) => `cista:p:${id}`;
export type ProjectMeta = { id: string; name: string; updatedAt: number };
export function readIndex(): ProjectMeta[] {
  try {
    const idx = JSON.parse(localStorage.getItem(IKEY) ?? 'null') as ProjectMeta[] | null;
    if (idx) return idx;
    // prima volta: il progetto salvato con le versioni precedenti entra nell'elenco
    const cur = loadSaved();
    const first = cur ? [{ id: cur.id, name: cur.name, updatedAt: Date.now() }] : [];
    localStorage.setItem(IKEY, JSON.stringify(first));
    return first;
  } catch {
    return [];
  }
}
export function writeIndex(idx: ProjectMeta[]) {
  localStorage.setItem(IKEY, JSON.stringify(idx));
}
/** se in KEY c'è un altro progetto, lo sposta al suo posto nell'elenco: così KEY tiene solo quello aperto */
export function parkCurrent(exceptId?: string) {
  const cur = loadSaved();
  if (cur && cur.id !== exceptId) {
    localStorage.setItem(pKey(cur.id), JSON.stringify(cur));
    localStorage.removeItem(KEY);
  }
}

function persist(p: Project) {
  try {
    parkCurrent(p.id);
    localStorage.setItem(KEY, JSON.stringify(p));
    localStorage.removeItem(pKey(p.id));
    const now0 = Date.now();
    writeIndex([{ id: p.id, name: p.name, updatedAt: now0 }, ...readIndex().filter((m) => m.id !== p.id)]);
    const now = Date.now();
    const vs = readVersions().filter((v) => v.project.id === p.id);
    if (!vs.length || now - vs[0].at > VERSION_EVERY) {
      try {
        localStorage.setItem(VKEY, JSON.stringify([{ at: now, name: p.name, project: p }, ...vs].slice(0, MAX_VERSIONS)));
      } catch {
        /* spazio pieno: si tengono solo le versioni già salvate */
      }
    }
    useStore.setState({ savedAt: now, saveError: false });
  } catch {
    // archiviazione piena o bloccata: il progetto resta in memoria, lo diciamo all'utente
    useStore.setState({ saveError: true });
  }
}

export const useStore = create<State>((set, get) => ({
  project: linkGuests(demoProject()),
  past: [],
  future: [],
  sel: null,
  tool: 'select',
  placeType: null,
  view: 'split',
  cam: 'orbit',
  lowWalls: false,
  wallSide: null,
  wallRoom: null,
  daytime: 'day',
  lift: null,
  showZones: false,
  panel: 'library',
  wallKind: 'int',
  wallThickness: 10,
  fenceKind: 'wood',
  saved: false,
  savedAt: null,
  saveError: false,
  load: (p) => set({ project: linkGuests(p), past: [], future: [], sel: null, tool: 'select', placeType: null, saved: !isDemo(p.id) }),
  apply: (fn, record = true) => {
    const cur = get().project;
    const next = fn(cur);
    if (next === cur) return;
    set((s) => ({
      project: next,
      past: record ? [...s.past, cur].slice(-MAX_HISTORY) : s.past,
      future: record ? [] : s.future,
    }));
  },
  checkpoint: () => set((s) => ({ past: [...s.past, s.project].slice(-MAX_HISTORY), future: [] })),
  undo: () => {
    const { past, project, future } = get();
    if (!past.length) return;
    set({ project: past[past.length - 1], past: past.slice(0, -1), future: [project, ...future], sel: null });
  },
  redo: () => {
    const { past, project, future } = get();
    if (!future.length) return;
    set({ project: future[0], future: future.slice(1), past: [...past, project], sel: null });
  },
  select: (s) => set({ sel: s }),
  setTool: (t, placeType = null) => set({ tool: t, placeType, sel: t === 'select' ? get().sel : null }),
  set: (patch) => set(patch),
}));

// salvataggio automatico dei progetti dell'utente (la demo si ricarica sempre pulita)
let timer: ReturnType<typeof setTimeout> | undefined;
let firstEdit = true;
useStore.subscribe((s, prev) => {
  if (s.project === prev.project) return;
  if (isDemo(s.project.id)) return;
  // la lista condivisa da un altro si guarda e basta: non entra tra i tuoi progetti
  if (s.project.id.startsWith('view-')) return;
  // un progetto ancora vuoto non si salva: alla prossima visita si riparte dalla scelta iniziale
  if (!s.project.walls.length && !s.project.items.length) return;
  if (firstEdit) {
    firstEdit = false;
    track('project_created', { from: s.project.name });
  }
  clearTimeout(timer);
  timer = setTimeout(() => persist(s.project), 400);
});

export const sel = () => useStore.getState().sel;
