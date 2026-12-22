# CiSta per iOS: piano

Da leggere per intero prima di lavorare all'app iOS. L'utente vuole che faccia tutto Claude: chiedere solo ciò che
richiede il suo account, il suo telefono o una sua scelta. Rispondere in italiano.

## Architettura proposta
- **Interfaccia: SwiftUI**, scritta da zero (barre, fogli, gesti, vibrazione, condivisione, accessibilità di sistema).
- **3D: RealityKit** (SceneKit è deprecato). Le geometrie arrivano dal motore, i materiali si ricreano con le texture di `src/assets`.
- **Pianta 2D: SwiftUI Canvas.**
- **Motore: il TypeScript che c'è già** (`src/model`, `src/model3d`, `src/data`), in un file solo eseguito da JavaScriptCore.
  Misure, agganci, collisioni, moduli e modelli parametrici restano uguali su web e iOS e coperti dagli stessi test.
- **Niente WebView per l'interfaccia.**
- Dati: progetti salvati sul dispositivo nello stesso JSON del web (`Project`), così si importano ed esportano.

## Già verificato
`node ios/core/build.cjs && node ios/core/check.cjs`: il motore gira senza DOM, tutti i 157 mobili producono la geometria.
Unica funzione mancante: `structuredClone`, sostituita in `entry.ts`. Verificato con Node, NON ancora in JavaScriptCore.

## Rischio da misurare per primo
In un'app iOS JavaScriptCore gira senza JIT, quindi molto più lento di Node. In Node: `dragTo` 0,3 ms, geometria circa 50 ms a mobile.
Misurare su un iPhone vero. Se è lento: calcolo in un thread a parte, cache su disco delle geometrie, geometrie di serie
già pronte nell'app; solo per ultimo, portare in Swift le parti lente.

## Tappe
1. **Prova tecnica**: progetto Xcode, motore in JavaScriptCore, una demo in RealityKit, un mobile che si trascina. Decide se l'architettura regge.
2. **Uso quotidiano**: progetti, pianta 2D, catalogo, configuratore, cucina a moduli, muri, porte e finestre.
3. **Solo su iPhone**: rilievo della stanza con RoomPlan (dispositivi con LiDAR), mobili in AR nella stanza vera.
4. **Pubblicazione**: TestFlight, poi App Store (privacy, schermate, scheda).

## Struttura
`ios/CiSta/` app, `ios/Packages/` moduli Swift (CoreBridge, Scene3D, Plan2D, UI), `ios/core/` motore. Test con Swift Testing e XCUITest.
Compilare e provare nel simulatore a ogni passo; RoomPlan e prestazioni vanno provati su un iPhone vero.

## Vincoli già decisi con l'utente
Niente riferimenti a prodotti reali per ora; modelli parametrici che non si deformano, stile realistico e coerente;
nessuna chiave o servizio a pagamento senza chiedere; solo risorse CC0; nessuna PR se non richiesta.
