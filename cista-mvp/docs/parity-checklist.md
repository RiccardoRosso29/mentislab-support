# Funzioni minime per non sembrare inferiori (parità)

Stato nell'MVP: ✅ fatto · ◐ parziale · ⏭ rimandato.

## Planimetria 2D
- ✅ Muri a catena, un clic per vertice; Esc o doppio clic per finire; chiusura del ciclo → stanza automatica
- ✅ Spessore del muro (esterno 24, interno 10, modificabile)
- ✅ Aggancio a griglia (5 cm), a 0/45/90°, agli estremi dei muri; guide di allineamento orizzontali e verticali
- ✅ Misura digitata mentre si disegna (cifre + Invio)
- ✅ Stanze con nome, superficie in m² sul filo interno; quote interne dei lati della stanza selezionata
- ✅ Clic sulla quota → misura esatta, scegliendo quale estremo si sposta (il muro collegato trasla)
- ✅ Strumento metro e quote fissate (misurate in blu, stimate in grigio con ≈)
- ✅ Porte (larghezza, cerniera, verso, arco), scorrevoli, varchi, finestre (davanzale, altezza, fisse)
- ✅ Pilastri, termosifoni, prese, ostacoli in altezza, armadi a muro con misure interne, cucina, elettrodomestici
- ✅ Import dell'immagine della planimetria con calibrazione a due punti, opacità
- ✅ Annulla/ripeti, elimina, rotazione dei mobili, blocco dei mobili fissi
- ✅ Esportazione della planimetria quotata (SVG, PNG); ⏭ PDF (si stampa l'SVG dal browser)
- ✅ Piani multipli, tetti, terrazzi e giardino
- ⏭ Muri curvi, soffitti inclinati, selezione multipla con riquadro, export DXF

## 3D
- ✅ 3D sincronizzato in tempo reale (stesso modello dati)
- ✅ Vista panoramica, dall'alto, prima persona (WASD o frecce a schermo)
- ✅ Pareti basse (taglio a 110 cm)
- ✅ Materiali dei pavimenti per stanza, luce e ombre
- ✅ Clic su un mobile nel 3D → selezione e misure
- ✅ Render fotorealistici (bozza, HD, 4K)
- ⏭ Texture caricate dall'utente

## Mobili
- ✅ 157 tipi parametrici con misure, materiali, configurazione dei vani e zone d'uso (ante, cassetti, letto aperto, sedia)
- ✅ Cucine componibili: lavello, piano cottura, forno, lavastoviglie, cappa, isola con snack
- ✅ Cucina a moduli: basi, colonne e pensili che si affiancano, girano l'angolo e condividono piano, zoccolo e finiture; lavatrice, asciugatrice, forno e lavastoviglie nel bancone (`src/model/runs.ts`)
- ✅ Catalogo per tipo (ogni voce in una sola categoria, con gruppi) e, come scorciatoia, per stanza (`src/model/kinds.ts`)
- ✅ Trascinamento con aggancio al muro, rotazione, collisioni evidenziate, distanze dai muri durante il trascinamento
- ⏭ Modelli 3D dei produttori (solo dove forniti dai feed, mai generati)
