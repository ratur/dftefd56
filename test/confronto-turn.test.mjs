// Confronto turn modello/solver, versione leggera (6 spot fissi, ~30 s con il solver a 4 s a spot):
// node test/confronto-turn.test.mjs
// Usa tools/confronta-turn.mjs (strategia.js caricata al lancio) sui primi spot di
// tools/risultati-turn/spot.json (se manca, spot generati col seme 11). Controlli di buon senso:
//  - le nuts (equity >= 90% sul runout) non foldano contro una puntata (max 1%) né contro un
//    rilancio (max 2%);
//  - l'aria (equity < 30%, senza progetti di colore o bilaterali) non chiama un rilancio: max 10%
//    (al turn ha ancora outs, gutshot e overcard: anche il solver ne chiama qualcuna, ~4%);
//  - il solver converge (sfruttabilità media sotto l'8% del piatto: il turn si risolve a tempo);
//  - i progetti (colore, scala bilaterale) non foldano tutti contro le puntate piccole (33-50%):
//    difesa almeno 60% (il solver li difende quasi sempre).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { misura } from '../tools/confronta-turn.mjs';

const QUI = path.dirname(fileURLToPath(import.meta.url));
const SPOT = path.resolve(QUI, '../tools/risultati-turn/spot.json');

let ok = 0, ko = 0;
function verifica(cond, descr) {
  if (cond) ok++;
  else { ko++; console.log('  FALLITO: ' + descr); }
}
const pc = (x) => (Number.isFinite(x) ? (x * 100).toFixed(1) + '%' : '—');

const t0 = Date.now();
const opz = fs.existsSync(SPOT) ? { n: 6, spot: SPOT } : { n: 6, seme: 11, stack: 100 };
const ris = await misura(opz);
const I = ris.indicatori;
console.log(`${ris.meta.spot} spot turn in ${((Date.now() - t0) / 1000).toFixed(1)} s (strategia ${ris.meta.strategiaHash}), sfruttabilità media del solver ${ris.meta.sfruttabilitaMedia.toFixed(2)}%`);
console.log(`  fold delle nuts vs puntata:     modello ${pc(I.foldNutsVsPuntata.M)}  solver ${pc(I.foldNutsVsPuntata.S)}`);
console.log(`  fold delle nuts vs rilancio:    modello ${pc(I.foldNutsVsRilancio.M)}  solver ${pc(I.foldNutsVsRilancio.S)}`);
console.log(`  call dell'aria vs rilancio:     modello ${pc(I.callAriaVsRilancio.M)}  solver ${pc(I.callAriaVsRilancio.S)}`);
console.log(`  progetti, difesa vs 33-50%:     modello ${pc(I.difesaProgettiVsPiccola.M)}  solver ${pc(I.difesaProgettiVsPiccola.S)}`);
console.log(`  difesa vs puntata:              modello ${pc(I.difesaVsPuntata.M)}  solver ${pc(I.difesaVsPuntata.S)}  (MDF ${pc(I.difesaVsPuntata.MDF_S)})`);
console.log(`  distanza media ${pc(I.distanza)}, EV perso ${I.evPersoPerMano.toFixed(2)}% del piatto per mano`);

verifica(ris.meta.spot >= 5, `servono almeno 5 spot risolti (${ris.meta.spot})`);
verifica(ris.meta.sfruttabilitaMedia < 8, `il solver deve convergere (sfruttabilità media ${ris.meta.sfruttabilitaMedia.toFixed(2)}%, max 8%)`);
verifica(!Number.isFinite(I.foldNutsVsPuntata.M) || I.foldNutsVsPuntata.M <= 0.01,
  `le nuts foldano contro una puntata: ${pc(I.foldNutsVsPuntata.M)} (max 1%)`);
verifica(!Number.isFinite(I.foldNutsVsRilancio.M) || I.foldNutsVsRilancio.M <= 0.02,
  `le nuts foldano contro un rilancio: ${pc(I.foldNutsVsRilancio.M)} (max 2%)`);
verifica(Number.isFinite(I.callAriaVsRilancio.M) && I.callAriaVsRilancio.M <= 0.1,
  `l'aria chiama un rilancio: ${pc(I.callAriaVsRilancio.M)} (max 10%; solver ${pc(I.callAriaVsRilancio.S)})`);
verifica(Number.isFinite(I.difesaProgettiVsPiccola.M) && I.difesaProgettiVsPiccola.M >= 0.6,
  `i progetti contro una puntata 33-50% si difendono ${pc(I.difesaProgettiVsPiccola.M)} (min 60%; solver ${pc(I.difesaProgettiVsPiccola.S)})`);

console.log(`\n${ok} ok, ${ko} falliti`);
if (ko) process.exit(1);
