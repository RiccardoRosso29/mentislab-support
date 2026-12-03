import type { FloorMaterial } from './types';

/** pavimenti disponibili, con un campione di colore per i bottoni */
export const FLOORS: { id: FloorMaterial; label: string; swatch: string; hint: string }[] = [
  { id: 'parquet', label: 'Rovere', swatch: '#c9a477', hint: 'Parquet a doghe' },
  { id: 'parquet-dark', label: 'Noce', swatch: '#7a5236', hint: 'Parquet scuro' },
  { id: 'herringbone', label: 'Spina di pesce', swatch: '#cfa978', hint: 'Rovere a spina ungherese' },
  { id: 'gres', label: 'Gres pietra', swatch: '#b9b5ad', hint: 'Lastre 60 × 60' },
  { id: 'marble', label: 'Marmo', swatch: '#ece9e4', hint: 'Bianco venato' },
  { id: 'tiles-warm', label: 'Cotto', swatch: '#c07a52', hint: 'Quadrotte 30 × 30' },
  { id: 'tiles-light', label: 'Ceramica', swatch: '#ebe8e2', hint: 'Piastrelle 20 × 20' },
  { id: 'concrete', label: 'Resina', swatch: '#b4b0a8', hint: 'Microcemento' },
  { id: 'carpet', label: 'Moquette', swatch: '#9a9590', hint: 'Morbida, grigia' },
];

/** tinte per le pareti: bianchi, neutri caldi e qualche colore pieno, come una mazzetta di colori */
export const PAINTS: { hex: string; name: string }[] = [
  { hex: '#f3f2ef', name: 'Bianco caldo' },
  { hex: '#ffffff', name: 'Bianco puro' },
  { hex: '#ece4d6', name: 'Lino' },
  { hex: '#ddd2c0', name: 'Sabbia' },
  { hex: '#c9b8a3', name: 'Tortora' },
  { hex: '#a8a39b', name: 'Grigio perla' },
  { hex: '#6f7377', name: 'Ardesia' },
  { hex: '#e8c9b4', name: 'Cipria' },
  { hex: '#d98e6c', name: 'Terracotta' },
  { hex: '#e8c36a', name: 'Ocra' },
  { hex: '#b9c9a8', name: 'Salvia' },
  { hex: '#6d8566', name: 'Verde bosco' },
  { hex: '#a9c4cf', name: 'Azzurro polvere' },
  { hex: '#3f5872', name: 'Blu notte' },
  { hex: '#b6a6c2', name: 'Lavanda' },
  { hex: '#2f3238', name: 'Antracite' },
];
export const DEFAULT_WALL = '#f3f2ef';
