// Le domande del Percorso non si ripetono: node test/percorso-doppioni.test.mjs
//  - fra i contenuti scritti a mano: niente domande quasi uguali nella stessa unità, né copie in
//    tutto il corso;
//  - nelle lezioni avviate davvero (coi generatori): mai due domande uguali nella stessa lezione,
//    e chi la rifà trova domande generate nuove;
//  - passaggio dei progressi dai capitoli vecchi a quelli nuovi (progressi.js, migraCorso).
import { UNITA } from '../src/percorso/indice.js';
import * as M from '../src/percorso/motore.js';
import { normalizzaPercorso, percorsoVuoto, VERSIONE_CORSO } from '../src/progressi.js';

let ok = 0, ko = 0;
const verifica = (c, t) => { if (c) ok++; else { ko++; console.log('  FALLITO: ' + t); } };

// --- contenuti ---------------------------------------------------------------------------
const VUOTE = new Set('il lo la i gli le un una uno di a da in con su per tra fra e o che è non si sei hai tu del al dal dello della nel ti ci quanti quante quale cosa più ma se come'.split(' '));
const testo = (e) => e.domanda || e.affermazione || '';
const parole = (t) => new Set(t.toLowerCase().replace(/[^a-zà-ù0-9%♠♥♦♣ ]/g, ' ').split(/\s+/).filter((x) => x && !VUOTE.has(x)));
const somiglia = (a, b) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n / (a.size + b.size - n || 1); };
const materia = (e) => JSON.stringify([e.visuale || '', e.carte || '', e.mani || '', e.board || '', e.spot || '', e.elementi ? [...e.elementi].sort() : '', e.opzioni ? e.opzioni.map((o) => o.testo).sort() : '']);
const fissi = [];
for (const u of UNITA) for (const l of u.lezioni) l.esercizi.forEach((e, i) => {
  if (e.tipo !== 'generato') fissi.push({ dove: `${l.id}#${i + 1}`, u: u.id, e, q: parole(testo(e)), t: parole(testo(e) + ' ' + (e.spiegazione || '')), m: materia(e) });
});
for (let i = 0; i < fissi.length; i++) for (let j = i + 1; j < fissi.length; j++) {
  const a = fissi[i], b = fissi[j];
  if (testo(a.e) && testo(a.e) === testo(b.e) && a.m === b.m) verifica(false, `${a.dove} e ${b.dove} sono la stessa domanda: ${testo(a.e)}`);
  if (a.u !== b.u || a.e.tipo !== b.e.tipo) continue;
  const q = somiglia(a.q, b.q), t = somiglia(a.t, b.t);
  verifica(!(q > 0.6 && t > 0.55), `${a.dove} e ${b.dove} quasi uguali (${q.toFixed(2)}, ${t.toFixed(2)}): «${testo(a.e)}» / «${testo(b.e)}»`);
}

// --- lezioni avviate -----------------------------------------------------------------------
const doppie = [];
let avviate = 0;
for (const u of UNITA) for (const l of u.lezioni) {
  const conGenerati = l.esercizi.some((e) => e.tipo === 'generato' || (e.tipo === 'decisione' && !e.spot?.mano));
  for (let s = 0; s < (conGenerati ? 6 : 1); s++) {
    const L = M.iniziaLezione({}, l.id, M.rngDaSeme(`${l.id}-${s}`), { forza: true });
    avviate++;
    const chiavi = L.esercizi.map((e) => M.chiaviEsercizio(e).esatta);
    if (new Set(chiavi).size !== chiavi.length) doppie.push(`${l.id} (seme ${s})`);
    verifica(L.esercizi.length === l.esercizi.length && !L.avvisi.length, `${l.id}: ${L.esercizi.length} esercizi su ${l.esercizi.length} ${L.avvisi.join('; ')}`);
  }
}
verifica(!doppie.length, 'domande uguali nella stessa lezione: ' + doppie.join(', '));
// aperture: nella stessa lezione mai la stessa mano due volte
for (let s = 0; s < 20; s++) {
  const L = M.iniziaLezione({}, 'u5-l5', M.rngDaSeme('mani' + s), { forza: true });
  const mani = L.esercizi.flatMap((e) => (e.chiavi || (e.mano ? ['mano:' + e.mano] : [])).filter((x) => x.startsWith('mano:')));
  verifica(new Set(mani).size === mani.length, 'u5-l5, mani ripetute: ' + mani.join(' '));
}
// rigiocata tre volte con lo stesso profilo: domande generate sempre nuove
{
  const dati = {}, viste = [];
  for (let g = 0; g < 3; g++) {
    const L = M.iniziaLezione(dati, 'u5-l5', M.rngDaSeme('giro' + g), { forza: true });
    viste.push(...L.esercizi.filter((e) => e.generatore).map((e) => M.chiaviEsercizio(e).esatta));
  }
  verifica(new Set(viste).size === viste.length, 'rigiocando, domande già viste: ' + (viste.length - new Set(viste).size));
}

