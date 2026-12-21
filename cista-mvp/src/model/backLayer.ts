import { useEffect, useRef } from 'react';

/**
 * Un solo passo nella cronologia del browser per tutto ciò che sta «sopra» la casa (fogli, finestre, Lista, configuratore):
 * «indietro» chiude il livello più in alto. Se ce n'è un altro sotto, il passo si rimette; se si chiude con la X, si toglie.
 */
const layers: { close: () => void }[] = [];
let settling = 0;
const push = () => {
  // se il passo c'è già (ad es. un nuovo montaggio del componente) non se ne aggiunge un altro
  if (!history.state?.cistaLayer) history.pushState({ cistaLayer: true }, '');
};
function onBack() {
  // il «back» chiesto da qui sotto, dopo una chiusura con la X
  const top = layers.at(-1);
  if (!top) return;
  if (layers.length > 1) push();
  top.close();
}
/** dopo le chiusure dello stesso momento (anche più livelli insieme) toglie il passo, una volta sola */
function settle() {
  clearTimeout(settling);
  settling = window.setTimeout(() => {
    if (!layers.length && history.state?.cistaLayer) history.back();
  }, 0);
}

export function useBackLayer(open: boolean, close: () => void) {
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!open) return;
    const me = { close: () => closeRef.current() };
    if (!layers.length) addEventListener('popstate', onBack);
    layers.push(me);
    push();
    return () => {
      layers.splice(layers.indexOf(me), 1);
      if (!layers.length) removeEventListener('popstate', onBack);
      settle();
    };
  }, [open]);
}
