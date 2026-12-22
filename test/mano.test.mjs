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
let decisioniMultiway = 0;
let decisioniSqueeze = 0;
// azioni postflop viste (id) e decisioni dell'eroe di fronte a un rilancio
const idVisti = {};
let decisioniControRilancio = 0, decisioniControTreBet = 0;
const ID_POSTFLOP = ['check', 'bet33', 'bet50', 'bet75', 'bet125', 'allin', 'fold', 'call', 'raise'];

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
  const totale = 6 * (stato.stackIniziale || 100);
  if (!stato.esito) controlla(quasi(stack + investito, totale), `${etichetta}: in gioco ${stack}+${investito} != ${totale}`);
  else controlla(quasi(stack, totale), `${etichetta}: a fine mano ${stack} != ${totale}`);
  if (stato.post) controlla((stato.post.rilanci || 0) <= 2, `${etichetta}: più di 2 rilanci sulla strada`);
}

function giocaMano(politica, seme, stack = undefined) {
  const rng = rngConSeme(seme);
  const rngEroe = rngConSeme(seme ^ 0x9e3779b9);
  let stato = nuovaMano({ rng, stack });
  controlla(stato.giocatori.every((g) => g.carte && (g.pos === 'SB' || g.pos === 'BB' || g.stack === (stack || 100))), `mano ${seme}: stack iniziali`);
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
    else {
      controlla(!!r.sit && r.sit.board.length === r.board.length, `${etichetta}: sit mancante`);
      controlla(Array.isArray(r.sit?.avversari) && r.sit.avversari.filter((a) => a.inGioco).length === r.numeroGiocatori - 1, `${etichetta}: avversari nella sit`);
      if (r.numeroGiocatori >= 3) decisioniMultiway++;
      for (const id of ids) {
        idVisti[id] = (idVisti[id] || 0) + 1;
        controlla(ID_POSTFLOP.includes(id), `${etichetta}: azione postflop sconosciuta ${id}`);
      }
      const s = r.sit;
      controlla(s.potInizio > 0 && s.stackInizio > 0 && Array.isArray(s.azioniStrada) && Number.isFinite(s.rilanci), `${etichetta}: campi della strada nella sit`);
      if (s.daPagare > 0 && s.rilanci >= 1) decisioniControRilancio++;
      if (s.daPagare > 0 && s.rilanci >= 2) {
        decisioniControTreBet++;
        controlla(!ids.includes('raise') && !ids.includes('allin'), `${etichetta}: rilancio dopo 2 rilanci`);
      }
      if (s.daPagare > 0) controlla(ids.includes('fold') && ids.includes('call'), `${etichetta}: fold/call mancanti`);
      else controlla(ids.includes('check') && !ids.includes('fold'), `${etichetta}: check mancante`);
      const massima = Math.max(0, ...s.azioniStrada.map((a) => a.importo));
      if (s.daPagare > 0) controlla(quasi(massima, s.puntataVillain, 0.011), `${etichetta}: azioniStrada non torna con la puntata`);
    }
    controlla(r.numeroGiocatori >= 2 && r.numeroGiocatori <= 6, `${etichetta}: numeroGiocatori ${r.numeroGiocatori}`);
    if (r.spot && (r.spot.tipo === 'squeeze' || r.spot.tipo === 'vsSqueeze')) decisioniSqueeze++;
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
  controlla(quasi(fine.risultatoHero, hero.stack - (stack || 100)), `${etichetta}: risultatoHero sbagliato`);
  controlla(fine.vincitori.length >= 1, `${etichetta}: nessun vincitore`);
  controlla([0, 3, 4, 5].includes(stato.board.length), `${etichetta}: board di ${stato.board.length} carte`);
  if (fine.showdown) {
    controlla(stato.board.length === 5, `${etichetta}: showdown senza board completo`);
    controlla(fine.showdown.length >= 2 && fine.showdown.length <= 4, `${etichetta}: showdown a ${fine.showdown.length}`);
    controlla(fine.showdown.every((s) => typeof s.mano === 'string'), `${etichetta}: nome mano mancante`);
  }
  const ingioco = stato.giocatori.filter((g) => g.inGioco).length;
  const alFlop = stato.post ? stato.post.iniziali.length : 0;
  controlla(ingioco <= 4, `${etichetta}: ${ingioco} giocatori in gioco`);
  controlla(alFlop === 0 || (alFlop >= 2 && alFlop <= 4), `${etichetta}: ${alFlop} giocatori al flop`);
  controlla(fine.giocatoriAlFlop === alFlop, `${etichetta}: giocatoriAlFlop sbagliato`);
  if (stato.esito.faseFinale !== 'preflop') controlla(alFlop >= 2 && ingioco <= alFlop, `${etichetta}: giocatori postflop`);
  const rie = riepilogo(stato);
  controlla(rie.decisioni.length === stato.decisioni.length, `${etichetta}: riepilogo`);
  return { stato, fine, rie };
}

