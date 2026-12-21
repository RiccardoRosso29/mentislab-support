import type { Room } from '../model/types';

/** tipi di stanza italiani: nome predefinito, pavimento e mobili da proporre quando la stanza è vuota */
export const ROOM_TYPES: { name: string; floor: Room['floor']; match: RegExp; suggest: string[] }[] = [
  { name: 'Soggiorno', floor: 'parquet', match: /soggiorno|salotto|living/i, suggest: ['sofa', 'armchair', 'tv-unit', 'tv', 'coffee-table', 'dining-table', 'bookcase'] },
  { name: 'Camera da letto', floor: 'parquet', match: /camera(?! ?tta)|letto/i, suggest: ['bed', 'wardrobe', 'nightstand', 'dresser', 'desk'] },
  { name: 'Cameretta', floor: 'parquet', match: /cameretta|bambin/i, suggest: ['bed', 'wardrobe', 'desk', 'bookcase', 'sofa-bed'] },
  { name: 'Studio', floor: 'parquet', match: /studio|ufficio/i, suggest: ['desk', 'office-chair', 'bookcase', 'sofa-bed'] },
  { name: 'Cucina', floor: 'gres', match: /cucin/i, suggest: ['dining-table', 'chair', 'fridge', 'kitchen-base'] },
  { name: 'Ingresso', floor: 'parquet', match: /ingresso|disimpegno|corridoio/i, suggest: ['shoe-cabinet', 'bookcase'] },
  { name: 'Bagno', floor: 'tiles-light', match: /bagno/i, suggest: ['vanity', 'washing-machine', 'drying-rack'] },
  { name: 'Lavanderia', floor: 'gres', match: /lavanderia|ripostiglio/i, suggest: ['washing-machine', 'drying-rack', 'shelf'] },
];

export const suggestionsFor = (roomName: string) => ROOM_TYPES.find((t) => t.match.test(roomName))?.suggest ?? ['sofa', 'bed', 'wardrobe', 'desk', 'bookcase'];
