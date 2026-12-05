import type { ListExtra, ListSection, Project } from './types';

/** icone degli oggetti della Lista, con le parole che le fanno scegliere in automatico (senza accenti, minuscole) */
export const EXTRA_ICONS: { id: string; label: string; words: RegExp }[] = [
  { id: 'wine', label: 'Calici', words: /calic|flute|vino|decanter|caraff/ },
  { id: 'glass', label: 'Bicchieri', words: /bicchier|tumbler|brocc|bottigli/ },
  { id: 'mug', label: 'Tazze', words: /tazz|mug|teiera|moka|caffettier/ },
  { id: 'cutlery', label: 'Posate', words: /posat|forchett|coltell|cucchia|mestol|utensil|spatol/ },
  { id: 'plate', label: 'Piatti', words: /piatt|scodell|ciotol|vassoi|tovagli|servizio|insalatier|cucina|tavola/ },
  { id: 'pot', label: 'Pentole', words: /pentol|padell|casseruol|wok|tegam|teglie|teglia|stampi/ },
  { id: 'appliance', label: 'Elettrodomestici', words: /frullat|robot|tostapan|bollitor|microonde|friggitric|macchin|impastatric|estrattor|ferro da stiro|stiro|asciugacapell|phon/ },
  { id: 'clean', label: 'Pulizia', words: /scop|spazzol|moci|secchi|detersiv|pulizi|aspirapolver|panni|spugn|stracc|pattumier|cestino/ },
  { id: 'towel', label: 'Asciugamani', words: /asciugaman|accappatoi|telo|teli|bagno/ },
  { id: 'soap', label: 'Bagno', words: /sapon|dispenser|spazzolin|bagnoschium|shampoo|portasapon|tappetino bagno/ },
  { id: 'bed', label: 'Biancheria letto', words: /lenzuol|biancheri|copripiumin|piumon|federe|federa|copriletto|coprimaterass|materass|letto/ },
  { id: 'pillow', label: 'Cuscini', words: /cuscin|guancial|plaid|copert/ },
  { id: 'curtain', label: 'Tende', words: /tend|bastone|binario/ },
  { id: 'rug', label: 'Tappeti', words: /tappet|zerbin|passatoi/ },
  { id: 'bulb', label: 'Luci', words: /lampadin|lampad|luce|luci|faretto|led|abat|plafonier|applique/ },
  { id: 'plant', label: 'Piante', words: /piant|vaso|vasi|fiori|fiore|orchide|cactus/ },
  { id: 'frame', label: 'Quadri', words: /quadr|cornic|poster|stamp|foto|specchi|decor/ },
  { id: 'candle', label: 'Candele', words: /candel|profum|diffusor|incens/ },
  { id: 'tv', label: 'Elettronica', words: /\btv\b|televis|monitor|router|wifi|cass[ae]|speaker|computer|stampante|alexa|caricator|ciabatt|prolung|elettronic/ },
  { id: 'tools', label: 'Attrezzi', words: /trapan|attrezz|cacciavit|martell|brugol|chiod|tasselli|vit[ei]\b|scala|metro|ganci/ },
  { id: 'book', label: 'Libri', words: /libr/ },
  { id: 'hanger', label: 'Grucce', words: /grucc|appendiabit|attaccapann|stendin|vestit|armadio/ },
  { id: 'basket', label: 'Contenitori', words: /cest|contenitor|scatol|organizer|barattol|portaogg|portadocc|box/ },
  { id: 'box', label: 'Altro', words: /$^/ },
];

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** l'icona che si sceglie da sola dal nome: «Calici da vino» → calici, «Lenzuola» → biancheria */
export function guessIcon(name: string): string {
  const n = norm(name);
  return EXTRA_ICONS.find((i) => i.words.test(n))?.id ?? 'box';
}

export const iconOf = (x: { name: string; icon?: string }) => x.icon ?? guessIcon(x.name);

/** sezioni proposte quando ne crei una: un tocco e c'è */
export const SECTION_IDEAS = ['Cucina e tavola', 'Bagno', 'Biancheria', 'Pulizia', 'Elettronica', 'Decorazioni', 'Attrezzi'];

export const extrasOf = (p: Pick<Project, 'extras'>): ListSection[] => p.extras ?? [];

/** quanti pezzi: almeno 1 */
export const qtyOf = (x: ListExtra) => Math.max(1, Math.round(x.qty ?? 1));

/** speso, ancora da spendere e voci senza prezzo delle sezioni libere ('Già in casa' non conta) */
export function extrasTotals(sections: ListSection[]) {
  const t = { spent: 0, todo: 0, missing: 0, n: 0, bought: 0, have: 0, toBuy: 0 };
  for (const s of sections)
    for (const x of s.items) {
      t.n++;
      const cost = x.price != null ? x.price * qtyOf(x) : undefined;
      if (x.buy === 'have') t.have++;
      else if (x.buy === 'bought') {
        t.bought++;
        t.spent += cost ?? 0;
      } else {
        t.toBuy++;
        if (cost == null) t.missing++;
        else t.todo += cost;
      }
    }
  return t;
}
