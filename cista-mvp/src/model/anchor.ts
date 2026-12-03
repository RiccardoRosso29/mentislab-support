import { create } from 'zustand';

/**
 * Dove si trova sullo schermo il mobile selezionato (coordinate della finestra, in px) e quanto è grande.
 * La pianta e il 3D lo aggiornano quando cambia la vista; i pulsanti attorno al mobile lo seguono.
 */
export type Anchor = { x: number; y: number; r: number };
export const useAnchor = create<{ a: Anchor | null }>(() => ({ a: null }));

export function setAnchor(a: Anchor | null) {
  const cur = useAnchor.getState().a;
  if (!a && !cur) return;
  if (a && cur && Math.abs(a.x - cur.x) < 0.5 && Math.abs(a.y - cur.y) < 0.5 && Math.abs(a.r - cur.r) < 0.5) return;
  useAnchor.setState({ a });
}
