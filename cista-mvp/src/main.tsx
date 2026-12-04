import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import ProductDetailHost from './product/ProductDetailHost';
import './styles.css';

// se la pagina è già spostata sotto la tacca (contenitore che aggiunge il margine sulla radice), non lo si aggiunge due volte.
// Il contenitore può applicare il suo margine dopo l'avvio: si ricontrolla al caricamento, ai ridimensionamenti e per qualche secondo.
function hostPadsTop() {
  try {
    const pad = parseFloat(getComputedStyle(document.documentElement).paddingTop) || parseFloat(getComputedStyle(document.body).paddingTop);
    if (pad > 0) document.documentElement.style.setProperty('--safe-top', '0px');
    else document.documentElement.style.removeProperty('--safe-top');
  } catch {
    /* nessun problema: resta il margine di sistema */
  }
}
hostPadsTop();
addEventListener('load', hostPadsTop);
addEventListener('resize', hostPadsTop);
for (const ms of [100, 400, 1000, 2500]) setTimeout(hostPadsTop, ms);

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
    <ProductDetailHost />
  </React.StrictMode>,
);
