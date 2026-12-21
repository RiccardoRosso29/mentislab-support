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

## Il marchio (dicembre 2026)
**Il segno è una spunta che è anche una squadra da falegname.** L'angolo è di 90° esatti, i capi sono tagliati dritti
e il braccio lungo ha tre tacche di righello: misurato e verificato, *ci sta*. Pieno e massiccio, si riconosce anche a 16 px.

- File: `src/brand/Logo.tsx` (`Mark`, `Check` e `Logo`), `public/favicon.svg` (si rigenera con `npx tsx scripts/favicon.tsx > public/favicon.svg`).
- Icona: spunta inchiostro #16181D su piastrella gialla #FFC21A, angoli al 23%.
- Logotipo: **CiSta** in Manrope 800, con la spunta gialla al posto del «!», appoggiata sulla riga di base.
- A un colore solo: spunta piena, tacche ritagliate nel fondo.
- Non ruotare il segno, non arrotondare i capi, non cambiare il numero delle tacche, niente ombre o sfumature.
- Area di rispetto: metà del lato della piastrella su ogni lato.

## Colori: «quaderno dell'architetto»
Carta calda, inchiostro blu-notte e un solo colore acceso, il **giallo del metro** a nastro.
Il giallo è l'unico colore d'azione: se un elemento è giallo, si può toccare o è la cosa più importante sullo schermo.

| Token | Chiaro | Scuro | Ruolo |
|---|---|---|---|
| `--bg` carta | #FBF8F3 | #12151C | Fondo dell'app. |
| `--panel` | #FFFFFF | #1F2430 | Carte, fogli, pannelli. |
| `--ink` inchiostro | #1C2230 | #F3EFE8 | Testo, contorni, sezione dei muri nel 3D. |
| `--muted` | #6B6F7A | #A2A6B0 | Testo secondario. |
| `--brand` giallo metro | #FFC21A | #FFC21A | Azione principale, selezione nella pianta e nel 3D, segno. Sopra, testo sempre inchiostro. |
| `--ok` / `--no` | verde / rosso | — | **Solo** esito: ci sta / non ci sta; pedana sotto il mobile. |

Nel 3D: prato salvia e cielo velato (niente verdi e azzurri saturi), sommità dei muri scura come il «poché» delle piante.

## Caratteri
- **Bricolage Grotesque** (titoli, numeri): grottesco con carattere, stretto nei titoli grandi.
- **DM Sans** (testo e interfaccia): neutro e leggibile a 13–16 px.
- Quattro misure: 31–34 px titolo della home, 21 px sezioni, 15–16 px testo, 13 px note. Mai sotto i 12 px.

## Forme
Angoli 12 px per pulsanti e campi, 18–26 px per carte e fogli. Ombre morbide a tre livelli (`--sh-1/2/3`).
Controlli segmentati come in iOS (fondo grigio-carta, cursore bianco), barra in basso semplice con un'icona per voce.
La home segue lo schema delle app di arredo più curate: copertina con immagine vera del 3D, «I tuoi progetti»,
caroselli orizzontali (piante da cui partire, mobili veri in 3D, render), tre passi «Misura · Scegli · Ci sta».

## Disegni
- Miniatura del progetto = la sua pianta, con i pavimenti delle stanze e i mobili veri in cotto chiaro.
- Ogni mobile vero ha la sua foto 3D (generata nell'app, sfondo carta e ombra a terra).
- Ogni prodotto del catalogo ha il suo prospetto frontale alle misure del negozio.
- Icone a tratto 1,8 px, angoli arrotondati; le emoji solo come stato brevissimo (☀️ Giorno, 🌙 Sera), mai nei testi.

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
