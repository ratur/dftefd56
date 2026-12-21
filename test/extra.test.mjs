// Test di spiegazioni preflop e traguardi: node test/extra.test.mjs
import { spiegaPreflop, classificaPreflop } from '../src/allenamento/spiegazioni.js';
import { TRAGUARDI, nuoviTraguardi, livelloDaXp, xpPerLivello, migraTraguardi } from '../src/traguardi.js';
import { spotValidi, strategia } from '../src/motore/range.js';
import { TUTTE_LE_MANI } from '../src/motore/carte.js';

let ok = 0, ko = 0;
function verifica(cond, descr) {
  if (cond) ok++;
  else { ko++; console.log('  FALLITO: ' + descr); }
}
function sezione(t) { console.log('\n== ' + t); }

function rngSeme(seme) {
  let a = seme >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function testoValido(t) {
  return typeof t === 'string' && t.trim().length > 20 && !/undefined|NaN|null|\$\{|\[object/.test(t);
}

// --- Spiegazioni -------------------------------------------------------------
sezione('Spiegazioni preflop: tutti gli spot, tutte le mani, frequenze vere');
const spots = spotValidi();
let contati = 0;
const viste = new Set();
for (const spot of spots) {
  const strat = strategia(spot);
  for (const m of TUTTE_LE_MANI) {
    const freq = strat.freq[m];
    const t = spiegaPreflop(spot, m, spot.tipo === 'rfi' ? { fold: freq.fold, raise: freq.raise } : freq);
    contati++;
    viste.add(t);
    if (!testoValido(t)) verifica(false, `${spot.tipo} ${spot.hero} vs ${spot.villain} ${m}: "${t}"`);
    else ok++;
    // stabile: stessa risposta a ogni chiamata
    if (t !== spiegaPreflop(spot, m, spot.tipo === 'rfi' ? { fold: freq.fold, raise: freq.raise } : freq)) {
      verifica(false, `non deterministica: ${spot.tipo} ${spot.hero} ${m}`);
    }
  }
}
console.log(`  ${contati} spiegazioni con frequenze vere, ${viste.size} testi diversi`);
verifica(viste.size > 300, 'abbastanza varietà nei testi');

sezione('Spiegazioni preflop: frequenze inventate (pure, miste, al bordo, strane)');
const rng = rngSeme(7);
const freqTipo = [
  () => ({ fold: 1, call: 0, raise: 0 }),
  () => ({ fold: 0, call: 1, raise: 0 }),
  () => ({ fold: 0, call: 0, raise: 1 }),
  () => ({ fold: 0.5, call: 0.5, raise: 0 }),
  () => ({ fold: 0.3, call: 0.35, raise: 0.35 }),
  () => ({ fold: 0.1, call: 0.9, raise: 0 }),
  () => ({ fold: 0, call: 0.08, raise: 0.92 }),
  () => { const a = rng(), b = rng() * (1 - a); return { fold: a, call: b, raise: 1 - a - b }; },
  () => ({}),
  () => ({ fold: NaN, call: undefined, raise: 0.4 }),
];
let inventate = 0;
for (let i = 0; i < 6000; i++) {
  const spot = spots[Math.floor(rng() * spots.length)];
  const m = TUTTE_LE_MANI[Math.floor(rng() * TUTTE_LE_MANI.length)];
  const f = freqTipo[Math.floor(rng() * freqTipo.length)]();
  const t = spiegaPreflop(spot, m, f);
  inventate++;
  verifica(testoValido(t), `${spot.tipo} ${spot.hero} ${m} ${JSON.stringify(f)}: "${t}"`);
}
console.log(`  ${inventate} spiegazioni con frequenze inventate`);
verifica(testoValido(spiegaPreflop({ tipo: 'rfi', hero: 'UTG' }, 'AA', { fold: 0, raise: 1 })), 'rfi senza villain');
verifica(testoValido(spiegaPreflop({}, '', null)), 'input vuoti non rompono');

sezione('Spiegazioni: la mano mista lo dice');
verifica(/mista|non c'è una risposta unica/i.test(spiegaPreflop({ tipo: 'vsOpen', hero: 'BTN', villain: 'CO' }, 'A5s', { fold: 0.3, call: 0.3, raise: 0.4 })), 'mista riconosciuta');
verifica(/bordo|limite/i.test(spiegaPreflop({ tipo: 'rfi', hero: 'CO' }, 'K9o', { fold: 0.1, raise: 0.9 })), 'bordo riconosciuto');
verifica(/BB|prezzo/.test(spiegaPreflop({ tipo: 'vsOpen', hero: 'BB', villain: 'BTN' }, 'J7s', { fold: 0, call: 1, raise: 0 })), 'BB che difende parla del prezzo');
verifica(/AK|KQ/.test(spiegaPreflop({ tipo: 'vsOpen', hero: 'CO', villain: 'UTG' }, 'KJo', { fold: 1, call: 0, raise: 0 })), 'KJo dominata da AK/KQ');

sezione('Classificazione mani');
const attese = {
  AA: 'coppiaPremium', QQ: 'coppiaPremium', JJ: 'coppiaAlta', '77': 'coppiaMedia', '22': 'coppiaBassa',
  AKs: 'AK', AKo: 'AK', AQs: 'assoSuitedAlto', A5s: 'assoRuota', A8s: 'assoSuitedMedio', AJo: 'assoOffAlto', A7o: 'assoOffDebole',
  KQs: 'broadwaySuited', KJo: 'broadwayOff', T9s: 'suitedConnector', '86s': 'suitedGapper', K5s: 'reSuited', Q4s: 'suitedDebole',
  T9o: 'offConnesso', K8o: 'offAlta', '72o': 'offDebole',
};
for (const [m, cat] of Object.entries(attese)) verifica(classificaPreflop(m).cat === cat, `${m} → ${cat} (è ${classificaPreflop(m).cat})`);

sezione('15 esempi');
const esempi = [
  [{ tipo: 'rfi', hero: 'UTG' }, 'AA'],
  [{ tipo: 'rfi', hero: 'UTG' }, '76s'],
  [{ tipo: 'rfi', hero: 'BTN' }, 'K8o'],
  [{ tipo: 'rfi', hero: 'SB' }, '22'],
  [{ tipo: 'rfi', hero: 'HJ' }, 'A4s'],
  [{ tipo: 'vsOpen', hero: 'BB', villain: 'BTN' }, 'J7s'],
  [{ tipo: 'vsOpen', hero: 'CO', villain: 'UTG' }, 'KJo'],
  [{ tipo: 'vsOpen', hero: 'SB', villain: 'CO' }, 'T9s'],
  [{ tipo: 'vsOpen', hero: 'BTN', villain: 'CO' }, 'A5s'],
  [{ tipo: 'vsOpen', hero: 'BTN', villain: 'HJ' }, '66'],
  [{ tipo: 'vs3bet', hero: 'CO', villain: 'BTN' }, '44'],
  [{ tipo: 'vs3bet', hero: 'BTN', villain: 'BB' }, 'KQs'],
  [{ tipo: 'vs3bet', hero: 'UTG', villain: 'SB' }, 'A5s'],
  [{ tipo: 'vs4bet', hero: 'BTN', villain: 'CO' }, 'QQ'],
  [{ tipo: 'vs4bet', hero: 'BB', villain: 'SB' }, 'A4s'],
];
esempi.forEach(([spot, m], i) => {
  const s = strategia(spot).freq[m];
  const f = spot.tipo === 'rfi' ? { fold: s.fold, raise: s.raise } : s;
  const fr = Object.entries(f).map(([k, v]) => `${k} ${Math.round(v * 100)}%`).join(', ');
  console.log(`${String(i + 1).padStart(2)}. ${spot.tipo} ${spot.hero}${spot.villain ? ' vs ' + spot.villain : ''} ${m} [${fr}]\n    ${spiegaPreflop(spot, m, f)}`);
});

// --- Traguardi ---------------------------------------------------------------
sezione('Traguardi: struttura');
const ids = new Set();
for (const t of TRAGUARDI) {
  verifica(!ids.has(t.id), 'id unico ' + t.id);
  ids.add(t.id);
  verifica(t.nome && t.descrizione && t.icona, 'campi testuali ' + t.id);
  verifica(['bronzo', 'argento', 'oro'].includes(t.livello), 'livello ' + t.id);
  verifica(typeof t.controlla === 'function' && typeof t.progresso === 'function', 'funzioni ' + t.id);
}
console.log(`  ${TRAGUARDI.length} traguardi`);
verifica(TRAGUARDI.length >= 25 && TRAGUARDI.length <= 35, 'fra 25 e 35 traguardi');

function vuoto() {
  return {
    xp: 0, elo: { preflop: 1000, postflop: 1000, mano: 1000 }, partite: { preflop: 0, postflop: 0, mano: 0 },
    serie: 0, serieMigliore: 0, giorni: {}, ultimoGiorno: null, giorniDiFila: 0, categorie: {},
    errori: [], storico: [], mani: { giocate: 0, bb: 0, aderenzaTot: 0 },
  };
}
const idDi = (lista) => lista.map((t) => t.id).sort();

function progressiFiniti(stato, nome) {
  for (const t of TRAGUARDI) {
    const p = t.progresso(stato);
    verifica(p && Number.isFinite(p.ora) && Number.isFinite(p.obiettivo) && p.obiettivo > 0 && p.ora >= 0 && p.ora <= p.obiettivo,
      `progresso finito ${t.id} su ${nome}: ${JSON.stringify(p)}`);
  }
}

sezione('Traguardi: stato vuoto');
verifica(nuoviTraguardi(vuoto()).length === 0, 'stato vuoto → nessun traguardo (' + idDi(nuoviTraguardi(vuoto())) + ')');
verifica(nuoviTraguardi({}).length === 0, 'oggetto {} → nessun traguardo');
verifica(nuoviTraguardi(undefined).length === 0, 'undefined → nessun traguardo');
progressiFiniti(vuoto(), 'vuoto');
progressiFiniti({}, '{}');

sezione('Traguardi: livelli XP');
verifica(livelloDaXp(0) === 1, 'livello 1 con 0 XP');
verifica(livelloDaXp(xpPerLivello(1)) === 2, 'livello 2 appena superata la soglia');
verifica(livelloDaXp(xpPerLivello(1) - 1) === 1, 'livello 1 sotto la soglia');

sezione('Traguardi: stati finti');
{
  const s = vuoto();
  s.partite.preflop = 1;
  verifica(JSON.stringify(idDi(nuoviTraguardi(s))) === JSON.stringify(['decisioni-1']), 'prima decisione → solo Seduto al tavolo');
  s.traguardi = { 'decisioni-1': 123 };
  verifica(nuoviTraguardi(s).length === 0, 'già sbloccato non torna');
}
{
  const s = vuoto();
  s.partite = { preflop: 700, postflop: 250, mano: 60 }; // 1010
  s.serieMigliore = 27;
  s.elo = { preflop: 1450, postflop: 1210, mano: 1100 };
  s.xp = 11500; // livello 15 (con la curva nuova servono 11470 XP)
  const n = idDi(nuoviTraguardi(s));
  for (const id of ['decisioni-1', 'decisioni-100', 'decisioni-1000', 'serie-10', 'serie-25', 'elo-preflop-oro', 'elo-preflop-platino', 'elo-preflop-diamante', 'elo-postflop-oro', 'elo-mano-oro', 'livello-5', 'livello-15']) {
    verifica(n.includes(id), 'sblocca ' + id);
  }
  for (const id of ['decisioni-5000', 'serie-50', 'elo-preflop-maestro', 'elo-postflop-platino', 'elo-mano-maestro', 'livello-30', 'muro-bb']) {
    verifica(!n.includes(id), 'non sblocca ' + id);
  }
  progressiFiniti(s, 'medio');
}
{
  const s = vuoto();
  s.categorie['pre:vsOpen:BB'] = { n: 60, punti: 52, errori: 3, modo: 'preflop' }; // 86.7%
  s.categorie['pre:rfi:BTN'] = { n: 60, punti: 48, errori: 6, modo: 'preflop' }; // 80% → no
  s.categorie['pre:vs4bet:CO'] = { n: 20, punti: 17 };
  s.categorie['pre:vs4bet:BB'] = { n: 15, punti: 13 }; // 35 a 85.7%
  s.categorie['post:river:aggressore:ip'] = { n: 25, punti: 22 };
  s.categorie['post:river:difesa:oop'] = { n: 10, punti: 9 }; // 35 < 40 → no
  for (const p of ['UTG', 'HJ', 'CO', 'SB']) s.categorie['pre:rfi:' + p] = { n: 12, punti: 10 };
  for (const p of ['HJ', 'CO', 'BTN', 'SB']) s.categorie['pre:vsOpen:' + p] = { n: 9, punti: 8 }; // BB ha 60, gli altri 9 → no
  s.partite.preflop = 300;
  const n = idDi(nuoviTraguardi(s));
  verifica(n.includes('muro-bb'), 'Muro del BB');
  verifica(!n.includes('ladro-bui'), 'Ladro di bui no (80%)');
  verifica(n.includes('ghiaccio-4bet'), 'Sangue freddo (somma 4bet)');
  verifica(!n.includes('river-pulito'), 'river no (poche decisioni)');
  verifica(n.includes('giro-tavolo'), 'Giro del tavolo');
  verifica(!n.includes('difesa-totale'), 'Difesa a zona no');
  const muro = TRAGUARDI.find((t) => t.id === 'muro-bb');
  verifica(muro.progresso(s).ora === 85 && muro.progresso(s).obiettivo === 85, 'progresso Muro pieno');
  const ladro = TRAGUARDI.find((t) => t.id === 'ladro-bui');
  verifica(ladro.progresso(s).ora === 80, 'progresso Ladro all\'80%');
  progressiFiniti(s, 'categorie');
}
{
  const s = vuoto();
  s.giorni = {
    '2026-12-01': { decisioni: 10, punti: 8 }, '2026-12-02': { decisioni: 30, punti: 25 },
    '2026-12-03': { decisioni: 120, punti: 100 }, '2026-12-05': { decisioni: 5, punti: 4 },
  };
  s.giorniDiFila = 1;
  s.partite.preflop = 165;
  s.storico = [
    ...Array(16).fill({ esito: 'perfetto' }), { esito: 'errore' }, ...Array(3).fill({ esito: 'perfetto' }),
  ];
  s.mani = { giocate: 25, bb: 130, aderenzaTot: 22 }; // 88%
  const n = idDi(nuoviTraguardi(s));
  verifica(n.includes('giorni-3') && !n.includes('giorni-7'), 'tre giorni di fila calcolati dalle date');
  verifica(n.includes('maratona'), 'maratona 100 in un giorno');
  verifica(n.includes('perfetti-15'), '15 perfetti di fila dallo storico');
  verifica(n.includes('mani-10') && !n.includes('mani-100'), 'mani complete 10 sì, 100 no');
  verifica(n.includes('aderenza-alta'), 'aderenza alta');
  verifica(n.includes('bb-100'), 'buy-in vinto');
  progressiFiniti(s, 'giorni e mani');
}
{
  // stato estremo / rovinato
  const s = { xp: 1e7, elo: { preflop: 2500, postflop: NaN }, partite: { preflop: 'x' }, mani: { giocate: 1e4, bb: -500, aderenzaTot: 9000 }, categorie: { 'pre:rfi:UTG': null }, giorni: { 'boh': {} }, storico: [null] };
  const n = idDi(nuoviTraguardi(s));
  verifica(n.includes('livello-30') && n.includes('elo-preflop-maestro') && !n.includes('bb-100'), 'stato estremo gestito');
  progressiFiniti(s, 'estremo');
}

sezione('Traguardi: migrazione delle soglie ELO vecchie');
{
  const m = migraTraguardi({ 'elo-preflop-1200': 5, 'elo-preflop-1800': 6, 'elo-mano-1600': 7, 'decisioni-1': 1, 'elo-postflop-oro': 9, 'elo-postflop-1200': 8 });
  verifica(m['elo-preflop-oro'] === 5 && m['elo-preflop-maestro'] === 6 && m['elo-mano-maestro'] === 7, 'id vecchi → fasce');
  verifica(m['decisioni-1'] === 1 && m['elo-postflop-oro'] === 9, 'gli altri restano (e non si sovrascrive)');
  verifica(!Object.keys(m).some((k) => /^elo-\w+-\d+$/.test(k)), 'nessun id vecchio rimasto');
  verifica(Object.keys(m).every((k) => TRAGUARDI.some((t) => t.id === k)), 'tutti gli id esistono');
}

console.log('\n== Elenco traguardi');
for (const t of TRAGUARDI) console.log(`  ${t.icona} ${t.nome} [${t.livello}] — ${t.descrizione}`);

console.log(`\nRisultato: ${ok} ok, ${ko} falliti`);
process.exit(ko ? 1 : 0);
