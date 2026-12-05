import type { ListExtra, ListSection, Project } from './types';

/** icone degli oggetti della Lista, con le parole che le fanno scegliere in automatico (senza accenti, minuscole) */
export const EXTRA_ICONS: { id: string; label: string; words: RegExp }[] = [
  // cucina e tavola
  { id: 'wine', label: 'Calici', words: /calic|flute|vino|decanter|caraff/ },
  { id: 'glass', label: 'Bicchieri', words: /bicchier|tumbler|brocc/ },
  { id: 'coffee', label: 'Caffè', words: /caffe|moka|caffettier|espresso|cialde|capsul/ },
  { id: 'mug', label: 'Tazze', words: /tazz|mug|teiera|bollitor|tisan/ },
  { id: 'cutlery', label: 'Posate', words: /posat|forchett|coltell|cucchia|mestol|utensil|spatol|pinz/ },
  { id: 'plate', label: 'Piatti', words: /piatt|scodell|ciotol|vassoi|tovagli|servizio|insalatier|cucina|tavola/ },
  { id: 'pot', label: 'Pentole', words: /pentol|padell|casseruol|wok|tegam|teglie|teglia|stampi/ },
  { id: 'bottle', label: 'Dispensa', words: /bottigli|olio|spezi|dispens|barattol|vasett|borracc|condiment/ },
  { id: 'fridge', label: 'Frigorifero', words: /frig|congelator|freezer|cantinett/ },
  { id: 'washer', label: 'Lavatrice', words: /lavatric|asciugatric|lavastovigli|lavasciuga/ },
  { id: 'iron', label: 'Ferro da stiro', words: /ferro|stiro|stirator|asse da stiro/ },
  { id: 'vacuum', label: 'Aspirapolvere', words: /aspirapolver|aspirabriciol|lavapaviment|robot aspir|scopa elettric/ },
  { id: 'appliance', label: 'Elettrodomestici', words: /frullat|robot|tostapan|microonde|friggitric|macchin|impastatric|estrattor|asciugacapell|phon|piastra/ },
  // pulizia e bagno
  { id: 'trash', label: 'Rifiuti', words: /pattumier|bidon|cestin|spazzatur|differenziat|sacchi/ },
  { id: 'clean', label: 'Pulizia', words: /scop|spazzol|moci|secchi|detersiv|pulizi|panni|spugn|stracc|sgrassator|candegg/ },
  { id: 'towel', label: 'Asciugamani', words: /asciugaman|accappatoi|telo|teli|bagno/ },
  { id: 'soap', label: 'Igiene', words: /sapon|dispenser|spazzolin|bagnoschium|shampoo|dentifric|rasoi|trucc|cosmetic/ },
  { id: 'firstaid', label: 'Pronto soccorso', words: /pronto soccorso|medicin|farmac|cerott|termometr|kit/ },
  // letto e tessili
  { id: 'bed', label: 'Biancheria letto', words: /lenzuol|biancheri|copripiumin|piumon|federe|federa|copriletto|coprimaterass|materass|letto/ },
  { id: 'pillow', label: 'Cuscini', words: /cuscin|guancial|plaid|copert/ },
  { id: 'curtain', label: 'Tende', words: /tend|bastone|binario|zanzarier/ },
  { id: 'rug', label: 'Tappeti', words: /tappet|zerbin|passatoi/ },
  { id: 'shoe', label: 'Scarpe', words: /scarp|ciabatte da|pantofol|calzascarp/ },
  { id: 'hanger', label: 'Grucce', words: /grucc|appendiabit|attaccapann|stendin|vestit|armadio|cappell/ },
  // casa e decorazione
  { id: 'bulb', label: 'Luci', words: /lampadin|lampad|luce|luci|faretto|led|abat|plafonier|applique/ },
  { id: 'plant', label: 'Piante', words: /piant|vaso|vasi|fiori|fiore|orchide|cactus/ },
  { id: 'mirror', label: 'Specchi', words: /specchi/ },
  { id: 'frame', label: 'Quadri', words: /quadr|cornic|poster|stamp|foto|decor/ },
  { id: 'candle', label: 'Candele', words: /candel|profum|diffusor|incens/ },
  { id: 'clock', label: 'Orologi', words: /orolog|svegli|timer/ },
  { id: 'book', label: 'Libri', words: /libr|agend|quadern|cancelleri/ },
  { id: 'gift', label: 'Regali', words: /regal|bomboni|pacchett|festa|natal/ },
  { id: 'toy', label: 'Giochi', words: /gioc|giocattol|peluche|bambin|neonat/ },
  { id: 'pet', label: 'Animali', words: /\bcane\b|cani\b|gatt|cucci|lettier|guinzagl|croccant|animal/ },
  { id: 'basket', label: 'Contenitori', words: /cest|contenitor|scatol|organizer|portaogg|portadocc|box|valig/ },
  // elettronica e impianti
  { id: 'plug', label: 'Prese e cavi', words: /ciabatt|prolung|presa|prese\b|adattator|cav[oi]\b|caricator|multipresa/ },
  { id: 'tv', label: 'Elettronica', words: /\btv\b|televis|monitor|router|wifi|cass[ae]|speaker|computer|stampante|alexa|elettronic|console/ },
  { id: 'fan', label: 'Clima', words: /ventilat|condizionat|stufa|termosifon|deumidific|umidific|purificat|clima/ },
  { id: 'key', label: 'Chiavi e sicurezza', words: /chiav|serratur|cassaforte|lucchett|allarme|telecamer|campanell|citofon|rilevator/ },
  // lavori e giardino
  { id: 'tools', label: 'Attrezzi', words: /trapan|attrezz|cacciavit|martell|brugol|chiod|tasselli|vit[ei]\b|scala|metro|ganci/ },
  { id: 'paint', label: 'Pittura', words: /vernic|pennell|pittur|rull|smalt|stucc|colla|silicon/ },
  { id: 'garden', label: 'Giardino', words: /giardin|annaffi|tubo|terriccio|concim|semi\b|tosaerba|barbecue|bbq|ombrellon|balcon|terrazz/ },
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
export const SECTION_IDEAS = ['Cucina e tavola', 'Elettrodomestici', 'Bagno', 'Biancheria', 'Pulizia', 'Elettronica', 'Decorazioni', 'Giardino e balcone', 'Attrezzi'];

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
