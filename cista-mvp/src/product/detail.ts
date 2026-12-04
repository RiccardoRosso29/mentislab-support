import { create } from 'zustand';

/** un'azione mostrata in fondo alla scheda (es. «Prova nel 3D», «Scegli questo») */
export type DetailAction = { id: string; label: string; run: () => void; primary?: boolean };

type State = {
  /** prodotto aperto nella scheda; itemId = il mobile della casa per cui lo si guarda (per dire se ci sta) */
  open: { productId: string; itemId?: string; actions?: DetailAction[] } | null;
};
export const useDetail = create<State>(() => ({ open: null }));

/** apre la scheda di un prodotto sopra qualsiasi schermata */
export const openProduct = (productId: string, itemId?: string, actions?: DetailAction[]) => useDetail.setState({ open: { productId, itemId, actions } });
export const closeProduct = () => useDetail.setState({ open: null });
