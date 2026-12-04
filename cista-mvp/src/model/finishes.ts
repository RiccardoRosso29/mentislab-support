import type { FloorMaterial, OpeningStyle, WallFinish } from './types';

/** pavimenti disponibili, con un campione di colore per i bottoni */
export const FLOORS: { id: FloorMaterial; label: string; swatch: string; hint: string; outdoor?: boolean }[] = [
  { id: 'parquet', label: 'Rovere', swatch: '#c9a477', hint: 'Parquet a doghe' },
  { id: 'oak-light', label: 'Rovere sbiancato', swatch: '#d9c8ae', hint: 'Parquet chiaro, nordico' },
  { id: 'parquet-dark', label: 'Noce', swatch: '#7a5236', hint: 'Parquet scuro' },
  { id: 'herringbone', label: 'Spina di pesce', swatch: '#cfa978', hint: 'Rovere a spina ungherese' },
  { id: 'wood-tiles', label: 'Gres effetto legno', swatch: '#8f8478', hint: 'Doghe in ceramica' },
  { id: 'gres', label: 'Gres pietra', swatch: '#b9b5ad', hint: 'Lastre 60 × 60' },
  { id: 'slate', label: 'Ardesia', swatch: '#4b4f55', hint: 'Pietra scura 40 × 40' },
  { id: 'marble', label: 'Marmo', swatch: '#ece9e4', hint: 'Bianco venato' },
  { id: 'terrazzo', label: 'Veneziana', swatch: '#e3ddd2', hint: 'Graniglia di marmo' },
  { id: 'cementine', label: 'Cementine', swatch: '#7f9a8c', hint: 'Decorate 20 × 20' },
  { id: 'hexagon', label: 'Esagonette', swatch: '#b9744f', hint: 'Cotto a nido d’ape' },
  { id: 'tiles-warm', label: 'Cotto', swatch: '#c07a52', hint: 'Quadrotte 30 × 30' },
  { id: 'tiles-light', label: 'Ceramica', swatch: '#ebe8e2', hint: 'Piastrelle 20 × 20' },
  { id: 'concrete', label: 'Resina', swatch: '#b4b0a8', hint: 'Microcemento' },
  { id: 'carpet', label: 'Moquette', swatch: '#9a9590', hint: 'Morbida, grigia' },
  { id: 'oak-grey', label: 'Rovere grigio', swatch: '#a59d92', hint: 'Parquet spazzolato grigio' },
  { id: 'travertine', label: 'Travertino', swatch: '#dccbb0', hint: 'Lastre 60 × 60, beige' },
  { id: 'tiles-black', label: 'Gres nero', swatch: '#34363a', hint: 'Lastre 60 × 60 opache' },
  { id: 'tiles-green', label: 'Ceramica verde', swatch: '#5f8a76', hint: 'Piastrelle 10 × 10 lucide' },
  // da esterno: terrazzi, balconi, giardini
  { id: 'decking', label: 'Doghe da esterno', swatch: '#9b7450', hint: 'Legno o WPC, con fughe', outdoor: true },
  { id: 'outdoor-tiles', label: 'Gres da esterno', swatch: '#c2baae', hint: 'Antiscivolo 60 × 60', outdoor: true },
  { id: 'porphyry', label: 'Porfido', swatch: '#7d6a62', hint: 'Cubetti di pietra', outdoor: true },
  { id: 'grass', label: 'Prato', swatch: '#6f9a4e', hint: 'Erba vera o sintetica', outdoor: true },
  { id: 'gravel', label: 'Ghiaia', swatch: '#cfc6b7', hint: 'Ghiaietto chiaro', outdoor: true },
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
  // seconda mazzetta: più toni per ogni famiglia
  { hex: '#f1ece1', name: 'Panna' },
  { hex: '#e6ddd0', name: 'Avorio antico' },
  { hex: '#d8d4cc', name: 'Grigio nuvola' },
  { hex: '#bfb7ab', name: 'Greige' },
  { hex: '#8d8577', name: 'Fango' },
  { hex: '#5a534c', name: 'Caffè' },
  { hex: '#f0d9c4', name: 'Pesca' },
  { hex: '#c98f76', name: 'Rosa antico' },
  { hex: '#a4553d', name: 'Mattone' },
  { hex: '#d7b46a', name: 'Senape' },
  { hex: '#efe3b8', name: 'Vaniglia' },
  { hex: '#d9e0c8', name: 'Verde tè' },
  { hex: '#8fa38a', name: 'Eucalipto' },
  { hex: '#3e5446', name: 'Verde inglese' },
  { hex: '#7fa6a3', name: 'Acqua' },
  { hex: '#d6e2e6', name: 'Cielo' },
  { hex: '#6f8fae', name: 'Azzurro Gubbio' },
  { hex: '#283b55', name: 'Blu marina' },
  { hex: '#d7cad8', name: 'Glicine' },
  { hex: '#7a5a6e', name: 'Prugna' },
];
export const DEFAULT_WALL = '#f3f2ef';

