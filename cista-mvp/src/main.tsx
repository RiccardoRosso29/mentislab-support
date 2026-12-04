import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import ProductDetailHost from './product/ProductDetailHost';
import './styles.css';

// se la pagina è già spostata sotto la tacca (contenitore che aggiunge il margine sulla radice), non lo si aggiunge due volte
try {
  const pad = parseFloat(getComputedStyle(document.documentElement).paddingTop) || parseFloat(getComputedStyle(document.body).paddingTop);
  if (pad > 0) document.documentElement.style.setProperty('--safe-top', '0px');
} catch {
  /* nessun problema: resta il margine di sistema */
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
    <ProductDetailHost />
  </React.StrictMode>,
);
