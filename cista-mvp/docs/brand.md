# CiSta — identità di marca (Italia)

## Il nome
**CiSta** si legge «ci sta», l'espressione che usiamo davanti a un mobile e a una parete: *ci sta o non ci sta?*
È la domanda a cui l'app risponde, in italiano corrente. Si scrive sempre **CiSta** (C e S maiuscole, attaccato).
Non tradurlo e non spiegarlo con un gioco di parole: il nome si capisce da solo.

## La promessa
> Mobili che ci stanno. Al centimetro.

Varianti per i titoli:
- «Arreda casa solo con mobili che ci stanno davvero.»
- «Prima le misure, poi il carrello.»
- «Non scoprirlo quando il corriere è già andato via.»

Cosa promettiamo (e cosa no):
- ✔ Misure vere, motivi in centimetri, prodotti reali di negozi italiani.
- ✔ Gratis, senza registrazione, il progetto resta nel browser.
- ✘ Niente «render da sogno» o «AI che arreda per te»: non è il nostro mestiere e non lo diciamo.

## Stile «costruisci la tua casa» (da dicembre 2026)
L'app si usa come un gioco di costruzione: una casa delle bambole sul prato, sotto il cielo, che si arreda con le mani.
Il gioco rende il processo leggero; i numeri restano veri. **Ispirazione di genere, identità nostra**: nessun elemento,
icona, colore-firma o interfaccia presi da giochi esistenti.

| Token | Chiaro | Scuro | Ruolo |
|---|---|---|---|
| `--bg` | #FFFDF7 | navy | Fondo dei fogli. |
| `--sheet` | #EEF7FF | navy più chiaro | Fondo dell'app (cielo). |
| `--ink` | #23304A | chiaro | Testo, contorni morbidi. |
| `--accent` blu cielo | #2F8CFF | — | Scelte attive (segmenti, vista selezionata). |
| `--brand` giallo metro | #FFC83A | — | Azione principale (Render, Aggiungi), segnalino sopra il mobile selezionato. |
| `--ok` / `--no` | #2FAE58 / #F0524F | — | **Solo** esito: ci sta / non ci sta; pedana verde o rossa sotto il mobile. |
| `--grass`, `--sky-1/2` | — | — | Prato e cielo della scena 3D e delle miniature. |

Forme: pulsanti a pillola che «si schiacciano» (ombra sotto che sparisce alla pressione), angoli 14 px, fogli che salgono con un
piccolo rimbalzo, dock in basso con icone in bolle colorate (verde Aggiungi, arancio Costruisci, blu Misure, viola Lista).
Nel 3D: cielo a sfumatura, prato, segnalino giallo che ruota sopra il mobile selezionato, pedana colorata, **Giorno/Sera**
(di sera si accendono le plafoniere delle stanze).

## Caratteri
- **Fredoka** (titoli, pulsanti, numeri grandi): rotondo e amichevole, da gioco.
- **Nunito** (testo): leggibile a 14–16 px, stesso spirito morbido.

## Il segno: la quota
Il marchio resta la **quota** su quadrato **giallo metro** (`public/favicon.svg`, `src/brand/Logo.tsx`).
Il quadrato resta giallo anche nel tema scuro; mai ruotarlo o cambiarne il giallo.

## Disegni
- Miniatura del progetto = la sua pianta su prato e cielo.
- Ogni prodotto del catalogo ha il suo prospetto frontale alle misure del negozio.
- Le emoji sono ammesse solo come icone di stato brevi (☀️ Giorno, 🌙 Sera, 📷 foto), mai nei testi.

## Tono di voce
Parliamo come un amico che fa il geometra: preciso, concreto, mai saccente.
- **Tu**, frasi brevi, verbo all'inizio dei pulsanti («Disegna la stanza», «Scegli», «Prova nel 3D»).
- **Il numero prima dell'aggettivo**: «Alto 145 cm: supera di 1 cm il motore del condizionatore» invece di «Troppo alto».
- **Pochi punti esclamativi**, solo per le buone notizie («Il render è pronto!»); niente «Ops!».
- **Errori con la soluzione**: «Il link del progetto è incompleto. Chiedi a chi te l'ha mandato di copiarlo di nuovo.»
- **Onestà sui limiti**: «misura da verificare», «prezzo rilevato il 30 nov, può cambiare», «IKEA non ci paga: il link è normale».

### Glossario (usare sempre queste parole)
| Diciamo | Non diciamo |
|---|---|
| Ci sta · Ci sta, con riserva · Non ci sta | Compatibile / Incompatibile / Non entra |
| Ci sta spostando il comodino | Conflitto risolvibile |
| Spazio (il posto di un mobile nella casa) | Slot, segnaposto |
| Misurato (in casa) · Stimato (dal disegno) | Verificato / Non verificato |
| Ingombro da aperto | Open depth |
| Passaggio | Clearance |
| Lista acquisti | Carrello (non vendiamo noi) |
| Planimetria · pianta | Floor plan |

## Mercato italiano
- Negozi: IKEA Italia, Leroy Merlin Italia, Amazon.it; poi via feed Awin altri negozi italiani (ManoMano, Maisons du Monde, Conforama…).
- Prezzi in euro con la virgola (44,95 €), misure in cm con la virgola (80,5 cm), date «30 nov 2026».
- Unità: cm nei pannelli, m² per le stanze, metri con due decimali solo per i muri lunghi (3,22 m).
- Tipologie e lessico italiani nei modelli: monolocale, bilocale, trilocale; «camera», «cameretta», «disimpegno», «ripostiglio», «balcone».
- Spagna resta selezionabile dal piè di pagina (stessa interfaccia in italiano, negozi spagnoli).
