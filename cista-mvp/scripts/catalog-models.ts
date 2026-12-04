/**
 * Modelli 3D in serie per il catalogo, a partire dalle FOTO VERE dei negozi (feed di affiliazione / API).
 *
 * Per ogni prodotto con foto e misure, e senza modello 3D, prepara la cartella che usa la catena «foto → modello»
 * (scripts/photo2model.ts) e, solo se richiesto, la lancia. I modelli generati entrano nel catalogo come
 * «da verificare» finché una persona non li approva confrontandoli con le foto.
 *
 *   npm run catalog:models                     # resoconto: quanti prodotti, quante foto, spesa massima (gratis)
 *   npm run catalog:models -- --prepare        # scarica le foto e scrive le schede in products/<id>/ (gratis)
 *   npm run catalog:models -- --enable --max 20 --budget 30
 *                                              # genera fino a 20 modelli senza superare 30 $ in tutto (API di Claude, A PAGAMENTO)
 *   npm run catalog:models -- --queue          # modelli generati ancora da verificare
 *   npm run catalog:models -- --approve <productId> --by "Nome"   # approva un modello dopo il controllo
 *
 * Le foto scaricate servono solo a costruire il modello e non vanno nel repository (vedi .gitignore):
 * l'uso delle foto è quello concesso dal programma di affiliazione del negozio.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import type { Product } from '../src/model/types';
import { photosOf } from '../src/model/catalog';
import type { ProductModel } from '../src/model3d/spec';

const PER_PRODUCT_USD = Number(process.env.PHOTO2MODEL_BUDGET_USD || 3);
const MAX_PHOTOS = 4;
const MODELS_DIR = 'src/data/models';

const arg = (k: string) => {
  const i = process.argv.indexOf(k);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const has = (k: string) => process.argv.includes(k);

/** prodotti hanno già un modello: quelli fatti a mano in productModels.ts e quelli generati in src/data/models */
function modelled(): Set<string> {
  const ids = new Set<string>();
  const hand = fs.readFileSync('src/data/productModels.ts', 'utf8');
  for (const m of hand.matchAll(/productId:\s*'([^']+)'/g)) ids.add(m[1]);
  if (fs.existsSync(MODELS_DIR)) for (const f of fs.readdirSync(MODELS_DIR)) if (f.endsWith('.json')) ids.add(f.replace(/\.json$/, ''));
  return ids;
}

export function candidates(products: Product[], done: Set<string>): Product[] {
  return products.filter((p) => p.w && p.d && p.h && p.dimsConfidence >= 0.8 && photosOf(p).length > 0 && !done.has(p.id));
}

const folderOf = (p: Product) => path.join('products', p.id);

async function prepare(p: Product): Promise<number> {
  const dir = folderOf(p);
  fs.mkdirSync(dir, { recursive: true });
  const sheet = { productId: p.id, title: p.title, brand: p.retailer, w: p.w, d: p.d, h: p.h, notes: [p.color && `colore: ${p.color}`, p.dimsText].filter(Boolean).join(' · ').slice(0, 400) };
  fs.writeFileSync(path.join(dir, 'scheda.json'), JSON.stringify(sheet, null, 1) + '\n');
  let n = 0;
  for (const [i, url] of photosOf(p).slice(0, MAX_PHOTOS).entries()) {
    const ext = (url.match(/\.(jpe?g|png|webp)(?:\?|$)/i)?.[1] ?? 'jpg').toLowerCase().replace('jpeg', 'jpg');
    const file = path.join(dir, `foto-${i + 1}.${ext}`);
    if (fs.existsSync(file)) {
      n++;
      continue;
    }
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > 4.5e6) throw new Error('foto troppo grande');
      fs.writeFileSync(file, buf);
      n++;
    } catch (e) {
      console.log(`  ${p.id}: foto ${i + 1} non scaricata (${e instanceof Error ? e.message : e})`);
    }
  }
  return n;
}