function lotto(politica, semeBase, mani = MANI, stack = undefined) {
  const fasi = { preflop: 0, flop: 0, turn: 0, river: 0, showdown: 0 };
  const posizioni = {};
  let decisioni = 0;
  let sommaAderenza = 0;
  let maniConDecisioni = 0;
  let netto = 0;
  const avvisi = {};
  const decisioniPerFase = { preflop: 0, flop: 0, turn: 0, river: 0 };
  const alFlop = { 2: 0, 3: 0, 4: 0 };
  const showdownA = { 2: 0, 3: 0, 4: 0 };
  const multi0 = decisioniMultiway, sq0 = decisioniSqueeze;
  const t0 = performance.now();
  for (let i = 0; i < mani; i++) {
    const esito = giocaMano(politica, semeBase + i, stack);
    if (!esito) continue;
    const { stato, fine, rie } = esito;
    if (fine.showdown) fasi.showdown++;
    else fasi[stato.esito.faseFinale]++;
    posizioni[stato.heroPos] = (posizioni[stato.heroPos] || 0) + 1;
    if (stato.post) alFlop[stato.post.iniziali.length]++;
    if (fine.showdown) showdownA[fine.showdown.length]++;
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
  const ms = (performance.now() - t0) / mani;
  return {
    mani,
    fasi,
    posizioni,
    decisioni,
    decisioniPerFase,
    aderenza: maniConDecisioni ? sommaAderenza / maniConDecisioni : null,
    maniConDecisioni,
    bbPer100: (netto / MANI) * 100,
    ms,
    avvisi,
    alFlop,
    showdownA,
    decisioniMultiway: decisioniMultiway - multi0,
    decisioniSqueeze: decisioniSqueeze - sq0,
  };
}

function stampa(nome, r) {
  console.log(`\n== Eroe ${nome}: ${r.mani} mani ==`);
  const fasi = Object.entries(r.fasi).map(([k, v]) => `${k} ${v} (${((v / r.mani) * 100).toFixed(1)}%)`);
  console.log(`  finite: ${fasi.join(', ')}`);
  console.log(`  posizioni eroe: ${JSON.stringify(r.posizioni)}`);
  console.log(`  decisioni dell'eroe: ${r.decisioni} ${JSON.stringify(r.decisioniPerFase)}`);
  console.log(`  aderenza media: ${r.aderenza?.toFixed(3)} su ${r.maniConDecisioni} mani con decisioni`);
  console.log(`  risultato eroe: ${(r.bbPer100 * MANI / r.mani).toFixed(1)} bb/100`);
  const flop = r.alFlop[2] + r.alFlop[3] + r.alFlop[4];
  const quota = (k) => `${r.alFlop[k]} (${((r.alFlop[k] / Math.max(1, flop)) * 100).toFixed(1)}%)`;
  console.log(`  giocatori al flop: 2-way ${quota(2)}, 3-way ${quota(3)}, 4-way ${quota(4)} su ${flop} flop`);
  console.log(`  showdown per numero di giocatori: ${JSON.stringify(r.showdownA)}`);
  console.log(`  decisioni dell'eroe in multiway (postflop): ${r.decisioniMultiway}, preflop squeeze/vsSqueeze: ${r.decisioniSqueeze}`);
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

const gravi = ['strategiaPostflop', 'restringiRange', 'rangeDopo', 'strategia ', 'spot mancante', 'stack diversi'];
for (const r of [gto, caso]) {
  for (const k of Object.keys(r.avvisi)) controlla(!gravi.some((g) => k.startsWith(g)), `avvisi di errore: ${k} x${r.avvisi[k]}`);
}
controlla(gto.aderenza > 0.99, `aderenza GTO troppo bassa: ${gto.aderenza}`);
controlla(caso.aderenza < gto.aderenza - 0.25, `aderenza casuale troppo alta: ${caso.aderenza}`);
{
  // distribuzione credibile dei giocatori al flop (somma dei due lotti)
  const tot = (k) => gto.alFlop[k] + caso.alFlop[k];
  const flop = tot(2) + tot(3) + tot(4);
  controlla(tot(2) / flop > 0.6, `troppo pochi flop testa a testa: ${tot(2)}/${flop}`);
  controlla(tot(3) / flop > 0.02 && tot(3) / flop < 0.35, // range del solver: pochi cold call (rake)
    `quota di flop a tre strana: ${tot(3)}/${flop}`);
  controlla(tot(4) > 0 && tot(4) / flop < 0.08, `quota di flop a quattro strana: ${tot(4)}/${flop}`);
  controlla(tot(4) < tot(3), 'i flop a quattro devono essere meno di quelli a tre');
  controlla(gto.decisioniMultiway + caso.decisioniMultiway > 0, "l'eroe non decide mai in multiway");
  controlla(gto.decisioniSqueeze + caso.decisioniSqueeze > 0, "l'eroe non affronta mai squeeze/vsSqueeze");
  controlla(gto.showdownA[3] + caso.showdownA[3] > 0, 'nessuno showdown a tre');
}
for (const f of ['preflop', 'flop', 'turn', 'river', 'showdown']) {
  controlla(gto.fasi[f] + caso.fasi[f] > 0, `nessuna mano finita a ${f}`);
}

// misure e rilanci nuovi
console.log(`\n  azioni postflop offerte all'eroe: ${JSON.stringify(idVisti)}`);
console.log(`  decisioni di fronte a un rilancio: ${decisioniControRilancio}, di fronte a una 3bet: ${decisioniControTreBet}`);
for (const id of ['bet50', 'bet125', 'allin', 'raise']) controlla(idVisti[id] > 0, `l'eroe non vede mai ${id}`);
controlla(decisioniControRilancio > 0, "l'eroe non affronta mai un rilancio postflop");

// stack diversi da 100
for (const S of [40, 150]) {
  const l = lotto('casuale', 900000 + S, 300, S);
  stampa(`casuale con stack ${S}bb`, l);
  controlla(l.fasi.showdown > 0, `stack ${S}: nessuno showdown`);
}
{
  // con 40bb lo SPR è basso: l'all-in compare spesso fra le azioni postflop
  const prima = idVisti.allin || 0;
  lotto('gto', 950000, 200, 40);
  controlla((idVisti.allin || 0) > prima, 'con 40bb l\'all-in compare fra le azioni postflop');
}

{
  // range di inizio strada per il solver: alla prima azione della strada coincidono con quelli di
  // ora; di fronte a una puntata il range di chi ha puntato è già ristretto, quello di inizio no
  let viste = 0, primaAzione = 0, ristretti = 0;
  const rng = rngConSeme(4242);
  for (let m = 0; m < 300 && viste < 60; m++) {
    const stato = nuovaMano({ rng });
    for (let k = 0; k < 60; k++) {
      const r = avanza(stato);
      if (r.tipo === 'fine') break;
      const sit = r.sit;
      if (sit && sit.numeroGiocatori === 2 && sit.board?.length >= 3) {
        viste++;
        controlla(sit.rangeHeroInizio && sit.rangeVillainInizio, `sit ${r.fase} senza range di inizio strada`);
        if (!sit.azioniStrada.length) {
          primaAzione++;
          controlla(sit.rangeHeroInizio === sit.rangeHero && sit.rangeVillainInizio === sit.rangeVillain,
            `${r.fase}: prima azione della strada con range di inizio diversi da quelli di ora`);
        }
        if (sit.daPagare > 0 && sit.rangeVillainInizio !== sit.rangeVillain) ristretti++;
      }
      const ids = r.azioni.map((x) => x.id);
      agisciHero(stato, ids.includes('call') ? 'call' : ids.includes('check') ? 'check' : ids[0]);
    }
  }
  controlla(viste >= 30 && primaAzione > 0 && ristretti > 0, `range di inizio strada: ${viste} decisioni, ${primaAzione} prime azioni, ${ristretti} con range dell'avversario già ristretto`);
  console.log(`range di inizio strada: ${viste} decisioni testa a testa, ${ristretti} di fronte a una puntata col range avversario già ristretto`);
}

if (errori) {
  console.log(`\nFALLITO: ${errori} controlli sbagliati`);
  for (const m of primiErrori) console.log('  - ' + m);
  process.exit(1);
}
console.log('\nOK: tutti i controlli passati');
