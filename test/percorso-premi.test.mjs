// Ogni adesivo dell'album si deve poter vincere, e l'album deve dire come.
import { ADESIVI } from '../src/ui/personaggi.js';
import * as M from '../src/percorso/motore.js';
import * as P from '../src/progressi.js';
import { comeSiVincono, UNITA_PERFETTE } from '../src/percorso/premi.js';

let ok = 0; let no = 0;
const controlla = (c, t) => { if (c) ok++; else { no++; console.log('NO ', t); } };
const ORA = Date.UTC(2026, 0, 5, 12); const GIORNO = 86400000;
const nuovo = () => ({ ...P.normalizza({}), percorso: P.percorsoVuoto() });
const lezioni = M.elencoUnita().flatMap((u) => u.lezioni.map((l) => l.id));
const giuste = (n) => Array(n).fill(true);

const come = comeSiVincono(M.elencoUnita());
for (const a of ADESIVI) controlla(typeof come[a.id] === 'string' && come[a.id].length > 5, `${a.id}: manca come si vince`);
for (const id of Object.keys(come)) controlla(ADESIVI.some((a) => a.id === id), `${id}: regola senza adesivo`);
controlla(new Set(Object.values(UNITA_PERFETTE)).size === 15, '15 adesivi diversi per le unità perfette');

// una lezione con un errore: solo la prima lezione, niente "perfetta"
let d = nuovo();
let r = M.chiudiLezione(d, lezioni[0], [false, ...giuste(6)], ORA);
controlla(r.adesivi.includes('adesivo-prima-lezione') && !r.adesivi.includes('adesivo-lezione-perfetta'), 'prima lezione con errore');
// rifatta senza errori: perfetta e "amica fiche" (stelle migliorate)
r = M.chiudiLezione(d, lezioni[0], giuste(7), ORA);
controlla(r.adesivi.includes('adesivo-lezione-perfetta') && r.adesivi.includes('adesivo-fiche'), 'lezione rifatta meglio');
controlla(!r.adesivi.includes('adesivo-prima-lezione'), 'un adesivo si vince una volta sola');
controlla(!d.percorso.adesivi.includes('adesivo-test-iniziale'), 'test non fatto: niente adesivo del test');

// percorso intero in 35 giorni, col test fatto e una mano giocata: album completo
d = nuovo();
d.percorso.esperienza = 'regole'; d.percorso.testFatto = true; d.partite.mano = 1;
M.chiudiLezione(d, lezioni[0], [false, ...giuste(6)], ORA);
const presi = [];
lezioni.forEach((id, i) => { presi.push(...M.chiudiLezione(d, id, giuste(8), ORA + Math.floor(i / 3) * GIORNO).adesivi); });
for (let g = 0; g < 8; g++) M.chiudiLezione(d, lezioni[0], giuste(8), ORA + (Math.ceil(lezioni.length / 3) + g) * GIORNO);
const mancano = ADESIVI.filter((a) => !d.percorso.adesivi.includes(a.id)).map((a) => a.id);
controlla(mancano.length === 0, `non vinti: ${mancano.join(', ')}`);
controlla(new Set(d.percorso.adesivi).size === d.percorso.adesivi.length, 'nessun doppione');

console.log(`${ok} ok, ${no} falliti`);
process.exit(no ? 1 : 0);
