# Prodotti → modelli 3D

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
