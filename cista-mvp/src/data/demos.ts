import type { Project } from '../model/types';
import { demoProject } from './demo-project';
import { villaProject, VILLA_ID } from './demo-villa';
import { atticoProject, ATTICO_ID } from './demo-attico';
// anteprime: render fotorealistici calcolati in 4K con la stessa inquadratura e la stessa luce (originali 3840 × 2160 in docs/renders)
import imgTrilocale from '../assets/demos/demo.jpg';
import imgVilla from '../assets/demos/demo-villa.jpg';
import imgAttico from '../assets/demos/demo-attico.jpg';

/** case di esempio: si aprono sempre pulite e non si salvano (per salvare si parte da «La mia casa») */
export const DEMOS: { id: string; route: string; title: string; hint: string; img: string; make: () => Project }[] = [
  { id: 'demo-trilocale', route: 'demo', title: 'Appartamento con trilocale', hint: 'Tre locali, arredati con mobili veri dei negozi', img: imgTrilocale, make: demoProject },
  { id: VILLA_ID, route: 'demo-villa', title: 'Villa con giardino', hint: 'Due piani, tetto in coppi, piscina e orto', img: imgVilla, make: villaProject },
  { id: ATTICO_ID, route: 'demo-attico', title: 'Attico con terrazza', hint: 'Terrazza ad L con pergola e idromassaggio', img: imgAttico, make: atticoProject },
];
export const isDemo = (id: string) => DEMOS.some((d) => d.id === id);
export const demoByRoute = (r: string) => DEMOS.find((d) => d.route === r);