/** rivestimenti delle pareti: la pittura scelta colora la carta, le piastrelle, la boiserie e i mattoni dipinti */
export const WALL_FINISHES: { id: WallFinish; label: string; hint: string; swatch: string }[] = [
  { id: 'paint', label: 'Solo pittura', hint: 'Il colore scelto qui sotto', swatch: '#f3f2ef' },
  { id: 'wallpaper-stripes', label: 'Carta a righe', hint: 'Righe verticali nel colore', swatch: 'repeating-linear-gradient(90deg,#d9cdb8 0 10px,#efe8dc 10px 20px)' },
  { id: 'wallpaper-leaves', label: 'Carta a foglie', hint: 'Motivo botanico', swatch: 'radial-gradient(ellipse 6px 3px at 30% 40%,#6d8566 98%,transparent),radial-gradient(ellipse 6px 3px at 70% 70%,#6d8566 98%,transparent),#e9e4d8' },
  { id: 'brick', label: 'Mattoni', hint: 'A vista, o dipinti col colore', swatch: 'repeating-linear-gradient(0deg,#e6dfd3 0 2px,#a65a3e 2px 12px)' },
  { id: 'subway', label: 'Piastrelle diamante', hint: 'Metro 7,5 × 15, lucide', swatch: 'repeating-linear-gradient(0deg,#cfcac2 0 1px,#f6f5f1 1px 9px)' },
  { id: 'boiserie', label: 'Boiserie', hint: 'Pannelli fino a 1 m', swatch: 'linear-gradient(#f3f2ef 50%,#e2ddd2 50%)' },
  { id: 'concrete', label: 'Cemento', hint: 'Microcemento grigio', swatch: '#b4b0a8' },
  { id: 'stone', label: 'Pietra', hint: 'Muro in pietra naturale', swatch: '#a39a8c' },
  { id: 'wood-slats', label: 'Listelli di legno', hint: 'Rovere a doghe verticali', swatch: 'repeating-linear-gradient(90deg,#b88d5f 0 6px,#5b4330 6px 8px)' },
];

/** finiture di porte e finestre */
export const DOOR_STYLES: { id: OpeningStyle; label: string; color: string }[] = [
  { id: 'liscia', label: 'Liscia bianca', color: '#f4f3ef' },
  { id: 'pantografata', label: 'Classica a pannelli', color: '#f1efe8' },
  { id: 'grigia', label: 'Laccata grigia', color: '#a8a7a2' },
  { id: 'legno', label: 'Rovere', color: '#c49f6c' },
  { id: 'noce', label: 'Noce', color: '#6d4a33' },
  { id: 'vetro', label: 'Vetro satinato', color: '#dfe7ea' },
  { id: 'nera', label: 'Ferro e vetro', color: '#25272a' },
];
export const WINDOW_STYLES: { id: OpeningStyle; label: string; color: string }[] = [
  { id: 'antracite', label: 'Antracite', color: '#2b3035' },
  { id: 'bianco', label: 'PVC bianco', color: '#f1f1ee' },
  { id: 'legno', label: 'Legno', color: '#9a6b45' },
  { id: 'alluminio', label: 'Alluminio', color: '#a9adb1' },
];
