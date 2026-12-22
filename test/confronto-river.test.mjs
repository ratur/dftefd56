// Confronto river modello/solver, versione leggera (15 spot, pochi secondi):
// node test/confronto-river.test.mjs
// Usa tools/confronta-river.mjs (strategia.js caricata al lancio). Fallisce se, al river:
//  - le nuts foldano contro un rilancio (più dell'1%);
//  - l'aria chiama un rilancio più dell'1%;
//  - la quota di bluff nei rilanci del modello è sotto il 10%;
//  - la difesa del modello contro un rilancio è più di 20 punti sotto quella del solver.
import { misura } from '../tools/confronta-river.mjs';

let ok = 0, ko = 0;
function verifica(cond, descr) {
  if (cond) ok++;
  else { ko++; console.log('  FALLITO: ' + descr); }
}
const pc = (x) => (Number.isFinite(x) ? (x * 100).toFixed(1) + '%' : '—');

const t0 = Date.now();
const ris = await misura({ n: 15, seme: 11, stack: 100 });
const I = ris.indicatori;
console.log(`${ris.meta.spot} spot in ${((Date.now() - t0) / 1000).toFixed(1)} s (strategia ${ris.meta.strategiaHash}), sfruttabilità media del solver ${ris.meta.sfruttabilitaMedia.toFixed(2)}%`);
console.log(`  fold delle nuts vs rilancio:  modello ${pc(I.foldNutsVsRilancio.M)}  solver ${pc(I.foldNutsVsRilancio.S)}`);
console.log(`  call dell'aria vs rilancio:   modello ${pc(I.callAriaVsRilancio.M)}  solver ${pc(I.callAriaVsRilancio.S)}`);
console.log(`  bluff nei rilanci:            modello ${pc(I.bluffNeiRilanci.M)}  solver ${pc(I.bluffNeiRilanci.S)}`);
console.log(`  difesa vs rilancio:           modello ${pc(I.difesaVsRilancio.M)}  solver ${pc(I.difesaVsRilancio.S)}  (MDF ${pc(I.difesaVsRilancio.MDF_S)})`);
console.log(`  difesa vs puntata:            modello ${pc(I.difesaVsPuntata.M)}  solver ${pc(I.difesaVsPuntata.S)}  (MDF ${pc(I.difesaVsPuntata.MDF_S)})`);
console.log(`  distanza media ${pc(I.distanza)}, EV perso ${I.evPersoPerMano.toFixed(2)}% del piatto per mano`);

verifica(ris.meta.spot >= 12, `servono almeno 12 spot risolti (${ris.meta.spot})`);
verifica(Number.isFinite(I.foldNutsVsRilancio.M) && I.foldNutsVsRilancio.M <= 0.01,
  `le nuts foldano contro un rilancio: ${pc(I.foldNutsVsRilancio.M)} (max 1%)`);
verifica(Number.isFinite(I.callAriaVsRilancio.M) && I.callAriaVsRilancio.M <= 0.01,
  `l'aria chiama un rilancio: ${pc(I.callAriaVsRilancio.M)} (max 1%)`);
verifica(Number.isFinite(I.bluffNeiRilanci.M) && I.bluffNeiRilanci.M >= 0.10,
  `quota di bluff nei rilanci del modello: ${pc(I.bluffNeiRilanci.M)} (min 10%; solver ${pc(I.bluffNeiRilanci.S)})`);
verifica(Number.isFinite(I.difesaVsRilancio.M) && I.difesaVsRilancio.M >= I.difesaVsRilancio.S - 0.20,
  `difesa contro rilancio: modello ${pc(I.difesaVsRilancio.M)}, solver ${pc(I.difesaVsRilancio.S)} (al massimo 20 punti sotto)`);

console.log(`\n${ok} ok, ${ko} falliti`);
if (ko) process.exit(1);
