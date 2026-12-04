import type { Project } from '../model/types';
import { demoProject } from './demo-project';
import { villaProject, VILLA_ID } from './demo-villa';
import { atticoProject, ATTICO_ID } from './demo-attico';

/** case di esempio: si aprono sempre pulite e non si salvano (per salvare si parte da «La mia casa») */
export const DEMOS: { id: string; route: string; title: string; hint: string; make: () => Project }[] = [
  { id: 'demo-trilocale', route: 'demo', title: 'Trilocale di esempio', hint: 'Appartamento vero, arredato con mobili dei negozi', make: demoProject },
  { id: VILLA_ID, route: 'demo-villa', title: 'Villa con giardino', hint: 'Due piani, tetto in coppi, piscina e orto', make: villaProject },
  { id: ATTICO_ID, route: 'demo-attico', title: 'Attico con terrazza', hint: 'Terrazza ad L con pergola e idromassaggio', make: atticoProject },
];
export const isDemo = (id: string) => DEMOS.some((d) => d.id === id);
export const demoByRoute = (r: string) => DEMOS.find((d) => d.route === r);
