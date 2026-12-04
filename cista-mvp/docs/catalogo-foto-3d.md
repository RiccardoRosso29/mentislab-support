# Catalogo: foto vere e modelli 3D

## Da dove vengono le foto

Le foto dei prodotti si usano solo attraverso i canali in cui il negozio ne concede l'uso. Niente copie dai siti, niente scraping.

| Fonte | Cosa dà | Cosa serve | Script |
|---|---|---|---|
| Feed Awin (Leroy Merlin IT/ES e altri negozi del network) | prodotti, prezzi, misure nel testo, fino a 6 foto per prodotto | account publisher Awin, approvazione del negozio, chiave dei feed | `npm run import:awin` |
| Amazon Creators API | prodotti, prezzi, foto, dimensioni | account Affiliazione Amazon con accesso alla Creators API | `npm run import:amazon` (da completare quando c'è l'accesso) |
| CSV fornito da un negozio o da un produttore | ciò che il negozio fornisce, colonna `images` con link separati da «\|» | permesso scritto all'uso delle foto | `npm run import:csv -- file.csv` |

IKEA non ha in Italia un programma di affiliazione né un feed pubblico. Per le sue foto serve un accordo diretto; finché non c'è, la scheda dice di guardarle sul sito del negozio.

Dopo l'importazione: `npm run seed` unisce i prodotti al catalogo del sito.

Nel sito le foto sono caricate dai link del negozio (non le ospitiamo noi). Nell'anteprima pubblicata su claude.ai le immagini esterne sono bloccate: le foto si vedono solo sul sito vero.

## Modelli 3D dai prodotti con foto

```
npm run catalog:models                       # quanti prodotti, spesa massima (gratis)
npm run catalog:models -- --prepare          # scarica foto e schede in products/<id>/ (gratis)
npm run catalog:models -- --enable --max 20 --budget 30   # genera, a pagamento (API di Claude)
npm run catalog:models -- --queue            # modelli da verificare
npm run catalog:models -- --approve <id> --by "Nome"
```

Ogni modello ha l'ingombro esatto della scheda del negozio: la catena `scripts/photo2model.ts` sceglie solo la forma interna (vani, ante, cassetti, gambe), poi confronta i disegni con le foto. Nel sito un modello generato si presenta come «Modello 3D dalle foto, da verificare». Diventa «Modello 3D fedele» solo quando una persona lo approva.

Le foto scaricate restano fuori dal repository (`.gitignore`).
