# Prodotti → modelli 3D

> **Principio dell'app.** La casa è arredata con mobili generici, e nel 3D si vede sempre un modello fatto da noi.
> A ogni mobile si può abbinare il prodotto vero più simile (`src/model/similar.ts`: misure, poi caratteristiche come la
> chaise, poi prezzo). Quando lo si abbina, il nostro modello prende le misure e il colore del prodotto. Le foto e i testi
> del negozio si mostrano solo così come sono, con il link al negozio. Non li usiamo per generare modelli: le licenze
> standard di affiliazione non lo permettono. La Lista mostra quanti mobili sono abbinati e quali restano da abbinare.

Una cartella per prodotto. È il formato standard d'ingresso della catena «foto → modello 3D»
(`scripts/photo2model.ts`): oggi la si riempie a mano, domani la riempie il flusso di arrivo dei prodotti (feed del
negozio o modulo del partner).

```
products/<cartella>/
  scheda.json        productId, title, brand, w, d, h (cm, ingombro ufficiale), notes
  01-fronte.jpg      2–6 foto: fronte, lato, 3/4, dettagli (gambe, maniglie, interno)
  02-lato.jpg
  03-tre-quarti.jpg
```

Regole per foto utili:
- almeno una foto di fronte e una di lato, con il mobile intero e poco grandangolo;
- una foto con ante e cassetti aperti, se il mobile ne ha;
- foto del produttore o scattate da noi; mai foto prese senza permesso da siti terzi.

## Come funziona

1. **Lettura**: Claude guarda foto e scheda e sceglie la famiglia del mobile (cubi, libreria, cassettiera, divano,
   scrivania, letto) con i suoi parametri, oppure lo descrive a «pezzi liberi».
2. **Controllo automatico** (`src/model3d/validate.ts`): l'ingombro del modello deve essere identico a quello della
   scheda, nessun pezzo sospeso nel vuoto, valori plausibili. Gli errori tornano a Claude per la correzione.
3. **Confronto**: il laboratorio disegna il modello da fronte, lato e 3/4; Claude confronta i disegni con le foto,
   elenca le differenze e corregge. Si ripete finché la corrispondenza è ≥ 90 % (o finiscono i giri).
4. **Uscita**: `src/data/models/<productId>.json`, che entra nel catalogo al build successivo, e nella cartella
   i disegni `confronto-*.png` con il `resoconto.json`, per il controllo umano finale.

L'ingombro non viene mai stimato dalle foto: arriva dalla scheda ed è garantito dal montaggio del modello.
Le foto servono solo per com'è fatto dentro quell'ingombro.

## Comandi

```bash
# solo disegni e controllo di una scheda scritta a mano (gratis, nessuna chiamata)
npm run model:photo -- --render-only products/esempio-sedia products/esempio-sedia/spec-prova.json

# catena completa (API Claude, a pagamento: limite PHOTO2MODEL_BUDGET_USD, predefinito 3 $ per prodotto)
ANTHROPIC_API_KEY=... npm run model:photo -- --enable products/<cartella> --rounds 2
```

Controllo umano: laboratorio (`#modelli`) → inquadratura «Fronte»/«Lato» → «Confronta con una foto»:
la foto si sovrappone al modello con trasparenza regolabile.

## Prodotti senza modello approvato: il metodo a livelli

Finché un prodotto non ha un modello approvato (sopra), l'app lo disegna con `productModel()`
(`src/model3d/productLook.ts`). Il risultato è fedele quanto le informazioni che abbiamo, e ogni livello si aggiunge al precedente.

1. **Misure.** Vengono sempre dalla scheda del negozio, anche quelle scritte nel testo (per esempio «chaise 163 cm»).
   Il test `tests/productLook.test.ts` controlla che *ogni* prodotto del catalogo dia un modello valido alle sue misure.
2. **Colore e materiale.** Si leggono in automatico dal nome della variante, senza lavoro a mano.
   - Il tessuto: «Kelinge grigio-turchese» diventa tessuto chiaro tinto `#4a7577`.
   - Il legno: «mordente marrone chiaro» diventa teak; «rovere/nero» diventa rovere con dettagli in metallo nero.
   - La pelle: «Murum nero» diventa pelle tinta di nero.
   - Il vetro: «…/vetro» diventa un piano di vetro.

   Per un colore o un tessuto nuovo si aggiunge una riga alle tabelle `COLORS`, `WOODS` o `FABRICS`.
3. **Struttura.** Si legge in automatico dal nome: «con 6 cassetti», «a 3 ante», «5 ripiani», «4 scomparti», «2 ante e 2 cassetti».
   Il nome cambia solo come è diviso il mobile, mai le sue misure. Per esempio:
   - MALM 160 cm con 6 cassetti diventa due colonne da tre cassetti;
   - un armadio «2 ante e 2 cassetti» ha le ante sopra e i cassetti sotto.
4. **Forma.** Si scrive una *scheda forma* per **linea di prodotto** (KIVIK, GLOSTAD…) e vale per tutte le varianti e le misure della linea.
   Le scelte sono poche: braccioli (forma, larghezza), cuscini (numero, spessore), chaise (sotto il bracciolo o no), gambe (tipo, altezza).

Schede presenti: KIVIK (dalla foto ufficiale), MALM, BILLY, KALLAX e LACK.
Le ultime quattro descrivono la forma nota e caratteristica della linea e vanno confrontate con le foto ufficiali, come indica il loro `source`.

### Come aggiungere una linea (circa 10 minuti, nessun costo)

1. Aprire le foto ufficiali della linea sul sito del negozio, a mano. Niente scraping.
2. Scrivere in `SHAPE_SHEETS` una scheda con `line`, `retailer`, `categories` e `source`, dove `source` dice quali foto sono state viste.
3. Mettere nella funzione (`sofa: (m) => …`) solo ciò che si vede davvero nelle foto. Ciò che il negozio non dichiara (per esempio la larghezza dei braccioli) va calcolato in proporzione alle misure vere e marcato come stima nel commento.
4. Controllare con la vista prodotto («Forma della linea …» nel cartellino) e far girare `npx vitest run tests/productLook.test.ts`.

Quando poi arriva un modello approvato dalla catena foto → modello, questo prende il posto del metodo a livelli.
