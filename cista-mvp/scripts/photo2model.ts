/**
 * Catena «foto → modello 3D» — FUORI LINEA, SPENTA DI DEFAULT, A PAGAMENTO (API Claude).
 *
 * Ingresso: una cartella per prodotto, con la scheda e le foto:
 *
 *   products/<cartella>/scheda.json   { "productId", "title", "brand", "w", "d", "h", "notes"? }
 *   products/<cartella>/*.jpg|png|webp  foto del prodotto (fronte, lato, 3/4, dettagli: 2–6 foto)
 *
 * Passi:
 *   1. LETTURA  — il modello guarda foto + scheda e sceglie la famiglia (libreria, divano, …) e i parametri,
 *                 oppure «pezzi liberi». L'ingombro L × P × A NON lo stima: viene dalla scheda ed è garantito dal montaggio.
 *   2. CONTROLLO — validateSpec: ingombro identico al prodotto, niente pezzi sospesi, valori plausibili.
 *                 Gli errori tornano al modello perché li corregga (max 2 volte).
 *   3. CONFRONTO — il laboratorio disegna il modello dalle stesse inquadrature delle foto (fronte, lato, 3/4);
 *                 il modello confronta disegni e foto, elenca le differenze e corregge la scheda.
 *                 Si ripete finché il punteggio è ≥ 0,9 o finiscono i giri (--rounds, predefinito 2).
 *   4. USCITA   — src/data/models/<productId>.json (entra nel catalogo al prossimo build) e, nella cartella del prodotto,
 *                 i disegni di confronto e il resoconto, per il controllo umano finale.
 *
 *   ANTHROPIC_API_KEY=... npm run model:photo -- --enable products/kallax [--rounds 2]
 *   npm run model:photo -- --render-only products/kallax spec.json     (solo i disegni, nessuna chiamata a pagamento)
 *
 * Costo: limite di spesa in PHOTO2MODEL_BUDGET_USD (predefinito 3 $ per prodotto); lo script si ferma prima di superarlo.
 */
import fs from 'node:fs';
import path from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import { createRequire } from 'node:module';
import { createServer } from 'vite';
import { validateSpec } from '../src/model3d/validate';
import { MODEL_SPEC_SCHEMA } from '../src/model3d/specSchema';
import type { ModelSpec, ProductModel } from '../src/model3d/spec';

const MODEL = process.env.PHOTO2MODEL_MODEL || 'claude-opus-5-5';
// $ per milione di token (input, output, lettura cache) — aggiornare se cambia il listino
const PRICE = { in: 4, out: 20, cacheRead: 0.2 };
const BUDGET = Number(process.env.PHOTO2MODEL_BUDGET_USD || 3);
const VIEWS = ['front', 'side', '3q'] as const;

type Sheet = { productId: string; title: string; brand?: string; w: number; d: number; h: number; notes?: string };
type Answer = { observations: string[]; spec: ModelSpec; uncertain: string[]; confidence: number };

const SYSTEM = `Sei un modellatore 3D di mobili. Ricevi la scheda di un prodotto vero (con le misure di ingombro ufficiali) e le sue foto,
e descrivi il mobile con una «scheda costruttiva» che un programma trasforma in modello 3D.

Regole:
- L'ingombro (larghezza × profondità × altezza) è quello della scheda prodotto ed è garantito dal programma: non stimarlo, usalo come riferimento.
- Ricava le misure interne in proporzione all'ingombro noto: conta vani, ripiani, cassetti, ante, cuscini, gambe; misura le proporzioni
  nelle foto (es. «la seduta è a circa metà dell'altezza dei braccioli» → cm), tenendo conto della prospettiva.
- Scegli la famiglia che descrive meglio il mobile; usa «custom» (pezzi liberi) solo se nessuna famiglia va bene.
  Con «custom» i pezzi devono toccarsi (niente parti sospese) e l'insieme deve misurare l'ingombro della scheda.
- Fronte del mobile = lato che si usa (ante, cassetti, seduta). In «custom» x cresce verso destra guardando il fronte, y verso il fronte, z verso l'alto.
- Materiali: scegli i più vicini fra quelli disponibili.
- Precisione prima di tutto: ciò che non si vede o non si capisce va in «uncertain», non inventato.
- Testi in italiano.`;

function images(dir: string) {
  const files = fs
    .readdirSync(dir)
    .filter((f) => /\.(jpe?g|png|webp)$/i.test(f) && !f.startsWith('confronto-'))
    .sort()
    .slice(0, 6);
  return files.map((f) => {
    const buf = fs.readFileSync(path.join(dir, f));
    if (buf.length > 4.5e6) throw new Error(`${f}: foto troppo grande (> 4,5 MB), ridurla prima`);
    const ext = f.split('.').pop()!.toLowerCase();
    const media_type: 'image/png' | 'image/webp' | 'image/jpeg' = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
    return { name: f, block: { type: 'image' as const, source: { type: 'base64' as const, media_type, data: buf.toString('base64') } } };
  });
}

