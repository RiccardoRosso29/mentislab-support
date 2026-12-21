import { useEffect, useRef } from 'react';

/**
 * Un solo passo nella cronologia del browser per tutto ciò che sta «sopra» la casa (fogli, finestre, Lista):
 * «indietro» lo chiude. Se si chiude con la X, il passo aggiunto viene tolto.
 */
let layersOpen = 0;
export function useBackLayer(open: boolean, close: () => void) {
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!open) return;
    layersOpen++;
    // se il passo c'è già (ad es. un nuovo montaggio del componente) non se ne aggiunge un altro
    if (!history.state?.cistaLayer) history.pushState({ cistaLayer: true }, '');
    const on = () => closeRef.current();
    addEventListener('popstate', on);
    return () => {
      removeEventListener('popstate', on);
      layersOpen--;
      // chiuso con la X: toglie il passo, ma solo se nel frattempo non se n'è aperto un altro
      setTimeout(() => {
        if (layersOpen === 0 && history.state?.cistaLayer) history.back();
      }, 0);
    };
  }, [open]);
}
