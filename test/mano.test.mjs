// Test della simulazione della mano completa (src/mano/simula.js).
// Uso: node test/mano.test.mjs   (niente librerie)
//
// Gioca 2000 mani con un eroe "GTO" (sceglie sempre l'azione a frequenza più
// alta) e 2000 con un eroe che sceglie a caso, e controlla i conti: carte mai
// duplicate, stack mai negativi, 600bb totali a fine mano, ogni mano finisce,
// lo stato resta serializzabile in JSON.

import { nuovaMano, avanza, agisciHero, riepilogo } from '../src/mano/simula.js';

const MANI = Number(process.argv[2]) || 2000;

function rngConSeme(seme) {
  let s = seme >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let errori = 0;
const primiErrori = [];
function controlla(cond, msg) {
  if (!cond) {
    errori++;
    if (primiErrori.length < 15) primiErrori.push(msg);
  }
}

const quasi = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

function controllaCarte(stato, etichetta) {
  const tutte = [...stato.giocatori.flatMap((g) => g.carte), ...stato.board, ...stato.mazzo];
  const set = new Set(tutte);
  controlla(tutte.length === 52, `${etichetta}: ${tutte.length} carte invece di 52`);
  controlla(set.size === tutte.length, `${etichetta}: carte duplicate`);
  for (const c of tutte) controlla(typeof c === 'string' && c.length === 2, `${etichetta}: carta strana ${c}`);
}

function controllaFiches(stato, etichetta) {
  const stack = stato.giocatori.reduce((s, g) => s + g.stack, 0);
  const investito = stato.giocatori.reduce((s, g) => s + g.investito, 0);
  for (const g of stato.giocatori) {
    controlla(g.stack >= -1e-9, `${etichetta}: stack negativo ${g.pos} ${g.stack}`);
    controlla(g.puntataStrada >= -1e-9 && g.puntataStrada <= g.investito + 1e-9, `${etichetta}: puntata strana ${g.pos}`);
  }
  if (!stato.esito) controlla(quasi(stack + investito, 600), `${etichetta}: in gioco ${stack}+${investito} != 600`);
  else controlla(quasi(stack, 600), `${etichetta}: a fine mano ${stack} != 600`);
}

function giocaMano(politica, seme) {
  const rng = rngConSeme(seme);
  const rngEroe = rngConSeme(seme ^ 0x9e3779b9);
  let stato = nuovaMano({ rng });
  const etichetta = `mano ${seme} (${stato.heroPos})`;
  controllaCarte(stato, etichetta);
  let fine = null;
  for (let passi = 0; passi < 60; passi++) {
    const r = avanza(stato);
    controllaFiches(stato, etichetta);
    if (r.tipo === 'fine') {
      fine = r;
      break;
    }
    controlla(r.tipo === 'decisione', `${etichetta}: tipo ${r.tipo}`);
    const ids = r.azioni.map((a) => a.id);
    controlla(ids.length >= 2, `${etichetta}: solo ${ids.length} azioni`);
    const somma = ids.reduce((s, id) => s + (r.freqGTO[id] ?? NaN), 0);
    controlla(quasi(somma, 1, 1e-6), `${etichetta}: freq GTO sommano ${somma}`);
    controlla(Object.keys(r.freqGTO).every((id) => ids.includes(id)), `${etichetta}: freq per azioni non offerte`);
    controlla(r.azioni.every((a) => typeof a.etichetta === 'string' && a.etichetta), `${etichetta}: etichetta mancante`);
    controlla(r.tavolo.length === 6 && r.tavolo.filter((t) => t.eHero).length === 1, `${etichetta}: tavolo strano`);
    controlla(r.storia.length > 0, `${etichetta}: storia vuota`);
    if (r.fase === 'preflop') controlla(!!r.spot, `${etichetta}: spot mancante`);
    else controlla(!!r.sit && r.sit.board.length === r.board.length, `${etichetta}: sit mancante`);
    // chiamare due volte avanza mentre si aspetta l'eroe non cambia niente
    const r2 = avanza(stato);
    controlla(JSON.stringify(r2) === JSON.stringify(r), `${etichetta}: avanza non idempotente`);

    let id;
    if (politica === 'gto') {
      id = ids.reduce((best, x) => (r.freqGTO[x] > r.freqGTO[best] ? x : best), ids[0]);
    } else {
      id = ids[Math.floor(rngEroe() * ids.length)];
    }
    agisciHero(stato, id);
    // ogni tanto salva e ricarica lo stato come farebbe l'interfaccia
    if (passi % 2 === 0) stato = JSON.parse(JSON.stringify(stato));
  }
  controlla(!!fine, `${etichetta}: la mano non finisce`);
  if (!fine) return null;
  controllaCarte(stato, etichetta);
  controllaFiches(stato, etichetta);
  const hero = stato.giocatori.find((g) => g.eHero);
  controlla(quasi(fine.risultatoHero, hero.stack - 100), `${etichetta}: risultatoHero sbagliato`);
  controlla(fine.vincitori.length >= 1, `${etichetta}: nessun vincitore`);
  controlla([0, 3, 4, 5].includes(stato.board.length), `${etichetta}: board di ${stato.board.length} carte`);
  if (fine.showdown) {
    controlla(stato.board.length === 5, `${etichetta}: showdown senza board completo`);
    controlla(fine.showdown.length === 2, `${etichetta}: showdown a ${fine.showdown.length}`);
    controlla(fine.showdown.every((s) => typeof s.mano === 'string'), `${etichetta}: nome mano mancante`);
  }
  const ingioco = stato.giocatori.filter((g) => g.inGioco).length;
  controlla(ingioco <= 2 || stato.esito.faseFinale === 'preflop', `${etichetta}: ${ingioco} giocatori in gioco`);
  if (stato.esito.faseFinale !== 'preflop') controlla(ingioco <= 2, `${etichetta}: multiway postflop`);
  const rie = riepilogo(stato);
  controlla(rie.decisioni.length === stato.decisioni.length, `${etichetta}: riepilogo`);
  return { stato, fine, rie };
}

function lotto(politica, semeBase) {
  const fasi = { preflop: 0, flop: 0, turn: 0, river: 0, showdown: 0 };
  const posizioni = {};
  let decisioni = 0;
  let sommaAderenza = 0;
  let maniConDecisioni = 0;
  let netto = 0;
  const avvisi = {};
  const decisioniPerFase = { preflop: 0, flop: 0, turn: 0, river: 0 };
  const t0 = performance.now();
  for (let i = 0; i < MANI; i++) {
    const esito = giocaMano(politica, semeBase + i);
    if (!esito) continue;
    const { stato, fine, rie } = esito;
    if (fine.showdown) fasi.showdown++;
    else fasi[stato.esito.faseFinale]++;
    posizioni[stato.heroPos] = (posizioni[stato.heroPos] || 0) + 1;
    decisioni += rie.decisioni.length;
    for (const d of rie.decisioni) decisioniPerFase[d.fase]++;
    if (rie.aderenza !== null) {
      sommaAderenza += rie.aderenza;
      maniConDecisioni++;
    }
    netto += rie.risultatoHero;
    for (const a of stato.avvisi) {
      const k = a.split(':')[0];
      avvisi[k] = (avvisi[k] || 0) + 1;
    }
  }
  const ms = (performance.now() - t0) / MANI;
  return {
    fasi,
    posizioni,
    decisioni,
    decisioniPerFase,
    aderenza: maniConDecisioni ? sommaAderenza / maniConDecisioni : null,
    maniConDecisioni,
    bbPer100: (netto / MANI) * 100,
    ms,
    avvisi,
  };
}

function stampa(nome, r) {
  console.log(`\n== Eroe ${nome}: ${MANI} mani ==`);
  const fasi = Object.entries(r.fasi).map(([k, v]) => `${k} ${v} (${((v / MANI) * 100).toFixed(1)}%)`);
  console.log(`  finite: ${fasi.join(', ')}`);
  console.log(`  posizioni eroe: ${JSON.stringify(r.posizioni)}`);
  console.log(`  decisioni dell'eroe: ${r.decisioni} ${JSON.stringify(r.decisioniPerFase)}`);
  console.log(`  aderenza media: ${r.aderenza?.toFixed(3)} su ${r.maniConDecisioni} mani con decisioni`);
  console.log(`  risultato eroe: ${r.bbPer100.toFixed(1)} bb/100`);
  console.log(`  tempo medio per mano: ${r.ms.toFixed(1)} ms`);
  if (Object.keys(r.avvisi).length) console.log(`  avvisi: ${JSON.stringify(r.avvisi)}`);
}

// ---- carte forzate
{
  const stato = nuovaMano({
    heroPos: 'BTN',
    rng: rngConSeme(7),
    mani: { BTN: ['As', 'Ah'], BB: ['Kd', 'Kc'], board: ['2c', '7d', 'Jh', '3s', '9c'] },
  });
  controlla(stato.heroPos === 'BTN', 'forzate: heroPos');
  controlla(stato.giocatori.find((g) => g.pos === 'BTN').carte.join() === 'As,Ah', 'forzate: carte BTN');
  controlla(stato.giocatori.find((g) => g.pos === 'BB').carte.join() === 'Kd,Kc', 'forzate: carte BB');
  controlla(stato.mazzo.slice(0, 5).join() === '2c,7d,Jh,3s,9c', 'forzate: board in cima al mazzo');
  controllaCarte(stato, 'forzate');
  let errore = null;
  try {
    agisciHero(stato, 'raise');
  } catch (e) {
    errore = e;
  }
  controlla(!!errore, "forzate: agisciHero senza decisione dovrebbe dare errore");
}

const gto = lotto('gto', 1000);
stampa('GTO (azione più frequente)', gto);
const caso = lotto('casuale', 500000);
stampa('casuale', caso);

const gravi = ['strategiaPostflop', 'restringiRange', 'rangeDopo', 'strategia preflop'];
for (const r of [gto, caso]) {
  for (const k of Object.keys(r.avvisi)) controlla(!gravi.some((g) => k.startsWith(g)), `avvisi di errore: ${k} x${r.avvisi[k]}`);
}
controlla(gto.aderenza > 0.99, `aderenza GTO troppo bassa: ${gto.aderenza}`);
controlla(caso.aderenza < gto.aderenza - 0.25, `aderenza casuale troppo alta: ${caso.aderenza}`);
for (const f of ['preflop', 'flop', 'turn', 'river', 'showdown']) {
  controlla(gto.fasi[f] + caso.fasi[f] > 0, `nessuna mano finita a ${f}`);
}

if (errori) {
  console.log(`\nFALLITO: ${errori} controlli sbagliati`);
  for (const m of primiErrori) console.log('  - ' + m);
  process.exit(1);
}
console.log('\nOK: tutti i controlli passati');
