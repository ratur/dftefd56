// Test della libreria dei flop pre-risolti. Uso: node test/libreria.test.mjs
// Se src/solver/strade.js c'è, risolve davvero un flop piccolo; altrimenti usa test/strade-finto.mjs.
import fs from 'node:fs';
import { SEMI } from '../src/motore/carte.js';
import {
  formaCanonica, applicaSemi, flopPiuVicino, trasformaCarte, distanzaFlop, struttura, carteDiFlop,
  comprimiEstratto, decomprimiEstratto, strategiaFlopDaLibreria, configurazioneDa, puntataPiuVicina,
  svuotaCacheLibreria,
} from '../src/solver/libreria.js';
import { flopCanonici, configurazioni, SOTTOINSIEME } from '../tools/flop.mjs';
import { generaSpotPostflop } from '../src/postflop/strategia.js';

let falliti = 0, passati = 0;
function controlla(cond, msg) {
  if (cond) passati++;
  else { falliti++; console.log('  FALLITO: ' + msg); }
}
function sezione(t) { console.log('\n== ' + t); }
function rngSeme(seme) {
  let a = seme >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = rngSeme(7);
const MAZZO = [];
for (const r of '23456789TJQKA') for (const s of SEMI) MAZZO.push(r + s);
function pesca(n, via = []) {
  const out = [];
  while (out.length < n) {
    const c = MAZZO[Math.floor(rng() * 52)];
    if (!out.includes(c) && !via.includes(c)) out.push(c);
  }
  return out;
}
function permutaSemi() {
  const p = SEMI.split('');
  for (let i = 3; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  const m = {};
  for (let i = 0; i < 4; i++) m[SEMI[i]] = p[i];
  return m;
}
// tutte le permutazioni dei semi
const PERM = [];
(function g(pref, resto) {
  if (!resto.length) { const m = {}; pref.forEach((s, i) => { m[SEMI[i]] = s; }); PERM.push(m); return; }
  resto.forEach((s, i) => g([...pref, s], resto.filter((_, k) => k !== i)));
})([], SEMI.split(''));
const stessoInsieme = (a, b) => a.length === b.length && a.every((c) => b.includes(c));

// ---------------------------------------------------------------------------
sezione('Forma canonica');
controlla(formaCanonica(['Kd', '7d', '2c']).flop === 'Ks7s2h', 'Kd7d2c → Ks7s2h (' + formaCanonica(['Kd', '7d', '2c']).flop + ')');
controlla(formaCanonica(['2c', '7c', '7d']).flop === '7s7h2s', '7c7d2c → 7s7h2s (' + formaCanonica(['2c', '7c', '7d']).flop + ')');
controlla(formaCanonica(['Ah', '8h', '3h']).flop === 'As8s3s', 'monotone → As8s3s');
controlla(formaCanonica(['Qc', 'Jd', '4h']).flop === 'QsJh4d', 'arcobaleno → QsJh4d');
{
  const fc = formaCanonica(['Kd', '7d', '2c']);
  const mie = applicaSemi(['Ad', 'Qd'], fc.semi);
  controlla(mie[0] === 'As' && mie[1] === 'Qs', 'il progetto colore di quadri diventa di picche: ' + mie.join(''));
  const mie2 = applicaSemi(['Kc', 'Kh'], fc.semi);
  controlla(mie2.includes('Kh') && !mie2.includes('Ks'), 'KK: la K del seme del 2 diventa h, l\'altra un seme libero: ' + mie2.join(''));
}
{
  const tutti = flopCanonici();
  controlla(tutti.length === 1755, '1755 flop canonici (' + tutti.length + ')');
  controlla(tutti.reduce((a, b) => a + b.peso, 0) === 22100, 'i pesi sommano a 22100');
  controlla(tutti.every((x) => formaCanonica(carteDiFlop(x.flop)).flop === x.flop), 'la forma canonica di un flop canonico è se stessa');
}
{
  // board isomorfi → stesso rappresentante; mano dell'eroe → equivalente a meno delle simmetrie del flop
  let okRap = 0, okMano = 0;
  const N = 400;
  for (let t = 0; t < N; t++) {
    const board = pesca(3), mie = pesca(2, board);
    const p = permutaSemi();
    const a = formaCanonica(board), b = formaCanonica(applicaSemi(board, p));
    if (a.flop === b.flop) okRap++;
    const ma = applicaSemi(mie, a.semi), mb = applicaSemi(applicaSemi(mie, p), b.semi);
    const cb = carteDiFlop(a.flop);
    if (PERM.some((s) => stessoInsieme(applicaSemi(cb, s), cb) && stessoInsieme(applicaSemi(ma, s), mb))) okMano++;
    // le carte trasformate stanno davvero sul flop canonico (niente doppioni)
    if (t < 50) controlla(!ma.some((c) => cb.includes(c)) && ma[0] !== ma[1], 'mano trasformata valida');
  }
  controlla(okRap === N, 'stesso rappresentante per board isomorfi (' + okRap + '/' + N + ')');
  controlla(okMano === N, 'la permutazione porta la mano nello stesso posto (' + okMano + '/' + N + ')');
}

// ---------------------------------------------------------------------------
sezione('Sottoinsieme e flop più vicino');
controlla(SOTTOINSIEME.length === 120 && new Set(SOTTOINSIEME).size === 120, '120 flop diversi');
controlla(SOTTOINSIEME.every((f) => formaCanonica(carteDiFlop(f)).flop === f), 'tutti in forma canonica');
{
  const classi = new Set(SOTTOINSIEME.map((f) => struttura(f).classe));
  controlla(['rn', 'bn', 'mn', 'rp', 'bp', 'rt'].every((c) => classi.has(c)), 'tutte le classi di semi/accoppiamento: ' + [...classi].join(' '));
  // distanza media pesata da un flop qualsiasi al più vicino del sottoinsieme
  let s = 0, peggiore = 0, lontani = 0;
  for (const { flop, peso } of flopCanonici()) {
    let m = Infinity;
    for (const f of SOTTOINSIEME) m = Math.min(m, distanzaFlop(flop, f));
    s += peso * m; peggiore = Math.max(peggiore, m);
    if (m > 12) lontani += peso;
  }
  console.log('  distanza media al flop più vicino ' + (s / 22100).toFixed(2) + ', peggiore ' + peggiore.toFixed(1) +
    ', oltre 12 (niente libreria) ' + ((lontani / 22100) * 100).toFixed(2) + '% dei flop');
  controlla(s / 22100 < 4.5 && lontani / 22100 < 0.01, 'copertura buona (media < 4.5, meno dell\'1% dei flop oltre 12)');
}
{
  const lista = ['Ks8h2d', 'As7h2d', '7s7h2s', 'Ks8s2s', 'Ks8s2h', 'Ts9h8d'];
  const v = flopPiuVicino(['Kc', '7d', '2h'], lista);
  controlla(v.flop === 'Ks8h2d' && !v.esatto, 'K72 arcobaleno → K82 arcobaleno (' + v.flop + ')');
  const e = flopPiuVicino(['Ad', '7c', '2h'], lista);
  controlla(e.esatto && e.flop === 'As7h2d', 'A72 arcobaleno è esatto');
  controlla(flopPiuVicino(['Kh', '7h', '2h'], lista).flop === 'Ks8s2s', 'monotone → monotone');
  controlla(flopPiuVicino(['Kh', '7h', '2c'], lista).flop === 'Ks8s2h', 'bicolore → bicolore');
  // le carte dell'eroe: top pair resta top pair, il 7 (seconda coppia) diventa l'8, l'asso resta asso
  const m1 = trasformaCarte(v, ['Ks', 'Qd']);
  controlla(m1[0][0] === 'K' && m1[1][0] === 'Q' && !['Ks', '8h', '2d'].includes(m1[0]), 'KQ su K72 → KQ su K82: ' + m1.join(''));
  const m2 = trasformaCarte(v, ['7s', '6s']);
  controlla(m2[0][0] === '8', 'seconda coppia: 76 su K72 → 8x su K82: ' + m2.join(''));
  const m3 = trasformaCarte(v, ['As', 'Ad']);
  controlla(m3[0][0] === 'A' && m3[1][0] === 'A' && m3[0] !== m3[1], 'AA resta AA: ' + m3.join(''));
  // progetto colore: il seme doppio del flop va nel seme doppio dell'altro flop
  const bic = flopPiuVicino(['Kh', '7c', '2c'], ['Ks8s2h', 'Ks8h2h']);
  const m4 = trasformaCarte(bic, ['Ac', '5c']);
  const sFlop = carteDiFlop(bic.flop).map((c) => c[1]);
  const doppio = sFlop.find((s) => sFlop.filter((x) => x === s).length === 2);
  controlla(m4[0][1] === doppio && m4[1][1] === doppio, 'il progetto colore resta progetto colore: ' + bic.flop + ' ' + m4.join(''));
  // nessuna mano trasformata finisce sul flop o doppia
  let valide = 0;
  for (let t = 0; t < 300; t++) {
    const board = pesca(3), mie = pesca(2, board);
    const vv = flopPiuVicino(board, SOTTOINSIEME);
    const m = trasformaCarte(vv, mie);
    const fb = carteDiFlop(vv.flop);
    if (m[0] !== m[1] && !fb.includes(m[0]) && !fb.includes(m[1])) valide++;
  }
  controlla(valide === 300, 'mani trasformate sempre valide (' + valide + '/300)');
}

// ---------------------------------------------------------------------------
sezione('Formato compatto');
let motore, vero = false;
if (fs.existsSync(new URL('../src/solver/strade.js', import.meta.url))) {
  motore = await import('../src/solver/strade.js'); vero = true;
} else {
  motore = await import('./strade-finto.mjs');
}
console.log('  solver: ' + (vero ? 'src/solver/strade.js (vero)' : 'test/strade-finto.mjs (finto: strade.js non c\'è ancora)'));

const CFG = configurazioni().find((c) => c.nome === 'singolo_BTN_BB');
const FLOP = 'Ks7h4d';
let estratto;
{
  const board = carteDiFlop(FLOP);
  // range ridotti per risolvere in fretta (BB OOP, BTN IP)
  const rangeOOP = { KQo: 1, K9s: 1, '77': 1, '65s': 1, A5s: 1, QJs: 1, T9o: 1, '44': 1 };
  const rangeIP = { AA: 1, KJo: 1, AQs: 1, '88': 1, '86s': 1, JTs: 1, A2s: 1, '55': 1 };
  const t0 = Date.now();
  const sol = motore.risolviStrade({ board, rangeOOP, rangeIP, pot: CFG.pot, stack: CFG.stack, tempoMax: 3000, iterazioni: 50, obiettivo: 1 });
  estratto = motore.estraiPrimaStrada(sol);
  estratto.meta = { ...(estratto.meta || {}), pot: CFG.pot, stack: CFG.stack };
  console.log('  risolto in ' + (Date.now() - t0) + ' ms, sfruttabilità ' + sol.sfruttabilita);
}
const compatto = comprimiEstratto(estratto);
const testo = JSON.stringify(compatto);
const dec = decomprimiEstratto(JSON.parse(testo));
{
  let errMax = 0, stesseChiavi = true;
  for (const k in estratto.nodi) {
    const a = estratto.nodi[k], b = dec.nodi[k];
    if (!b || Object.keys(a.freq).length !== Object.keys(b.freq).length) { stesseChiavi = false; continue; }
    for (const c in a.freq) {
      if (!b.freq[c]) { stesseChiavi = false; continue; }
      const t = a.freq[c].reduce((x, y) => x + y, 0) || 1;
      a.freq[c].forEach((f, i) => { errMax = Math.max(errMax, Math.abs(f / t - b.freq[c][i])); });
    }
  }
  console.log('  ' + Math.round(JSON.stringify(estratto).length / 1024) + ' KB in chiaro → ' + Math.round(testo.length / 1024) + ' KB compatto, errore massimo ' + errMax.toFixed(4));
  controlla(stesseChiavi, 'stessi nodi e stesse combo dopo la compressione');
  controlla(errMax <= 1 / 255 + 1e-9, 'errore di quantizzazione ≤ 1/255');
  controlla(Object.keys(dec.nodi).length === Object.keys(estratto.nodi).length, 'stessi nodi');
}

// ---------------------------------------------------------------------------
sezione('strategiaFlopDaLibreria');
const BASE = 'mem/';
const FILE = {
  [BASE + 'indice.json']: JSON.stringify({ versione: 1, configurazioni: { singolo_BTN_BB: { pot: CFG.pot, stack: CFG.stack, flop: { [FLOP]: { sfr: 1 } } } } }),
  [BASE + 'singolo_BTN_BB/' + FLOP + '.json']: testo,
};
let letture = 0;
const leggi = async (url) => { letture++; if (!(url in FILE)) throw new Error('manca ' + url); return FILE[url]; };
const opz = { base: BASE, leggi, strategiaDaEstratto: motore.strategiaDaEstratto };

const sitBase = (x) => ({
  board: ['Kd', '7c', '4h'], strada: 'flop', pot: CFG.pot, stack: CFG.stack, daPagare: 0, puntataVillain: 0, tipoPiatto: 'singolo', ...x,
});
// Una mano che ARRIVA davvero al nodo (nel gioco ridotto del test alcune mani non ci arrivano mai,
// per es. 77 non fa mai check su K74: l'estratto le pota e la libreria giustamente non le trova),
// riportata dai semi canonici a quelli del board del test.
const FC = formaCanonica(['Kd', '7c', '4h']);
const INVERSA = Object.fromEntries(Object.entries(FC.semi).map(([a, b]) => [b, a]));
function manoNelNodo(chiave, preferite = []) {
  const nodo = dec.nodi[chiave];
  if (!nodo) return null;
  const chiavi = Object.keys(nodo.freq);
  const k = chiavi.find((c) => preferite.includes(c[0] + c[2])) || chiavi[0];
  return [k.slice(0, 2), k.slice(2, 4)].map((c) => c[0] + INVERSA[c[1]]);
}
const casi = [
  ['BB fuori posizione, parla per primo', sitBase({ mie: ['Qc', 'Kh'], heroPos: 'BB', villainPos: 'BTN', ruolo: 'difensore', inPosizione: false }), []],
  ['BTN dopo il check', sitBase({ mie: ['Ac', 'Ad'], heroPos: 'BTN', villainPos: 'BB', ruolo: 'aggressore', inPosizione: true }), ['check']],
  ['BTN contro una puntata piccola', sitBase({ mie: ['Jc', 'Kh'], heroPos: 'BTN', villainPos: 'BB', ruolo: 'aggressore', inPosizione: true, daPagare: 1.8, puntataVillain: 1.8 }), ['bet33']],
  ['BB dopo check e puntata grande', sitBase({ mie: manoNelNodo('check,bet75', ['77', 'KQ']), heroPos: 'BB', villainPos: 'BTN', ruolo: 'difensore', inPosizione: false, daPagare: 4.1, puntataVillain: 4.1 }), ['check', 'bet75']],
  // con la storia del flop (azioniStrada, come la scrivono generatori e simulazione)
  ['BTN di fronte al check-raise (azioniStrada)', sitBase({
    mie: manoNelNodo('check,bet33,raise', ['AA', 'KJ']), heroPos: 'BTN', villainPos: 'BB', ruolo: 'aggressore', inPosizione: true,
    pot: CFG.pot + 3.6, stack: CFG.stack - 1.8, daPagare: 3.6, puntataVillain: 5.4, rilanci: 1, potInizio: CFG.pot, stackInizio: CFG.stack,
    azioniStrada: [{ pos: 'BB', id: 'check', importo: 0 }, { pos: 'BTN', id: 'bet33', importo: 1.8 }, { pos: 'BB', id: 'raise', importo: 5.4 }],
  }), ['check', 'bet33', 'raise']],
  ['BB contro una puntata di misura diversa (3.5bb → la più vicina)', sitBase({
    mie: manoNelNodo('check,bet75', ['KQ', '77']), heroPos: 'BB', villainPos: 'BTN', ruolo: 'difensore', inPosizione: false, daPagare: 3.5, puntataVillain: 3.5,
    azioniStrada: [{ pos: 'BB', id: 'check', importo: 0 }, { pos: 'BTN', id: 'bet50', importo: 3.5 }],
  }), ['check', 'bet75']],
];
for (const [nome, sit, percorsoAtteso] of casi) {
  const r = await strategiaFlopDaLibreria(sit, opz);
  controlla(r !== null, nome + ': trovata');
  if (!r) continue;
  controlla(JSON.stringify(r.percorso) === JSON.stringify(percorsoAtteso), nome + ': percorso ' + JSON.stringify(r.percorso));
  controlla(r.esatto && r.flopUsato === FLOP && r.config === 'singolo_BTN_BB', nome + ': flop esatto e configurazione');
  const fc = formaCanonica(sit.board);
  const mie = applicaSemi(sit.mie, fc.semi);
  const atteso = motore.strategiaDaEstratto(dec, percorsoAtteso, mie);
  const uguali = atteso.freq && Object.keys(atteso.freq).every((k) => Math.abs(atteso.freq[k] - r.freq[k]) < 1e-12);
  controlla(uguali, nome + ': stesse frequenze di strategiaDaEstratto ' + JSON.stringify(r.freq));
  const somma = Object.values(r.freq).reduce((a, b) => a + b, 0);
  controlla(Math.abs(somma - 1) < 0.01, nome + ': frequenze che sommano a 1');
  controlla(Array.isArray(r.azioni) && r.azioni.every((a) => a.id in r.freq), nome + ': azioni coerenti con le frequenze');
}
{
  const prima = letture;
  await strategiaFlopDaLibreria(casi[0][1], opz);
  controlla(letture === prima, 'la seconda volta usa la cache (niente letture)');
}
// flop non in libreria ma simile (K84 bicolore vs K74 arcobaleno: classe diversa → niente, ma K84 arcobaleno sì)
{
  const r = await strategiaFlopDaLibreria(sitBase({ board: ['Kd', '8c', '4h'], mie: ['Qc', 'Kh'], heroPos: 'BB', villainPos: 'BTN', ruolo: 'difensore', inPosizione: false }), opz);
  controlla(r && !r.esatto && r.flopUsato === FLOP && r.mieUsate[0][0] === 'Q' && r.mieUsate[1][0] === 'K', 'K84 arcobaleno usa K74 (esatto: false), KQ resta KQ');
  const r2 = await strategiaFlopDaLibreria(sitBase({ board: ['Kd', '8d', '4h'], mie: ['Qc', 'Kh'], heroPos: 'BB', villainPos: 'BTN', ruolo: 'difensore', inPosizione: false }), opz);
  controlla(r2 === null, 'K84 bicolore: nessun flop della stessa classe → null');
}
// null quando non c'è niente di adatto
{
  const base = { mie: ['Qc', 'Kh'], heroPos: 'BB', villainPos: 'BTN', ruolo: 'difensore', inPosizione: false };
  controlla(await strategiaFlopDaLibreria(sitBase({ ...base, heroPos: 'SB', villainPos: 'BTN', tipoPiatto: '3bet', ruolo: 'aggressore' }), opz) === null, 'configurazione non risolta → null');
  controlla(await strategiaFlopDaLibreria(sitBase({ ...base, heroPos: undefined }), opz) === null, 'senza heroPos → null');
  controlla(await strategiaFlopDaLibreria(sitBase({ ...base, board: ['Kd', '7c', '4h', '2s'], strada: 'turn' }), opz) === null, 'turn → null');
  controlla(await strategiaFlopDaLibreria(sitBase({ ...base, pot: 20.5 }), opz) === null, 'piatto diverso da quello risolto → null');
  controlla(await strategiaFlopDaLibreria(sitBase(base), { ...opz, base: 'vuota/' }) === null, 'libreria assente → null');
}
controlla(puntataPiuVicina(['fold', 'call', 'bet33', 'bet75', 'allin'], 3.5, 5.5, 97.5) === 'bet75', '3.5bb su 5.5 → bet75');
controlla(puntataPiuVicina(['check', 'bet33', 'bet75', 'allin'], 60, 5.5, 97.5) === 'allin', '60bb su 5.5 → allin');
{
  // il nodo di chi non è l'eroe non si usa; una 3bet sul flop (non risolta) → null
  const s = sitBase({ mie: ['Qc', 'Kh'], heroPos: 'BB', villainPos: 'BTN', ruolo: 'difensore', inPosizione: false, percorsoFlop: ['check'] });
  controlla(await strategiaFlopDaLibreria(s, opz) === null, 'percorso che porta al nodo dell\'avversario → null');
  const tre = sitBase({
    mie: ['Qc', 'Kh'], heroPos: 'BB', villainPos: 'BTN', ruolo: 'difensore', inPosizione: false, daPagare: 10.8, puntataVillain: 16.2, rilanci: 2,
    azioniStrada: [{ pos: 'BB', id: 'check', importo: 0 }, { pos: 'BTN', id: 'bet33', importo: 1.8 }, { pos: 'BB', id: 'raise', importo: 5.4 }, { pos: 'BTN', id: 'raise', importo: 16.2 }],
  });
  controlla(await strategiaFlopDaLibreria(tre, opz) === null, 'di fronte a una 3bet sul flop (non risolta) → null');
}
svuotaCacheLibreria();

// ---------------------------------------------------------------------------
sezione('Configurazioni uguali a quelle dell\'app (spot.js)');
{
  const cfgs = new Map(configurazioni().map((c) => [c.nome, c]));
  const r = rngSeme(3);
  let coerenti = 0, n = 0;
  const viste = new Set();
  for (let t = 0; t < 150; t++) {
    const spot = generaSpotPostflop(r, { strada: 'flop' });
    if (spot.sit.strada !== 'flop') continue;
    n++;
    // heroPos e villainPos stanno nella sit (servono a strategiaFlopDaLibreria)
    const nome = configurazioneDa(spot.sit);
    const c = cfgs.get(nome);
    viste.add(nome);
    if (spot.sit.heroPos !== spot.heroPos || spot.sit.villainPos !== spot.villainPos) { n++; continue; }
    if (c && Math.abs(c.pot - spot.sit.potInizio) < 1e-6 && Math.abs(c.stack - spot.sit.stackInizio) < 1e-6 &&
      (spot.sit.inPosizione ? c.ip === spot.heroPos : c.oop === spot.heroPos)) coerenti++;
    else if (n - coerenti <= 3) console.log('  diverso: ' + nome + ' pot ' + spot.sit.pot + ' stack ' + spot.sit.stack + (c ? ' (libreria ' + c.pot + '/' + c.stack + ')' : ' (configurazione sconosciuta)'));
  }
  console.log('  configurazioni viste: ' + [...viste].join(', '));
  controlla(coerenti === n, 'piatto, stack e posizioni coincidono (' + coerenti + '/' + n + ')');
}
{
  // le misure della libreria sono quelle che l'app propone al flop
  const { TAGLIE_LIBRERIA, MAX_RILANCI_LIBRERIA, misurePuntata } = await import('../src/postflop/misure.js');
  const { taglieLibreria } = await import('../tools/flop.mjs');
  const t = taglieLibreria();
  controlla(JSON.stringify(t.taglie.flop.bet) === JSON.stringify(misurePuntata('flop')) && t.taglie === TAGLIE_LIBRERIA && t.maxRilanci === MAX_RILANCI_LIBRERIA,
    'tools/flop.mjs risolve con le misure del flop dell\'app (' + JSON.stringify(t.taglie.flop) + ', rilanci ' + JSON.stringify(t.maxRilanci) + ')');
  const r = rngSeme(9);
  let ok = true;
  for (let i = 0; i < 40; i++) {
    const sp = generaSpotPostflop(r, { strada: 'flop' });
    const { strategiaPostflop } = await import('../src/postflop/strategia.js');
    const ids = strategiaPostflop(sp.sit, { veloce: true }).azioni.map((a) => a.id).filter((id) => /^bet/.test(id));
    if (ids.some((id) => !TAGLIE_LIBRERIA.flop.bet.map((f) => 'bet' + Math.round(f * 100)).includes(id))) ok = false;
  }
  controlla(ok, 'al flop l\'app propone solo le misure della libreria');
}

console.log('\n' + (falliti ? 'FALLITI ' + falliti + ', ' : '') + 'passati ' + passati);
process.exit(falliti ? 1 : 0);