const spentOf = (p: Product) => {
  const f = path.join(folderOf(p), 'resoconto.json');
  return fs.existsSync(f) ? Number(JSON.parse(fs.readFileSync(f, 'utf8')).spent_usd) || 0 : 0;
};

function queue() {
  if (!fs.existsSync(MODELS_DIR)) return console.log('Nessun modello generato.');
  const todo = fs
    .readdirSync(MODELS_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(fs.readFileSync(path.join(MODELS_DIR, f), 'utf8')) as ProductModel)
    .filter((m) => m.pipeline && !m.reviewed);
  console.log(todo.length ? `${todo.length} modelli da verificare:` : 'Nessun modello da verificare.');
  for (const m of todo) console.log(`  ${m.productId} · corrispondenza ${Math.round((m.pipeline?.confidence ?? 0) * 100)} %${m.notes ? ` · ${m.notes}` : ''}`);
  if (todo.length) console.log('Controllo: products/<id>/confronto-*.png accanto alle foto, poi --approve <id> --by "Nome".');
}

function approve(id: string, by: string) {
  const f = path.join(MODELS_DIR, `${id}.json`);
  if (!fs.existsSync(f)) throw new Error(`nessun modello generato per ${id}`);
  const m = JSON.parse(fs.readFileSync(f, 'utf8')) as ProductModel;
  m.reviewed = { by, at: new Date().toISOString().slice(0, 10) };
  fs.writeFileSync(f, JSON.stringify(m, null, 1) + '\n');
  console.log(`${id}: approvato da ${by}. Nel sito diventa «Modello 3D fedele» al prossimo build.`);
}

async function main() {
  if (has('--queue')) return queue();
  const ap = arg('--approve');
  if (ap) return approve(ap, arg('--by') || 'revisore');

  const products = JSON.parse(fs.readFileSync('data/seed-products.json', 'utf8')) as Product[];
  const done = modelled();
  const withPhotos = products.filter((p) => photosOf(p).length > 0).length;
  const list = candidates(products, done);
  const byCat = list.reduce<Record<string, number>>((a, p) => ((a[p.category] = (a[p.category] ?? 0) + 1), a), {});
  console.log(`Catalogo: ${products.length} prodotti · ${withPhotos} con foto del negozio · ${done.size} con modello 3D.`);
  console.log(`Da modellare (foto + misure affidabili, nessun modello): ${list.length}`, byCat);

  if (!has('--prepare') && !has('--enable')) {
    console.log(`Spesa massima se li generi tutti: ${(list.length * PER_PRODUCT_USD).toFixed(0)} $ (${PER_PRODUCT_USD} $ al massimo per prodotto).`);
    if (!withPhotos) console.log('Nessun prodotto ha ancora foto: importa prima un feed (npm run import:awin, poi npm run seed).');
    return;
  }
  const max = Number(arg('--max')) || list.length;
  const budget = Number(arg('--budget')) || 0;
  if (has('--enable') && !budget) throw new Error('Con --enable indica un tetto di spesa totale: --budget <dollari>.');
  let spent = 0;
  let made = 0;
  for (const p of list.slice(0, max)) {
    const n = await prepare(p);
    if (!n) continue;
    if (!has('--enable')) {
      console.log(`  ${p.id}: ${n} foto pronte in ${folderOf(p)}`);
      continue;
    }
    if (spent + PER_PRODUCT_USD > budget) {
      console.log(`Tetto di spesa: ${spent.toFixed(2)} $ usati su ${budget} $, mi fermo.`);
      break;
    }
    console.log(`\n${p.id} · ${p.title} (${n} foto)`);
    const r = spawnSync('npx', ['tsx', 'scripts/photo2model.ts', '--enable', folderOf(p)], { stdio: 'inherit', env: process.env });
    spent += spentOf(p);
    if (r.status === 0) made++;
  }
  if (has('--enable')) console.log(`\n${made} modelli generati, spesa stimata ${spent.toFixed(2)} $. Ora: npm run catalog:models -- --queue`);
}

if (process.argv[1]?.includes('catalog-models'))
  main().catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