// --- progressi dei capitoli vecchi ------------------------------------------------------------
const rec = (stelle) => ({ stelle, volte: 1, ultima: '2026-12-20', errori: 0 });
const vecchio = (unitaFatte, altre = {}, extra = {}) => {
  const { corso, ...v } = percorsoVuoto();
  for (const n of unitaFatte) { for (let k = 1; k <= 6; k++) v.lezioni[`u${n}-l${k}`] = rec(3); v.unitaFinite.push('u' + n); }
  Object.assign(v.lezioni, altre);
  return { ...v, xp: 500, ...extra };
};
const prima = (p) => M.statoPercorso({ percorso: normalizzaPercorso(p) }).lezioneCorrente;
verifica(prima(null) === 'u1-l1' && prima(vecchio([])) === 'u1-l1', 'profilo vuoto: prima lezione');
verifica(normalizzaPercorso(null).corso === VERSIONE_CORSO, 'profilo nuovo già coi capitoli nuovi');
{
  const p = normalizzaPercorso(vecchio([1]));
  verifica(p.lezioni['u1-l1']?.stelle === 3 && prima(vecchio([1])) === 'u1-l2', 'finite Le carte: si riparte dalle combinazioni');
  verifica(p.xp === 500 && !p.unitaFinite.length, 'XP intatti, unità unita non ancora finita');
}
verifica(prima(vecchio([1, 2])) === 'u2-l1', 'finite carte e combinazioni: come si gioca una mano');
verifica(prima(vecchio([1, 2, 3], { 'u4-l1': rec(2), 'u4-l2': rec(3) })) === 'u3-l3', 'a metà delle posizioni: si va avanti da lì');
verifica(prima(vecchio([1, 2, 3, 4])) === 'u4-l1', 'finite le posizioni: le mani di partenza');
verifica(prima(vecchio([1, 2, 3, 4, 5])) === 'u5-l1', 'finite le vecchie cinque: tocca al capitolo nuovo');
verifica(prima(vecchio([1, 2, 3, 4, 5], { 'u6-l1': rec(2) })) === 'u6-l2', 'già alla 6: resta dov\'era');
verifica(normalizzaPercorso(vecchio([1, 2, 3, 4, 5, 6])).unitaFinite.join() === 'u6,u1,u2,u3,u4', 'unità finite tradotte');
for (const [da, a] of [[1, 1], [2, 1], [3, 2], [4, 3], [5, 4], [6, 6], [9, 9], [15, 15]]) {
  const p = normalizzaPercorso(vecchio([], {}, { testFatto: true, unitaPartenza: da }));
  verifica(p.unitaPartenza === a, `test iniziale, partenza ${da}: ora ${p.unitaPartenza}, attesa ${a}`);
}
{
  const v = vecchio([1, 2, 3], { 'u4-l1': rec(1) }, { adesivi: ['adesivo-griglia', 'adesivo-scala-reale'] });
  const una = normalizzaPercorso(v), due = normalizzaPercorso(una);
  verifica(JSON.stringify(una) === JSON.stringify(due), 'il passaggio si fa una volta sola');
  verifica(una.adesivi.length === 2, 'gli adesivi vinti restano');
  const ids = new Set(UNITA.flatMap((u) => u.lezioni.map((l) => l.id)));
  verifica(Object.keys(una.lezioni).every((id) => ids.has(id)), 'solo lezioni che esistono');
}

console.log(`${fissi.length} domande scritte a mano, ${avviate} lezioni avviate`);
console.log(`${ok} ok, ${ko} falliti`);
process.exit(ko ? 1 : 0);
