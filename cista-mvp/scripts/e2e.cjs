/**
 * Test end-to-end dei flussi principali (Playwright, Chromium).
 *   npm run build && npm run e2e
 * Con i prodotti dei negozi accesi: VITE_REAL_PRODUCTS=1 sia per la build sia per il test.
 * Avvia `vite preview`, percorre demo → stendino → prodotto → prova nel 3D → scegli → lista → uscita verso il negozio,
 * poi disegna una stanza, ne cambia una quota, esporta la planimetria e controlla il layout su telefono.
 */
const { spawn } = require('node:child_process');
const { chromium } = require('playwright');

const PORT = 4179;
const BASE = `http://localhost:${PORT}/`;
const REAL = process.env.VITE_REAL_PRODUCTS === '1';
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`);
};

(async () => {
  const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 2500));
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
    // niente traffico verso i negozi durante il test
    await ctx.route(/amazon\.(es|it)|leroymerlin\.(es|it)|ikea\.com|awin1\.com/, (r) => r.fulfill({ status: 200, body: 'negozio (test)' }));
    const page = await ctx.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && !/favicon|fonts\.g/.test(m.text()) && errors.push(m.text()));

    // 1. home → demo
    await page.goto(BASE);
    await page.click('[data-testid="cta-demo"]');
    await page.waitForSelector('[data-testid="plan"]');
    await page.waitForTimeout(2500);
    check('La demo si apre con pianta e 3D', (await page.locator('[data-testid="view3d"] canvas').count()) === 1);

    if (REAL) {
    // 2. stendino → prodotti compatibili
    await page.locator('[data-testid="item-drying-rack"]').first().click({ force: true });
    await page.click('[data-testid="find-products"]');
    const okCards = page.locator('[data-testid="product-card"][data-status="ok"]');
    const nOk = await okCards.count();
    check('Il pannello mostra stendini compatibili', nOk >= 2, `${nOk} compatibili`);
    // il più simile è già abbinato nella demo: provo il primo non ancora abbinato
    const free = page.locator('[data-testid="product-card"][data-status="ok"]:not(.chosen)').first();
    const title = await free.locator('h4').innerText();
    const pid = await free.evaluate((el) => el.querySelector('[data-testid=product-detail-open]')?.textContent);
    // dopo «Prova nel 3D» l'ordine può cambiare: ritrovo la stessa scheda dal titolo
    const first = page.locator('[data-testid="product-card"]').filter({ hasText: pid.replace(' Dettagli ›', '') }).first();

    // 3. prova nel 3D e scegli
    await first.locator('[data-testid="try-3d"]').click();
    await first.locator('[data-testid="choose"]').click();
    const chosen = await page.evaluate(() => JSON.parse(localStorage.getItem('cista:events') || '[]').filter((e) => e.name === 'product_chosen').length);
    check('«Abbina» registra la scelta', chosen >= 1, title);

    // 4. lista acquisti
    await page.goto(BASE + '#lista');
    await page.waitForSelector('[data-testid="list-row"]');
    const total = await page.locator('[data-testid="list-total"]').innerText();
    check('La lista acquisti contiene il prodotto con il totale', (await page.locator('[data-testid="list-row"]').count()) >= 1 && /€|da verificare/.test(total), total);
    const nAll = await page.locator('[data-testid="list-item"]').count();
    check('La lista riepiloga tutti i mobili del modello, stanza per stanza', nAll > 10 && (await page.locator('[data-testid="list-room"]').count()) > 2, `${nAll} righe`);
    // segna un mobile come già acquistato e uno come già in casa
    const li = page.locator('[data-testid="list-item"]');
    const nb0 = Number(await page.locator('[data-testid="list-n-bought"]').innerText());
    const nh0 = Number(await page.locator('[data-testid="list-n-have"]').innerText());
    const rowA = li.filter({ hasText: 'KIVIK' });
    const rowB = li.filter({ hasText: 'VIHALS' });
    await rowA.locator('[data-testid="list-status"]').click();
    await page.locator('[data-testid="list-buy-bought"]').click();
    await rowB.locator('[data-testid="list-status"]').click();
    await page.locator('[data-testid="list-buy-have"]').click();
    const nb = Number(await page.locator('[data-testid="list-n-bought"]').innerText());
    const nh = Number(await page.locator('[data-testid="list-n-have"]').innerText());
    await page.click('[data-testid="list-filter-bought"]');
    const shownBought = await li.count();
    await page.click('[data-testid="list-filter-all"]');
    await rowA.locator('[data-testid="list-status"]').click();
    await page.locator('[data-testid="list-buy-todo"]').click();
    await rowB.locator('[data-testid="list-status"]').click();
    await page.locator('[data-testid="list-buy-todo"]').click();
    check('Nella lista si segna cosa è acquistato e cosa è già in casa', nb === nb0 + 1 && nh === nh0 + 1 && shownBought === nb, `acquistati ${nb}, in casa ${nh}, filtro ${shownBought}`);

    // 5. uscita verso il negozio tracciata
    const [popup] = await Promise.all([ctx.waitForEvent('page'), page.locator('[data-testid="list-row"] a').first().click()]);
    await popup.close();
    const outs = await page.evaluate(() => JSON.parse(localStorage.getItem('cista:events') || '[]').filter((e) => e.name === 'outbound_click'));
    check('Il clic verso il negozio è tracciato', outs.length >= 1, outs[0] ? `${outs[0].props.retailer}` : '');
    }
// nessun riferimento ai negozi nelle pagine
    if (!REAL) {
      const seen = [];
      for (const h of ['', '#lista', '#come-funziona', '#guadagni', '#privacy', '#demo', '#app', '#esplora', '#profilo']) {
        await page.goto(BASE + h);
        await page.waitForTimeout(500);
        const t = await page.locator('body').innerText();
        const hit = /IKEA|Leroy|Amazon|KIVIK|prodotti veri|mobili veri/i.exec(t);
        if (hit) seen.push(`${h || 'home'}: ${hit[0]}`);
      }
      check('Nessun prodotto o negozio reale nelle pagine', seen.length === 0, seen.join(', '));
      await page.goto(BASE + '#lista');
      const li = page.locator('[data-testid="list-item"]');
      const nb0 = Number(await page.locator('[data-testid="list-n-bought"]').innerText());
      await li.first().locator('[data-testid="list-status"]').click();
      await page.locator('[data-testid="list-buy-bought"]').click();
      check('Nella lista si segna cosa è acquistato', Number(await page.locator('[data-testid="list-n-bought"]').innerText()) === nb0 + 1 && (await li.count()) > 10, `${await li.count()} righe`);
    }
    // 6. editor: nuova stanza trascinando, area calcolata, quota modificata
    await page.evaluate(() => localStorage.removeItem('cista:project'));
    await page.goto(BASE + '#editor');
    await page.getByText('Disegna i muri a mano').click();
    await page.keyboard.press('s'); // scorciatoia: stanza rettangolare
    const plan = page.locator('[data-testid="plan"]');
    const box = await plan.boundingBox();
    await page.mouse.move(box.x + 200, box.y + 150);
    await page.mouse.down();
    await page.mouse.move(box.x + 420, box.y + 300, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    const st1 = await page.evaluate(() => JSON.parse(localStorage.getItem('cista:project') || 'null'));
    await page.waitForTimeout(600);
    const st = await page.evaluate(() => JSON.parse(localStorage.getItem('cista:project') || 'null'));
    check('Trascinando si crea una stanza chiusa con 4 muri', !!st && st.rooms.length === 1 && st.walls.length === 4, st ? `${st.walls.length} muri` : String(st1));
    const roomLabel = await page.locator('svg text').filter({ hasText: 'm²' }).first().textContent();
    check('La stanza ha la superficie calcolata', /\d+,\d m²/.test(roomLabel), roomLabel);
    // seleziona la stanza e modifica il lato superiore a 350 cm
    await page.mouse.click(box.x + 310, box.y + 225);
    const q = page.locator('[data-k="quote"]').first();
    await q.click({ force: true });
    await page.fill('#quote-input', '350');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(600);
    const st2 = await page.evaluate(() => JSON.parse(localStorage.getItem('cista:project') || 'null'));
    const xs = st2.nodes.map((n) => n.x);
    const ys = st2.nodes.map((n) => n.y);
    const spans = [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)].map((n) => Math.round(n - 10));
    check('Cambiando la quota il muro si sposta e la stanza resta rettangolare', spans.includes(350), `interno ${spans.join(' × ')} cm`);

    // 6b. terrazzo trascinato dalla facciata: lato casa aperto, tre ringhiere, pavimento da esterno
    await page.keyboard.press('Escape');
    await page.keyboard.press('e');
    await page.waitForTimeout(500);
    const fy = Math.max(0, ...(await page.evaluate(() => (JSON.parse(localStorage.getItem('cista:project') || 'null')?.nodes ?? []).map((n) => n.y))));
    await page.mouse.move(box.x + 230, box.y + 306);
    await page.mouse.down();
    await page.mouse.move(box.x + 390, box.y + 400, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(900);
    const tr = await page.evaluate(() => JSON.parse(localStorage.getItem('cista:project') || '{"rooms":[],"walls":[]}'));
    const terr = tr.rooms.find((r) => r.outdoor);
    const rails = tr.walls.filter((w) => w.rail);
    check('Terrazzo: stanza all’aperto con 3 ringhiere e pavimento da esterno', !!terr && rails.length === 3 && ['decking', 'outdoor-tiles'].includes(terr.floor) && rails.every((w) => w.height === 105), terr ? `${terr.outdoor}, ${rails.length} ringhiere, ${terr.floor}, facciata y ${fy}` : 'nessun terrazzo');
    await page.click('[data-testid=rail-glass]');
    await page.waitForTimeout(900);
    const tr2 = await page.evaluate(() => JSON.parse(localStorage.getItem('cista:project')));
    check('Terrazzo: la ringhiera diventa di vetro su tutto il bordo', tr2.walls.filter((w) => w.rail === 'glass').length === 3, tr2.walls.filter((w) => w.rail).map((w) => w.rail).join(','));
    await page.keyboard.press('Control+z');
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(400);

    // 7. esportazione della planimetria quotata
    await page.getByText('Esporta ▾').click();
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: 'Planimetria SVG' }).click()]);
    check('Esporta la planimetria quotata in SVG', /planimetria\.svg$/.test(dl.suggestedFilename()), dl.suggestedFilename());

    // 7b. avvio rapido: stanza dalle misure digitate, suggerimenti, prodotti che ci stanno, salvataggio visibile
    await page.evaluate(() => localStorage.removeItem('cista:project'));
    await page.goto(BASE + '#demo');
    await page.goto(BASE + '#editor');
    await page.fill('#start-w', '3,4 m');
    await page.fill('#start-d', '2800 mm');
    await page.click('[data-testid="start-room"]');
    const area = await page.locator('svg text').filter({ hasText: 'm²' }).first().textContent();
    check('Avvio rapido: stanza 340 × 280 cm da misure in m e mm', /9,5 m²/.test(area), area);
    await page.click('[data-testid="suggest-bed"]');
    await page.waitForSelector('[data-testid=cfg-view] canvas');
    const before0 = await page.locator('[data-testid^="item-"]').count();
    await page.click('[data-testid=cfg-preset-172]');
    await page.click('[data-testid=cfg-apply]');
    await page.waitForSelector('[data-testid=configurator]', { state: 'detached' });
    const bedN = await page.locator('[data-testid="item-bed"]').count();
    check('Stanza vuota → «+ Letto» → si configura → entra nella pianta', before0 === 0 && bedN === 1, `${before0} → ${bedN}`);
    await page.waitForTimeout(700);
    const saved = await page.locator('[data-testid="save-status"]').innerText();
    check('Lo stato del salvataggio è visibile', /Salvato alle \d\d:\d\d/.test(saved), saved);
    await page.keyboard.press('?');
    check('«?» apre le scorciatoie da tastiera', (await page.getByText('Scorciatoie da tastiera', { exact: true }).count()) === 1);
    await page.keyboard.press('Escape');

    // 7c. case di esempio: villa con tetto a padiglione e attico con tetto verde, senza conflitti d'uso
    for (const [route, kind, cover] of [['demo-villa', 'hip', 'coppi'], ['demo-attico', 'flat', 'verde']]) {
      await page.goto(BASE + '#' + route);
      await page.waitForSelector('[data-testid="view3d"] canvas', { timeout: 10000 });
      await page.click('[data-testid="tab-library"]', { timeout: 40000 }); // la villa in 3D è lenta con la GPU emulata
      await page.waitForTimeout(800);
      const kindOn = await page.locator(`[data-testid="roof-kind-${kind}"][aria-pressed="true"]`).count();
      const coverOn = await page.locator(`[data-testid="roof-cover-${cover}"][aria-pressed="true"]`).count();
      const usage = await page.locator('[data-testid="usage-menu"] summary').innerText();
      check(`Demo ${route}: si apre con il tetto (${kind}, ${cover}) e nessun conflitto d'uso`, kindOn === 1 && coverOn === 1 && /✓/.test(usage), `${kindOn}/${coverOn} · ${usage}`);
    }
    check('Strumento recinzione con i suoi tipi', (await page.locator('[data-testid="fence-kind"] option').count()) >= 4);

    if (REAL) {
    // 8. pagina «per misura»
    await page.goto(BASE + '#stendini-sotto-140');
    const seoCards = await page.locator('[data-testid="product-card"]').count();
    check('La pagina «stendini sotto i 140 cm» elenca prodotti', seoCards >= 5, `${seoCards} prodotti`);
    }
    // 9. telefono: niente scorrimento orizzontale della pagina
    const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
    for (const r of ['', '#lista', '#come-funziona', '#demo']) {
      await phone.goto(BASE + r);
      await phone.waitForTimeout(r === '#demo' ? 2500 : 500);
      const over = await phone.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      check(`Telefono ${r || 'home'}: nessuno scorrimento orizzontale`, over <= 1, `${over}px`);
    }
    await phone.close();

    // 10. app sul telefono: nuovo progetto, stanza, prodotti veri con modello 3D, render
    const m = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    m.on('pageerror', (e) => errors.push(e.message));
    // il render fotorealistico vero gira, ma con pochissimi campioni: qui la GPU è emulata
    await m.addInitScript(() => {
      window.__cistaPT = { samples: 2, maxPixels: 90000, maxMs: 60000 };
    });
    const ptWarn = [];
    m.on('console', (msg) => /path tracing non disponibile/.test(msg.text()) && ptWarn.push(msg.text()));
    if (REAL) {
    // dalla home del telefono: un mobile apre la sua scheda a tutto schermo, senza il menu del sito, e si torna indietro
    await m.goto(BASE + '#');
    await m.locator('[data-testid^=h-prod-]').first().click();
    await m.waitForSelector('[data-testid=product-detail]', { timeout: 8000 });
    const noOldNav = (await m.locator('header.top').count()) === 0;
    await m.click('[data-testid=pd-close]');
    await m.waitForTimeout(400);
    check('Telefono: dalla home la scheda prodotto si apre senza menu vecchio e si torna indietro', noOldNav && (await m.locator('[data-testid^=h-prod-]').count()) > 0, await m.evaluate(() => location.hash));
    }
    await m.goto(BASE + '#app');
    await m.evaluate(() => localStorage.removeItem('cista:project'));
    await m.reload();
    await m.click('[data-testid=m-new]');
    await m.fill('#start-w', '3,6 m');
    await m.fill('#start-d', '300');
    await m.click('[data-testid=start-room]');
    check('Telefono: il nuovo progetto apre l’editor a tutto schermo', (await m.locator('[data-testid=m-editor]').count()) === 1);
    // un mobile nuovo passa sempre dal configuratore prima di entrare in casa
    const addKind = async (pg, label, type) => {
      await pg.click('[data-testid=m-add]');
      await pg.fill('.m-searchbox input', label);
      await pg.click(`[data-testid=m-generic-${type}]`);
      await pg.waitForSelector('[data-testid=configurator]');
      await pg.click('[data-testid=cfg-apply]');
      await pg.waitForSelector('[data-testid=configurator]', { state: 'detached' });
      await pg.waitForTimeout(250);
    };
    if (!REAL) {
      const nItems = () => m.evaluate(() => JSON.parse(localStorage.getItem('cista:project') || '{"items":[]}').items.length);
      await m.click('[data-testid=m-add]');
      await m.fill('.m-searchbox input', 'letto');
      await m.click('[data-testid=m-generic-bed]');
      await m.waitForSelector('[data-testid=cfg-view] canvas');
      await m.waitForTimeout(700);
      const n0 = await nItems();
      await m.goBack();
      await m.waitForTimeout(400);
      const kept = (await m.locator('[data-testid=configurator]').count()) === 0 && (await m.locator('[data-testid=m-sheet-add]').count()) === 1;
      check('Telefono: dal catalogo si apre il configuratore; «indietro» torna al catalogo e la casa non cambia', n0 === 0 && kept && (await nItems()) === 0, `${n0} mobili`);
      await m.click('[data-testid=m-sheet-add] header button');
      await addKind(m, 'letto', 'bed');
      await addKind(m, 'comodino', 'nightstand');
      await addKind(m, 'scrivania', 'desk');
      await m.waitForTimeout(1000);
      const its = await m.evaluate(() => JSON.parse(localStorage.getItem('cista:project')).items.map((i) => i.type));
      check('Telefono: tre mobili configurati e posati', its.join() === 'bed,nightstand,desk', its.join());
      check('Telefono: ogni mobile trova un posto libero (nessuna sovrapposizione)', (await m.getByText('Si sovrappone').count()) === 0);
      await m.click('[data-testid=m-tab-list]');
      check('Telefono: la Lista si apre dentro il progetto, con la barra in basso', (await m.locator('[data-testid=m-list]').count()) === 1 && (await m.locator('.m-tabs').count()) === 1 && (await m.locator('header.top').count()) === 0);
    }
    if (REAL) {
    for (const id of ['ikea-it-20522046', 'ikea-it-50341148', 'ikea-it-s49416776']) {
      await m.click('[data-testid=m-add]');
      await m.click('[data-testid=m-tab-real]');
      await m.click('[data-testid=m-cat-all]');
      await m.click(`[data-testid=m-add-${id}]`);
      await m.waitForTimeout(200);
    }
    await m.waitForTimeout(1000);
    const ov = await m.evaluate(() => JSON.parse(localStorage.getItem('cista:project')).items.length);
    check('Telefono: tre prodotti veri aggiunti dal catalogo', ov === 3, `${ov} mobili`);
    const warn = await m.locator('.m-warn').count();
    check('Telefono: il terzo mobile trova un posto libero (nessuna sovrapposizione)', warn === 0);
    // la Lista è una scheda del progetto: barra in basso presente, i prodotti del catalogo sono già da comprare
    await m.click('[data-testid=m-tab-list]');
    const inApp = (await m.locator('[data-testid=m-list]').count()) === 1 && (await m.locator('.m-tabs').count()) === 1 && (await m.locator('header.top').count()) === 0;
    const todo = await m.locator('[data-testid=list-n-todo]').innerText();
    const rows = await m.locator('[data-testid=m-list] [data-testid=list-row]').count();
    check('Telefono: la Lista si apre dentro il progetto, con la barra in basso', inApp, `da comprare ${todo}, ${rows} prodotti`);
    check('Telefono: i prodotti aggiunti dal catalogo sono nella lista da comprare', todo === '3' && rows >= 2, `${todo} / ${rows}`);
    const matched = await m.locator('[data-testid=list-match-n]').innerText().catch(() => '');
    check('Telefono: la Lista conta i mobili abbinati a un prodotto vero', /^3 su 3$/.test(matched.trim()) && (await m.locator('[data-testid=list-match-open]').count()) === 0, matched);
    // scheda prodotto: dalla lista si apre il dettaglio con il modello 3D, e si torna alla lista
    await m.locator('[data-testid=m-list] [data-testid=list-row-open]').first().click();
    const pdList = await m.waitForSelector('[data-testid=product-detail] canvas', { timeout: 8000 }).then(() => true, () => false);
    await m.click('[data-testid=pd-close]');
    check('Telefono: dalla Lista si apre la scheda del prodotto, con il modello 3D', pdList && (await m.locator('[data-testid=product-detail]').count()) === 0 && (await m.locator('[data-testid=m-list]').count()) === 1);
    }
    await m.goBack();
    await m.waitForTimeout(300);
    check('Telefono: «indietro» dalla Lista torna alla casa, senza uscire dal progetto', (await m.locator('[data-testid=m-editor]').count()) === 1 && (await m.locator('[data-testid=m-list]').count()) === 0);
    await m.click('[data-testid=m-add]');
    await m.goBack();
    await m.waitForTimeout(300);
    check('Telefono: «indietro» chiude il foglio aperto', (await m.locator('[data-testid=m-sheet-add]').count()) === 0 && (await m.locator('[data-testid=m-editor]').count()) === 1);
    if (REAL) {
    // dal catalogo: «Dettagli» apre la scheda; il suo pulsante principale aggiunge il mobile
    const nBefore = await m.evaluate(() => JSON.parse(localStorage.getItem('cista:project')).items.length);
    await m.click('[data-testid=m-add]');
    await m.click('[data-testid=m-tab-real]');
    await m.click('[data-testid=m-cat-all]');
    await m.click('[data-testid=m-detail-ikea-it-20522046]');
    await m.waitForSelector('[data-testid=product-detail]', { timeout: 8000 });
    const hasDims = (await m.locator('[data-testid=product-detail] .pd-dims').count()) === 1;
    await m.click('[data-testid=pd-pick]');
    await m.waitForTimeout(600);
    const nAfter = await m.evaluate(() => JSON.parse(localStorage.getItem('cista:project')).items.length);
    check('Telefono: dal catalogo la scheda prodotto mostra le misure e aggiunge il mobile', hasDims && nAfter === nBefore + 1 && (await m.locator('[data-testid=product-detail]').count()) === 0, `${nBefore} → ${nAfter}`);
    // anello del mobile selezionato: «Info» apre la scheda con il giudizio su dove sta
    const info = await m.locator('[data-testid=m-info]').count();
    if (info) await m.click('[data-testid=m-info]');
    const fitShown = info > 0 && (await m.waitForSelector('[data-testid=pd-fit]', { timeout: 8000 }).then(() => true, () => false));
    if (info) await m.click('[data-testid=pd-close]');
    check('Telefono: dal mobile nella casa si apre la scheda, con il giudizio «ci sta»', fitShown);
    await m.click('[data-testid=m-delete]');
    await m.waitForTimeout(400);
    }
    // agganci intelligenti: la TV aggiunta va sul mobile TV, alla sua altezza
    for (const [t, l] of [['tv-unit', 'Mobile TV'], ['tv', 'Televisore']]) {
      await addKind(m, l, t);
    }
    await m.waitForTimeout(700);
    const hp = JSON.parse(await m.evaluate(() => localStorage.getItem('cista:project')));
    const tvIt = hp.items.find((i) => i.type === 'tv');
    const unitIt = hp.items.find((i) => i.type === 'tv-unit');
    check('Telefono: la TV si appoggia sul mobile TV, centrata e alla sua altezza', tvIt?.on === unitIt?.id && tvIt.z === unitIt.h && Math.hypot(tvIt.x - unitIt.x, tvIt.y - unitIt.y) < unitIt.d / 2, `z ${tvIt?.z}`);
    await m.click('[data-testid=m-delete]');
    const ub = await m.locator('[data-testid=item-tv-unit]').first().boundingBox();
    await m.touchscreen.tap(ub.x + ub.width / 2, ub.y + ub.height / 2);
    await m.click('[data-testid=m-delete]');
    await m.waitForTimeout(1200);
    await m.locator('[data-testid=item-desk], [data-testid^=item-]').last().click({ force: true }).catch(() => null);
    check('Telefono: la barra del mobile selezionato ne mostra il nome', (REAL ? /LAGKAPTEN/ : /Scrivania/).test(await m.locator('[data-testid=m-selbar]').innerText()));
    await m.click('[data-testid=m-lock]');
    check('Telefono: «Blocca» lo blocca e lo dice', /Bloccato/.test(await m.locator('[data-testid=m-move]').innerText()));
    await m.click('[data-testid=m-lock]');
    const proj = () => m.evaluate(() => JSON.parse(localStorage.getItem('cista:project')));
    if (REAL) {
    // mobile abbinato: c'è «Info» e non «Abbina» né «Sostituisci»; dalla scheda si cambia prodotto tra i simili
    const before = (await proj()).items.at(-1);
    const ring = { info: await m.locator('[data-testid=m-info]').count(), match: await m.locator('[data-testid=m-products]').count(), repl: await m.locator('[data-testid=m-replace]').count() };
    await m.click('[data-testid=m-info]');
    await m.waitForSelector('[data-testid=pd-similar]', { timeout: 8000 }).catch(() => null);
    const nSim = await m.locator('[data-testid=pd-similar-item]').count();
    if (nSim) {
      await m.locator('[data-testid=pd-similar-item]').first().click();
      await m.click('[data-testid=pd-match]');
    }
    await m.waitForTimeout(700);
    const afterP = await proj();
    const after = afterP.items.find((i) => i.id === before.id);
    check('Telefono: mobile abbinato con solo «Info»; dalla scheda si abbina un prodotto simile al suo posto', ring.info === 1 && ring.match === 0 && ring.repl === 0 && nSim > 0 && after && after.productId !== before.productId && after.chosen && afterP.items.length === 3, `${JSON.stringify(ring)}, ${nSim} simili`);
    }
    if (!REAL) {
      // mobile componibile: vani scelti uno per uno, al posto della scrivania
      await m.click('[data-testid=m-delete]');
      await m.click('[data-testid=m-add]');
      await m.fill('.m-searchbox input', 'cassettiera');
      await m.click('[data-testid=m-generic-dresser]');
      await m.waitForSelector('[data-testid=configurator]');
      await m.click('[data-testid=cfg-tab-vani]');
      await m.click('[data-testid=cfg-cell-0-0]');
      await m.click('[data-testid=cfg-split]');
      await m.click('[data-testid=cfg-kind-open]');
      await m.click('[data-testid=cfg-apply]');
      await m.waitForTimeout(700);
      const now = (await proj()).items.at(-1);
      const c0 = now?.config?.modules?.[0]?.cells ?? [];
      check('Telefono: mobile contenitore con il vano diviso, sopra a giorno e sotto cassetti', now?.type === 'dresser' && c0.length === 2 && c0[0].k === 'open' && c0[1].k === 'drawers', `${now?.type} ${c0.map((c) => c.k).join('+')}`);
    }
    // niente spunta verde: muovere la vista chiude l'anello
    const noDone = (await m.locator('[data-testid=m-done]').count()) === 0;
    const rb = await m.locator('polygon[data-k=room]').first().boundingBox();
    await m.mouse.move(rb.x + 14, rb.y + rb.height - 14);
    await m.mouse.down();
    await m.mouse.move(rb.x + 60, rb.y + rb.height - 40, { steps: 6 });
    await m.mouse.up();
    await m.waitForTimeout(300);
    check('Telefono: senza spunta verde, spostando la vista l’anello si chiude', noDone && !(await m.locator('[data-testid=m-ring]').count()));
    // stanza: pavimento e pittura dall'anello di azioni
    await m.locator('polygon[data-k=room]').first().click({ position: { x: 12, y: 12 } });
    await m.waitForSelector('[data-testid=m-floor]', { timeout: 3000 }).catch(() => null);
    await m.click('[data-testid=m-floor]');
    await m.click('[data-testid=m-floor-marble]');
    await m.click('[data-testid=m-sheet-floor] .m-sheet-close, [data-testid=m-sheet-floor] header button').catch(() => null);
    await m.waitForTimeout(400);
    check('Telefono: toccando il pavimento non c’è la pittura delle pareti', !(await m.$('[data-testid=m-paint]')));
    // pittura: si tocca il muro, poi «tutta la stanza»
    await m.click('[data-testid=m-sheet-floor] header button').catch(() => null);
    await m.waitForTimeout(300);
    const wb = await m.locator('rect[data-k=wall]').first().boundingBox();
    await m.touchscreen.tap(wb.x + wb.width / 2, wb.y + wb.height / 2);
    await m.waitForSelector('[data-testid=m-wall-paint]', { timeout: 3000 }).catch(() => null);
    check('Telefono: sulla parete non c’è più il pulsante del lato', !(await m.$('[data-testid=m-wall-side]')));
    await m.click('[data-testid=m-wall-paint]');
    await m.click('[data-testid=wall-paint-d98e6c]');
    await m.waitForTimeout(400);
    const one = (await proj()).rooms[0];
    await m.click('[data-testid=wall-scope-room]');
    await m.click('[data-testid=wall-paint-6d8566]');
    await m.waitForTimeout(700);
    const room = (await proj()).rooms[0];
    check('Telefono: colore solo su una parete, poi su tutta la stanza', !!one.wallFaces && !one.wallColor && room.floor === 'marble' && room.wallColor === '#6d8566' && !room.wallFaces, `${room.floor} ${room.wallColor}`);
    await m.click('[data-testid=m-sheet-wallpaint] header button').catch(() => null);
    await m.waitForTimeout(300);
    // piani: se ne aggiunge uno sopra e si torna al piano terra
    await m.click('[data-testid=m-levels]');
    await m.click('[data-testid=m-level-add]');
    await m.waitForTimeout(700);
    const lv = await proj();
    check('Telefono: «Piano sopra» aggiunge un piano con il perimetro', lv.levels?.length === 2 && lv.level === 1 && lv.walls.length >= 4 && lv.items.length === 0);
    await m.click('[data-testid=m-levels]');
    await m.click('[data-testid=m-level-0]');
    await m.waitForTimeout(700);
    check('Telefono: tornando al piano terra i mobili ci sono ancora', (await proj()).items.length === 3);
    await m.click('[data-testid=m-3d]');
    await m.waitForTimeout(1500);
    await m.click('[data-testid=m-night]');
    check('Telefono: «Sera» accende le luci della casa', (await m.locator('[data-testid=m-night]').getAttribute('aria-pressed')) === 'true');
    await m.click('[data-testid=m-night]');
    await m.click('[data-testid=m-render]');
    // si sceglie la foto: la prima stanza proposta (foto ad altezza d'occhi)
    check('Telefono: «Render» propone la foto della stanza', (await m.locator('[data-testid^=m-render-room-]').count()) >= 1);
    await m.click('[data-testid=m-render-level-draft]');
    check('Telefono: il render si può fare in Bozza, HD o 4K', (await m.locator('[data-testid^=m-render-level-]').count()) === 3 && (await m.getAttribute('[data-testid=m-render-level-draft]', 'aria-checked')) === 'true');
    await m.locator('[data-testid^=m-render-room-]').first().click();
    const pill = await m.waitForSelector('[data-testid=render-pill]', { timeout: 8000 }).then(() => true, () => false);
    check('Telefono: il render parte in background (pastiglia con avanzamento)', pill);
    const closable = await m.locator('[data-testid=render-started-close]').count();
    if (closable) await m.click('[data-testid=render-started-close]');
    check('Telefono: l’avviso «Render avviato» si chiude subito', closable === 1 && (await m.locator('[data-testid=render-started]').count()) === 0);
    // mentre il render lavora l'app resta usabile: si apre il catalogo
    await m.click('[data-testid=m-add]');
    await m.fill('.m-searchbox input', 'divano');
    const usable = await m.locator('[data-testid=m-generic-sofa]').isVisible();
    check('Telefono: durante il render si continua a lavorare', usable);
    const ready = await m.waitForSelector('[data-testid=render-open]', { timeout: 120000 }).then(() => true, () => false);
    if (ready) await m.click('[data-testid=render-open]');
    const rendered = ready && (await m.waitForSelector('[data-testid=render-dialog] img', { timeout: 10000 }).then(() => true, () => false));
    check('Telefono: il render fotorealistico (path tracing) è pronto e si apre', rendered && ptWarn.length === 0, ptWarn.join(' '));
    await m.goto(BASE + '#render');
    const shots = await m.waitForSelector('[data-testid=render-shot]', { timeout: 8000 }).then(() => m.locator('[data-testid=render-shot]').count(), () => 0);
    check('Telefono: «I miei render» conserva il render nella galleria', shots >= 1, `${shots} render`);
    // un render si può anche annullare
    await m.goto(BASE + '#editor');
    await m.click('[data-testid=m-3d]');
    await m.waitForTimeout(1000);
    await m.click('[data-testid=m-render]');
    await m.click('[data-testid=m-render-view]');
    await m.waitForSelector('[data-testid=render-cancel]', { timeout: 8000 }).catch(() => null);
    await m.click('[data-testid=render-cancel]').catch(() => null);
    await m.waitForTimeout(500);
    check('Telefono: «Annulla render» ferma il render', (await m.locator('[data-testid=render-pill]').count()) === 0 && (await m.locator('[data-testid=render-ready]').count()) === 0);
    await m.close();

    if (REAL) {
    // 11. laboratorio modelli: il modello ha le misure del sito
    const lab = await browser.newPage({ viewport: { width: 390, height: 844 } });
    lab.on('pageerror', (e) => errors.push(e.message));
    await lab.goto(BASE + '#modelli');
    await lab.click('[data-testid=lab-ikea-it-80275887]');
    const md = await lab.locator('[data-testid=lab-model-dims]').innerText();
    check('Laboratorio: il KALLAX del modello misura 77 × 39 × 147', /77\s+39\s+147/.test(md.replace(/\s+/g, ' ')), md.replace(/\s+/g, ' '));
    check('Laboratorio: il controllo automatico della scheda è superato', /Controllo automatico superato/.test(await lab.locator('[data-testid=lab-check]').innerText()));
    await lab.click('[data-testid=lab-view-front]');
    // confronto con una foto: un'immagine qualsiasi sopra il modello, con la trasparenza regolabile
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    await lab.setInputFiles('[data-testid=lab-photo-input]', { name: 'foto.png', mimeType: 'image/png', buffer: png });
    check('Laboratorio: «Confronta con una foto» mette la foto sopra il modello', await lab.locator('[data-testid=lab-photo]').isVisible());
    await lab.close();
    }
    // 12. spazio d'uso, budget e condivisione della lista, stanza a L, planimetria → 3D
    const n = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    n.setDefaultTimeout(10000);
    n.on('pageerror', (e) => errors.push(e.message));
    await n.goto(BASE + '#app');
    await n.evaluate(() => localStorage.clear());
    await n.goto(BASE + '#demo');
    await n.waitForSelector('[data-testid=m-usage]');
    await n.click('[data-testid=m-usage]');
    const uRows = await n.locator('[data-testid=usage-row]').count();
    check('Telefono: «Ci sta davvero?» elenca ciò che non si usa bene', uRows >= 1, `${uRows} avvisi`);
    await n.locator('[data-testid=usage-row]').first().click();
    check('Telefono: toccando l’avviso si seleziona il mobile e la barra spiega quanto manca', /Mancano \d+ cm/.test(await n.locator('[data-testid=m-item-issue]').innerText()));
    await n.click('[data-testid=m-tab-list]');
    const euros = (t) => Number(t.replace(/[^\d,]/g, '').replace(',', '.')) || 0;
    await n.fill('[data-testid=list-budget-total]', '5000');
    await n.press('[data-testid=list-budget-total]', 'Enter');
    const left0 = euros(await n.locator('[data-testid=list-budget-left]').innerText());
    // il televisore è «già in casa»: lo rimetto tra quelli da comprare e gli scrivo un prezzo
    const tvRow = n.locator('[data-testid=list-item]').filter({ hasText: 'Televisore' });
    await tvRow.locator('[data-testid=list-status]').click();
    await n.locator('[data-testid=list-buy-todo]').click();
    await tvRow.locator('[data-testid=list-edit]').click();
    await n.fill('[data-testid=list-price]', '500');
    await n.press('[data-testid=list-price]', 'Enter');
    await n.fill('[data-testid=list-note]', 'aspetto i saldi');
    await n.press('[data-testid=list-note]', 'Enter');
    await n.waitForTimeout(200);
    const left = await n.locator('[data-testid=list-budget-left]').innerText();
    check('Lista: budget e prezzo scritto a mano → quanto resta', Math.abs(euros(left) - (left0 - 500)) < 1, `${left} (prima ${left0})`);
    check('Lista: il mobile con prezzo scritto a mano è tra quelli da comprare', (await n.locator('[data-testid=list-row-own]').count()) === 1);
    // sezioni libere: oggetti che non stanno nella casa (bicchieri, piatti…)
    const left1 = euros(await n.locator('[data-testid=list-budget-left]').innerText());
    await n.click('[data-testid=list-section-new]');
    await n.fill('[data-testid=list-section-name]', 'Cucina e tavola');
    await n.click('[data-testid=list-section-create]');
    const xAdd = n.locator('[data-testid=list-x-add]');
    await xAdd.fill('Calici da vino');
    await xAdd.press('Enter');
    await xAdd.fill('Piatti piani');
    await xAdd.press('Enter');
    const calici = n.locator('[data-testid=list-extra]').filter({ hasText: 'Calici' });
    await calici.locator('[data-testid=list-x-edit]').click();
    await calici.locator('[data-testid=list-x-qty]').fill('6');
    await calici.locator('[data-testid=list-x-qty]').press('Enter');
    await calici.locator('[data-testid=list-x-price]').fill('5');
    await calici.locator('[data-testid=list-x-price]').press('Enter');
    await calici.locator('[data-testid=list-x-shop]').fill('Mercato');
    await calici.locator('[data-testid=list-x-shop]').press('Enter');
    const gridAuto = await calici.locator('[data-testid=list-x-icon-grid]').count();
    await calici.locator('[data-testid=list-x-icon-choose]').click();
    await calici.locator('[data-testid=list-x-icon-plant]').click();
    const picked = await calici.locator('.l-pic').getAttribute('data-icon');
    await calici.locator('[data-testid=list-x-icon-auto]').click();
    check('Lista: icona «Auto» senza griglia, «Scegli» apre la griglia', gridAuto === 0 && picked === 'plant' && (await calici.locator('.l-pic').getAttribute('data-icon')) === 'wine' && (await calici.locator('[data-testid=list-x-icon-grid]').count()) === 0, picked);
    await calici.getByText('Fatto').click();
    const piatti = n.locator('[data-testid=list-extra]').filter({ hasText: 'Piatti' });
    await piatti.locator('[data-testid=list-x-status]').click();
    // la tendina dello stato è tutta visibile anche sull'ultimo oggetto della sezione
    const menuOk = await n.evaluate(() => [...document.querySelectorAll('.l-state-menu button')].every((b) => { const r = b.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && b.contains(e); }));
    check('Lista: la tendina dello stato non viene tagliata dalla sezione', menuOk);
    await n.locator('[data-testid=list-x-buy-have]').click();
    await n.waitForTimeout(200);
    const left2 = euros(await n.locator('[data-testid=list-budget-left]').innerText());
    const icons = await n.locator('[data-testid=list-extra] .l-pic').evaluateAll((e) => e.map((x) => x.dataset.icon).join(','));
    check('Lista: sezione libera con oggetti fuori dalla casa, icona dal nome e prezzo nel totale', icons === 'wine,plate' && Math.abs(left1 - 30 - left2) < 1 && (await n.locator('[data-testid=list-row-extra]').count()) === 1, `${icons} · ${left1} → ${left2}`);
    await n.evaluate(() => {
      delete Navigator.prototype.share;
      window.__copied = '';
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => (window.__copied = t) } });
    });
    await n.click('[data-testid=list-share]');
    await n.waitForTimeout(400);
    const shared = await n.evaluate(() => window.__copied);
    const v = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    v.on('pageerror', (e) => errors.push(e.message));
    await v.goto(shared);
    await v.waitForSelector('[data-testid=list-shared]');
    check('Lista condivisa: si apre in sola lettura con budget e note', /aspetto i saldi/.test(await v.locator('body').innerText()) && /Calici da vino/.test(await v.locator('[data-testid=list-extras]').innerText()) && (await v.locator('[data-testid=list-x-add]').count()) === 0 && (await v.locator('[data-testid=list-buy-bought]').count()) === 0);
    check('Lista condivisa: non finisce tra i progetti di chi la apre', (await v.evaluate(() => localStorage.getItem('cista:project'))) === null);
    await v.close();
    // porta: si tocca nella pianta, si cambia tipo, finitura e verso
    await n.goto(BASE + '#demo');
    await n.waitForTimeout(1200);
    const dBox = await (await n.$('[data-testid=opening-door]')).boundingBox();
    await n.mouse.click(dBox.x + dBox.width / 2, dBox.y + dBox.height / 2);
    await n.waitForTimeout(300);
    await n.click('[data-testid=m-edit]');
    await n.click('[data-testid=opening-v-pocket]');
    await n.click('[data-testid=opening-s-noce]');
    await n.click('[data-testid=opening-flip-hinge]');
    const od = {
      title: await n.textContent('[data-testid=opening-styler] >> xpath=../div/h3').catch(() => ''),
      noce: await n.getAttribute('[data-testid=opening-s-noce]', 'aria-checked'),
      pocket: await n.getAttribute('[data-testid=opening-v-pocket]', 'aria-checked'),
    };
    check('Telefono: porta toccata e trasformata in scomparsa, noce', /scomparsa/.test(od.title || '') && od.noce === 'true' && od.pocket === 'true', JSON.stringify(od));
    // categoria illuminazione nei mobili generici
    await n.goto(BASE + '#demo');
    await n.reload();
    await n.waitForTimeout(1000);
    await n.click('[data-testid=m-add]');
    await n.click('text=Illuminazione');
    const lamps = await n.locator('text=Lampadario a sospensione').count() + await n.locator('text=Applique').count() + await n.locator('text=Plafoniera').count();
    check('Telefono: categoria Illuminazione con lampadario, applique e plafoniera', lamps >= 3, `${lamps}`);
    await n.click('[data-testid=m-cat-back]');
    await n.click('[data-testid=m-group-0]');
    const noOut = await n.locator('[data-testid=m-generic-umbrella], [data-testid=m-generic-out-sofa]').count();
    await n.click('[data-testid=m-sheet-add] header button');
    const tabs = await n.locator('nav.m-tabs > *').allInnerTexts();
    await n.click('[data-testid=m-outdoor]');
    const realTab = await n.locator('[data-testid=m-tab-real]').count();
    const outCats = await n.locator('.m-cats .m-cat, .m-cats button').count();
    await n.click('text=Ombra e luce');
    const umb = await n.locator('[data-testid=m-generic-umbrella]').count();
    check('Telefono: barra Casa · Interni · Esterni · Costruzione · Lista; Esterni solo con mobili da fuori', tabs.map((t) => t.trim()).join('|') === 'Casa|Interni|Esterni|Costruzione|Lista' && realTab === (REAL ? 1 : 0) && outCats === 8 && umb === 1 && noOut === 0, `${tabs.join('|')} · scheda negozi ${realTab}, ${outCats} sottogruppi, ombrellone ${umb}, negli interni ${noOut}`);
    await n.click('[data-testid=m-sheet-outdoor] header button');
    await n.click('[data-testid=m-build]');
    const tools = await n.locator('[data-testid=m-tool-wall], [data-testid=m-tool-terrace], [data-testid=m-tool-roof], [data-testid=m-tool-garden], [data-testid=m-tool-fence]').count();
    check('Telefono: Costruzione con muri e strutture esterne (terrazzo, giardino, tetto, recinzione)', tools === 5, `${tools}`);
    await n.click('[data-testid=m-sheet-build] header button');
    // cucina a moduli: dal lavello in poi si affiancano da soli, e la lavatrice del catalogo entra nella base
    {
      const items = () => n.evaluate(() => JSON.parse(localStorage.getItem('cista:project')).items);
      const put = async (id, word) => {
        await n.click('[data-testid=m-add]');
        await n.fill('.m-searchbox input', word);
        await n.click(`[data-testid=m-generic-${id}]`);
        await n.waitForSelector('[data-testid=configurator]');
        await n.click('[data-testid=cfg-apply]');
        await n.waitForSelector('[data-testid=configurator]', { state: 'detached' });
        await n.waitForTimeout(800);
      };
      await n.goto(BASE + '#app');
      await n.evaluate(() => localStorage.clear());
      await n.reload();
      await n.click('[data-testid=m-new]');
      await n.fill('#start-w', '420');
      await n.fill('#start-d', '360');
      await n.click('[data-testid=start-room]');
      await n.waitForTimeout(600);
      await put('k-corner', 'angolo');
      await n.click('[data-testid=m-run]');
      for (const id of ['k-sink', 'k-washer', 'k-doors']) {
        await n.click(`[data-testid=run-${id}]`);
        await n.waitForTimeout(250);
      }
      await n.click('[data-testid=m-sheet-run] header button');
      await n.waitForTimeout(800);
      const k = await items();
      const row = k.slice(-3).every((i) => i.rot === k[0].rot || k.some((o) => o !== k[0] && o.type === 'kitchen-corner'));
      check('Telefono: «Affianca un modulo» compone la cucina partendo dall’angolo', k.length >= 4 && k[0].type === 'kitchen-corner' && row && (await n.locator('.m-warn').count()) === 0, `${k.length} moduli`);
      await put('washing-machine', 'lavatrice');
      const k2 = await items();
      const inside = k2.filter((i) => i.config?.modules?.some((c) => c.cells.some((x) => x.k === 'washer'))).length;
      check('Telefono: la lavatrice aggiunta con una base selezionata entra sotto il piano', k2.length === k.length && inside === 2, `${k2.length} mobili, ${inside} lavatrici nel bancone`);
      await n.click('[data-testid=m-add]');
      const byType = await n.locator('[data-testid^=m-group-]').count();
      await n.click('[data-testid=by-room]');
      const byRoom = await n.locator('[data-testid^=m-group-]').count();
      await n.click('[data-testid=by-type]');
      await n.click('[data-testid=m-sheet-add] header button');
      check('Telefono: catalogo per tipo o per stanza', byType === 12 && byRoom === 8, `${byType} tipi, ${byRoom} stanze`);
    }
    // stanza a L
    await n.goto(BASE + '#app');
    await n.evaluate(() => localStorage.clear());
    await n.reload();
    await n.click('[data-testid=m-new]');
    await n.click('[data-testid=start-shape-L]');
    await n.fill('#start-w', '500');
    await n.fill('#start-d', '420');
    await n.click('[data-testid=start-room]');
    await n.waitForTimeout(800);
    const lp = await n.evaluate(() => JSON.parse(localStorage.getItem('cista:project')));
    check('Telefono: stanza a L già pronta (6 muri)', lp?.walls.length === 6, `${lp?.walls.length} muri`);
    // app: Home, Progetti, Esplora, Profilo con la barra in basso; più progetti sul dispositivo
    await n.goto(BASE + '#app');
    await n.waitForSelector('[data-testid=m-open-saved]');
    await n.locator('[data-testid^=h-tpl-]').first().click();
    await n.waitForSelector('[data-testid=m-editor]');
    await n.waitForTimeout(800);
    await n.goto(BASE + '#progetti');
    await n.waitForSelector('[data-testid=project-card]');
    const nProj = await n.locator('[data-testid=project-card]').count();
    await n.locator('[data-testid=project-more]').first().click();
    await n.click('[data-testid=project-duplicate]');
    const nDup = await n.locator('[data-testid=project-card]').count();
    await n.locator('[data-testid=project-card]').filter({ hasText: 'copia' }).locator('[data-testid=project-more]').click();
    await n.click('[data-testid=project-delete]');
    await n.click('[data-testid=project-delete]');
    const nDel = await n.locator('[data-testid=project-card]').count();
    // riapro il progetto con la stanza a L dall'elenco
    await n.locator('[data-testid=project-card]').filter({ hasNotText: 'copia' }).last().locator('[data-testid=project-open]').click();
    await n.waitForSelector('[data-testid=m-editor]');
    const openedWalls = await n.evaluate(() => JSON.parse(localStorage.getItem('cista:project'))?.walls.length);
    check('App: più progetti salvati, duplica, elimina e riapri dall’elenco', nProj === 2 && nDup === 3 && nDel === 2 && openedWalls === 6, `${nProj} → ${nDup} → ${nDel}, muri ${openedWalls}`);
    await n.goto(BASE + '#esplora');
    await n.waitForSelector('[data-testid=explore-item]');
    const count = async () => (REAL ? Number((await n.locator('[data-testid=explore-count]').innerText()).replace(/\D/g, '')) : n.locator('[data-testid=explore-item]').count());
    const nExAll = await count();
    await n.fill('[data-testid=explore-search]', REAL ? 'divano' : 'comodino');
    const nSofa = await count();
    await n.click('[data-testid=ab-profilo]');
    await n.fill('[data-testid=profile-name]', 'Giulia');
    await n.press('[data-testid=profile-name]', 'Enter');
    await n.click('[data-testid=ab-home]');
    const hi = await n.locator('.h-hi').innerText();
    check('App: Esplora cerca tra i mobili, il Profilo ricorda il nome', nExAll > (REAL ? 50 : 5) && nSofa > 0 && nSofa < nExAll && /Giulia/.test(hi), `${nExAll} → ${nSofa} · ${hi}`);
    // planimetria disegnata al volo: casa 600 × 400 px con un tramezzo e una porta
    const planPng = await n.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = 760;
      c.height = 560;
      const x = c.getContext('2d');
      x.fillStyle = '#fff';
      x.fillRect(0, 0, 760, 560);
      x.fillStyle = '#222';
      for (const [a, b, w, h] of [[80, 80, 600, 15], [80, 465, 600, 15], [80, 80, 15, 400], [665, 80, 15, 400], [378, 95, 5, 220], [378, 360, 5, 105], [95, 270, 283, 5]]) x.fillRect(a, b, w, h);
      x.font = 'bold 14px sans-serif';
      x.fillText('SOGGIORNO', 450, 250);
      return c.toDataURL('image/png').split(',')[1];
    });
    // la planimetria è il primo passo di un progetto nuovo
    await n.goto(BASE + '#app');
    await n.evaluate(() => localStorage.clear());
    await n.reload();
    await n.click('[data-testid=m-new]');
    await n.click('[data-testid=start-plan]');
    await n.setInputFiles('[data-testid=plan-file]', { name: 'pianta.png', mimeType: 'image/png', buffer: Buffer.from(planPng, "base64") });
    await n.waitForSelector('[data-testid=plan-found]', { timeout: 15000 });
    const found = await n.locator('[data-testid=plan-found]').innerText();
    check('Planimetria: muri, stanze e porta riconosciuti nel browser', /3 stanze/.test(found) && /[1-9]\d* apertur[ae]/.test(found), found);
    await n.fill('[data-testid=plan-width]', '12');
    await n.click('[data-testid=plan-create]');
    await n.waitForFunction(() => JSON.parse(localStorage.getItem('cista:project') || 'null')?.rooms?.length > 0, null, { timeout: 8000 }).catch(() => {});
    const pp = await n.evaluate(() => JSON.parse(localStorage.getItem('cista:project')));
    const pxs = pp.nodes.map((q) => q.x);
    const wid = Math.max(...pxs) - Math.min(...pxs) + 30;
    check('Planimetria: il modello 3D è in scala con la larghezza scritta', pp.rooms.length === 3 && Math.abs(wid - 1200) < 25 && (await n.locator('[data-testid=view3d] canvas').count()) === 1, `${Math.round(wid)} cm`);
    await n.close();

    // configuratore del mobile: misure, forma, un solo «Applica»
    const cf = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    cf.setDefaultTimeout(15000);
    cf.on('pageerror', (e) => errors.push(e.message));
    await cf.goto(BASE + '#demo');
    await cf.waitForSelector('[data-testid="plan"]');
    await cf.locator('[data-testid="item-sofa-chaise"]').first().click({ force: true });
    await cf.click('[data-testid=configure]');
    await cf.waitForSelector('[data-testid=cfg-view] canvas');
    if (REAL) check('Configuratore: un prodotto vero si può personalizzare solo scollegandolo', (await cf.locator('[data-testid=cfg-arm-round]').count()) === 0 && (await cf.locator('[data-testid=cfg-unlink]').count()) === 1);
    if (REAL) await cf.click('[data-testid=cfg-unlink]');
    await cf.click('[data-testid=cfg-tab-forma]');
    await cf.click('[data-testid=cfg-arm-round]');
    await cf.click('[data-testid=cfg-legs-metal]');
    await cf.click('[data-testid=cfg-tab-misure]');
    await cf.fill('[data-testid=cfg-w]', '260');
    await cf.locator('[data-testid=cfg-w]').press('Enter');
    check('Configuratore: dice se il mobile ci sta mentre lo cambi', /Ci sta|Non ci sta/.test(await cf.locator('[data-testid=cfg-fit]').innerText()));
    await cf.click('[data-testid=cfg-apply]');
    await cf.waitForSelector('[data-testid=configurator]', { state: 'detached' });
    await cf.locator('[data-testid=item-sofa-chaise]').first().click({ force: true });
    await cf.click('[data-testid=configure]');
    const cw = await cf.locator('[data-testid=cfg-w]').inputValue();
    const arm = await cf.locator('[data-testid=cfg-arm-round]').getAttribute('aria-pressed').catch(() => null) ?? await cf.locator('[data-testid=cfg-arm-round]').getAttribute('aria-checked');
    check('Configuratore: «Applica» salva misure e forma', cw === '260' && arm === 'true', `${cw} cm, ${arm}`);
    // dal divano normale si passa alla chaise a sinistra, senza cambiare mobile
    await cf.click('[data-testid=cfg-chaise-none]');
    const plain = (await cf.locator('[data-testid=cfg-chaiseD]').count()) === 0;
    await cf.click('[data-testid=cfg-chaise-left]');
    check('Configuratore: chaise longue sì, no e da che lato', plain && (await cf.locator('[data-testid=cfg-chaiseD]').count()) === 1 && (await cf.getAttribute('[data-testid=cfg-chaise-left]', 'aria-pressed')) === 'true');
    // i campioni di colore sono cerchi perfetti
    await cf.click('[data-testid=cfg-tab-materiali]');
    const sw = await cf.locator('.cfg-sw.round button:not(.wide)').evaluateAll((e) => e.map((x) => x.getBoundingClientRect()).map((b) => [b.width, b.height]));
    check('Configuratore: i colori sono tondi, non ovali', sw.length > 3 && sw.every(([w, h]) => Math.abs(w - h) < 0.6), `${sw.length} colori, ${sw[0]}`);
    await cf.close();

    check('Nessun errore JavaScript', errors.length === 0, errors.slice(0, 3).join(' | '));
  } catch (e) {
    check('Esecuzione', false, e.message);
  } finally {
    await browser.close();
    server.kill();
  }
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} controlli superati`);
  process.exit(failed ? 1 : 0);
})();