/** disegna la scheda dalle inquadrature fisse del laboratorio (vite + Chromium senza schermo) */
async function renderViews(spec: ModelSpec, sheet: Sheet, outDir: string): Promise<string[]> {
  // Playwright è installato a livello di sistema (non è una dipendenza del progetto): lo si carica come fa scripts/e2e.cjs
  type Page = { addInitScript(fn: (a: unknown) => void, a: unknown): Promise<void>; goto(u: string): Promise<unknown>; waitForSelector(s: string): Promise<unknown>; waitForTimeout(ms: number): Promise<void>; locator(s: string): { screenshot(o: { path: string }): Promise<unknown> }; close(): Promise<void> };
  type Browser = { newPage(o: unknown): Promise<Page>; close(): Promise<void> };
  const { chromium } = createRequire(import.meta.url)('playwright') as { chromium: { launch(o: unknown): Promise<Browser> } };
  const server = await createServer({ server: { port: 0 }, logLevel: 'error' });
  await server.listen();
  const url = server.resolvedUrls!.local[0];
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const out: string[] = [];
  try {
    for (const view of VIEWS) {
      const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
      await page.addInitScript((ext: unknown) => void ((window as unknown as { __cistaLabSpec: unknown }).__cistaLabSpec = ext), {
        spec,
        dims: { w: sheet.w, d: sheet.d, h: sheet.h },
        title: sheet.title,
        view,
        quotes: false,
      });
      await page.goto(url + '#modelli');
      await page.waitForSelector('[data-testid=lab-view] canvas');
      await page.waitForTimeout(2500);
      const file = path.join(outDir, `confronto-${view}.png`);
      await page.locator('[data-testid=lab-view]').screenshot({ path: file });
      out.push(file);
      await page.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
  return out;
}

async function main() {
  const args = process.argv.slice(2);
  const dir = args.find((a) => !a.startsWith('--'));
  if (!dir || !fs.existsSync(path.join(dir, 'scheda.json'))) {
    console.error('Indica la cartella del prodotto con scheda.json e le foto (vedi in cima al file).');
    process.exit(1);
  }
  const sheet = JSON.parse(fs.readFileSync(path.join(dir, 'scheda.json'), 'utf8')) as Sheet;
  const dims = { w: sheet.w, d: sheet.d, h: sheet.h };

  if (args.includes('--render-only')) {
    const specFile = args.filter((a) => !a.startsWith('--'))[1];
    const spec = JSON.parse(fs.readFileSync(specFile, 'utf8')) as ModelSpec;
    const c = validateSpec(spec, dims);
    console.log(c.errors.length ? `✗ ${c.errors.join('\n✗ ')}` : '✓ controllo superato', c.warnings.length ? `\n! ${c.warnings.join('\n! ')}` : '');
    console.log((await renderViews(spec, sheet, dir)).join('\n'));
    return;
  }
  if (!args.includes('--enable')) {
    console.log('Catena foto → modello spenta. Aggiungi --enable (e ANTHROPIC_API_KEY): usa l’API di Claude, a pagamento.');
    return;
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error('Manca ANTHROPIC_API_KEY.');
    process.exit(1);
  }
  const rounds = Number(args[args.indexOf('--rounds') + 1]) || 2;
  const photos = images(dir);
  if (!photos.length) {
    console.error('Nessuna foto nella cartella.');
    process.exit(1);
  }
  const client = new Anthropic();
  let spent = 0;

  type Msg = Anthropic.Beta.Messages.BetaMessageParam;
  const ask = async (messages: Msg[]): Promise<{ answer: Answer; raw: string }> => {
    if (spent >= BUDGET) throw new Error(`limite di spesa raggiunto (${spent.toFixed(2)} $ di ${BUDGET} $)`);
    const msg = await client.beta.messages
      .stream({
        model: MODEL,
        max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        thinking: { type: 'adaptive' },
        system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
        output_config: { effort: 'high', format: { type: 'json_schema', schema: MODEL_SPEC_SCHEMA as unknown as Record<string, unknown> } },
        messages,
      })
      .finalMessage();
    const u = msg.usage;
    spent += ((u.input_tokens ?? 0) * PRICE.in + (u.output_tokens ?? 0) * PRICE.out + (u.cache_read_input_tokens ?? 0) * PRICE.cacheRead + (u.cache_creation_input_tokens ?? 0) * PRICE.in * 1.25) / 1e6;
    if (msg.stop_reason === 'refusal') throw new Error('il modello ha rifiutato la richiesta');
    if (msg.stop_reason === 'max_tokens') throw new Error('risposta troncata (max_tokens)');
    const block = msg.content.find((b) => b.type === 'text');
    if (!block || block.type !== 'text') throw new Error('risposta senza testo');
    return { answer: JSON.parse(block.text) as Answer, raw: block.text };
  };

  const sheetText = `Scheda prodotto:
- ${sheet.title}${sheet.brand ? ` (${sheet.brand})` : ''}
- ingombro ufficiale: larghezza ${sheet.w} cm × profondità ${sheet.d} cm × altezza ${sheet.h} cm
${sheet.notes ? `- note: ${sheet.notes}\n` : ''}Foto allegate: ${photos.map((p) => p.name).join(', ')}.`;

  // 1 + 2: lettura delle foto, con le correzioni chieste dal controllo automatico
  const conv: Msg[] = [{ role: 'user', content: [...photos.map((p) => p.block), { type: 'text', text: `${sheetText}\n\nScrivi la scheda costruttiva.` }] }];
  let { answer, raw } = await ask(conv);
  for (let k = 0; k < 2; k++) {
    const c = validateSpec(answer.spec, dims);
    if (!c.errors.length) break;
    console.log(`controllo: ${c.errors.join(' · ')} → correzione`);
    conv.push({ role: 'assistant', content: raw }, { role: 'user', content: `Il controllo automatico ha trovato questi errori, correggili:\n- ${c.errors.join('\n- ')}` });
    ({ answer, raw } = await ask(conv));
  }
  let check = validateSpec(answer.spec, dims);
  if (check.errors.length) throw new Error(`scheda ancora sbagliata: ${check.errors.join(' · ')}`);

  // 3: confronto disegni ↔ foto
  const history: { round: number; confidence: number; differences: string[] }[] = [{ round: 0, confidence: answer.confidence, differences: answer.uncertain }];
  for (let r = 1; r <= rounds && answer.confidence < 0.9; r++) {
    const renders = await renderViews(answer.spec, sheet, dir);
    const { answer: next } = await ask([
      {
        role: 'user',
        content: [
          ...photos.map((p) => p.block),
          ...renders.map((f) => ({ type: 'image' as const, source: { type: 'base64' as const, media_type: 'image/png' as const, data: fs.readFileSync(f).toString('base64') } })),
          {
            type: 'text',
            text: `${sheetText}

Le ultime ${renders.length} immagini sono il modello 3D attuale disegnato da fronte, lato e 3/4 (sfondo grigio).
Scheda attuale:
${JSON.stringify(answer.spec, null, 1)}

Confronta modello e foto pezzo per pezzo (numero e proporzioni di vani, ante, cassetti, cuscini, gambe, spessori, materiali).
In «observations» elenca le differenze trovate; restituisci la scheda corretta e in «confidence» quanto il modello corretto corrisponde alle foto.`,
          },
        ],
      },
    ]);
    const c = validateSpec(next.spec, dims);
    if (c.errors.length) {
      console.log(`giro ${r}: la correzione non passa il controllo (${c.errors.join(' · ')}), tengo la scheda precedente`);
      break;
    }
    history.push({ round: r, confidence: next.confidence, differences: next.observations });
    console.log(`giro ${r}: corrispondenza ${Math.round(next.confidence * 100)} %`);
    answer = next;
    check = c;
  }

  // 4: uscita
  await renderViews(answer.spec, sheet, dir);
  const model: ProductModel & { pipeline: unknown } = {
    productId: sheet.productId,
    spec: answer.spec,
    notes: answer.uncertain.length ? `Da controllare: ${answer.uncertain.join('; ')}` : undefined,
    pipeline: { from: 'foto', photos: photos.map((p) => p.name), model: MODEL, at: new Date().toISOString(), confidence: answer.confidence, warnings: check.warnings, history },
  };
  fs.mkdirSync('src/data/models', { recursive: true });
  const out = `src/data/models/${sheet.productId}.json`;
  fs.writeFileSync(out, JSON.stringify(model, null, 1) + '\n');
  fs.writeFileSync(path.join(dir, 'resoconto.json'), JSON.stringify({ ...model, spent_usd: Number(spent.toFixed(3)) }, null, 1) + '\n');
  console.log(`\n${out} scritto · corrispondenza ${Math.round(answer.confidence * 100)} % · spesa stimata ${spent.toFixed(2)} $`);
  console.log(`Controllo umano: apri ${dir}/confronto-*.png accanto alle foto, oppure il laboratorio (#modelli → «Confronta con una foto»).`);
}

main().catch((e) => {
  if (e instanceof Anthropic.AuthenticationError) console.error('Chiave API non valida.');
  else if (e instanceof Anthropic.APIError) console.error(`Errore API ${e.status}: ${e.message}`);
  else console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
