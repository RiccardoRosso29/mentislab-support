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

## Il segno: la quota
Il marchio è una **quota**, la linea di misura del disegno tecnico con i due tagli alle estremità, su un quadrato **giallo metro**
(il colore del metro a nastro). La quota torna in tutta l'interfaccia: misure digitate, distanze che compaiono mentre trascini, motivi
«ne restano 9,5 cm». File: `public/favicon.svg`, componente `src/brand/Logo.tsx`.

Uso del marchio:
- Area di rispetto pari a metà del lato del quadrato; dimensione minima 16 px.
- Il quadrato resta giallo anche nel tema scuro; la quota è sempre inchiostro.
- Mai ruotarlo, mai cambiare il giallo, mai metterlo su sfondi gialli o a righe.

## Colori
L'idea: la tavola tecnica dell'architetto più il metro snodato giallo. Carta bianca, inchiostro nero, giallo metro.

| Token | Chiaro | Ruolo |
|---|---|---|
| `--bg` carta | #FFFFFF | Fondo della pianta e dei fogli. |
| `--sheet` cemento chiaro | #F4F4F1 | Fondo dell'app e dei riquadri dei disegni. |
| `--ink` inchiostro | #121416 | Testo, bordi da 1,5 px, muri, barra in basso del telefono, selezione. |
| `--brand` giallo metro | #FFCD1C | Azioni principali, quote come nastri gialli, mobile selezionato, bordo-metro dei fogli. |
| `--concrete` | #E4E3DE | Cuscini, mobili generici, piani secondari. |
| `--est` grigio stima | — | Misure dedotte dal disegno, sempre con «≈». |
| `--ok` / `--warn` / `--no` | #17804A / ambra / #D23A1F | Solo per l'esito: ci sta / con riserva / non ci sta. |

Regole: il verde, l'ambra e il rosso significano **solo** compatibilità. Niente blu: le azioni sono gialle con bordo
inchiostro, i link sono inchiostro sottolineato. Angoli a 3 px, niente ombre morbide: i bordi fanno il lavoro.
Il bordo-metro (`.ruler`, tacche ogni centimetro e ogni 5) apre fogli, barra di selezione e card «Nuovo progetto».

## Caratteri
- **Barlow Condensed** (titoli, etichette, pulsanti, numeri delle quote): ricorda il lettering delle tavole tecniche ed è stretto,
  quindi le misure stanno sulle linee senza coprire il disegno.
- **Barlow** (testo): stessa famiglia, leggibile a 14–16 px.
- Etichette in maiuscolo/minuscolo normale: niente maiuscoletto spaziato.

## Disegni
- Miniatura del progetto = la sua pianta (muri pieni, prodotti veri in giallo).
- Ogni prodotto del catalogo ha il suo prospetto frontale disegnato alle misure del negozio, con larghezza e altezza sul nastro.
- Icone a tratto 1,8 px disegnate per CiSta, niente emoji.

## Tono di voce
Parliamo come un amico che fa il geometra: preciso, concreto, mai saccente.
- **Tu**, frasi brevi, verbo all'inizio dei pulsanti («Disegna la stanza», «Scegli», «Prova nel 3D»).
- **Il numero prima dell'aggettivo**: «Alto 145 cm: supera di 1 cm il motore del condizionatore» invece di «Troppo alto».
- **Niente punti esclamativi**, niente «Ops!», niente emoji nell'interfaccia.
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
