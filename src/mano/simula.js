// Simulazione di una mano completa di No-Limit Hold'em cash 6-max (100bb di default,
// oppure nuovaMano({ stack }) con 40, 60, 150...).
//
// Si gioca una mano intera a sei: gli avversari agiscono da soli secondo la
// strategia (preflop con le tabelle di range.js, postflop con strategiaPostflop
// o strategiaMultiway "veloce"); a ogni decisione dell'eroe si mostra cosa
// farebbe il GTO e alla fine si misura quanto ci si è attenuti.
//
// PREFLOP (regole e semplificazioni):
//  - Il primo che entra apre (spot rfi). Niente limp: in rfi le azioni sono
//    solo fold o raise.
//  - Dopo l'apertura chi parla usa vsOpen se nessuno ha ancora chiamato, lo
//    spot squeeze (contro apertura + caller) se qualcuno ha chiamato. Con due
//    caller chi parla dopo usa comunque squeeze col PRIMO caller come caller
//    (semplificazione: non ci sono tabelle per apertura + due call).
//  - Al massimo 4 giocatori vedono il flop: con apertura + 3 call tutti gli
//    altri foldano.
//  - Dopo una 3bet "normale" (vsOpen raise) chi parla dopo folda (niente cold
//    call né cold 4bet) e l'apritore usa vs3bet. Dopo uno squeeze chi parla
//    dopo folda; l'apritore e poi i caller rispondono con vsSqueeze (il ruolo
//    'caller' è pensato per quando l'apritore ha foldato: se l'apritore ha
//    chiamato lo si usa lo stesso).
//  - Dopo una 4bet tutti gli altri foldano (anche chi aveva già chiamato lo
//    squeeze) e chi aveva fatto 3bet/squeeze usa vs4bet contro chi ha fatto la
//    4bet. Un 5bet è all-in e chi ha fatto la 4bet lo chiama sempre
//    (automatico): si scoprono le carte e si va a showdown.
//  - Regola dell'eroe: se l'eroe deve ancora parlare dopo l'apertura, chi sta
//    fra l'apritore e l'eroe non rilancia mai (le sue 3bet/squeeze diventano
//    fold; il call resta con la frequenza GTO), così l'eroe affronta sempre uno
//    spot che esiste nelle tabelle (vsOpen o squeeze). Se nel piatto ci sono già
//    3 giocatori prima dell'eroe, quelli fra loro e l'eroe foldano, così l'eroe
//    può sempre entrare (al massimo da quarto). Se l'eroe folda, quelli dopo di
//    lui riprendono a giocare normalmente.
//  - Se tutti foldano fino al BB, il BB vince i bui.
//  - Il 5bet è sempre all-in (con qualsiasi stack).
//  - Flat call dello SB su un'apertura: se range.js ha le tabelle (squeeze con
//    caller SB, vsSqueeze per lo SB) si usano; se mancano, chi parla dopo gioca
//    vsOpen senza rilancio e lo SB che deve rispondere a uno squeeze usa come
//    ripiego la tabella vs3bet contro lo squeezer (solo fold o call; l'eroe in
//    quel caso folda, come prima). Tutto con avvisi in stato.avvisi.
//
// POSTFLOP:
//  - Ordine di parola SB, BB, UTG, HJ, CO, BTN. Le misure sono quelle di
//    src/postflop/misure.js (le stesse del solver): senza puntata da pagare
//    check / bet33 o bet50 / bet75 / bet125 (turn e river) / allin, di fronte a
//    una puntata fold / call / raise (3x) / allin. Al massimo 2 rilanci per
//    strada (puntata, rilancio, 3bet o all-in): dopo il secondo si può solo
//    foldare o chiamare. Fra queste si offrono solo quelle che la strategia
//    propone (per es. l'all-in compare solo se lo stack è al massimo 2 volte il
//    piatto); gli importi di bet e raise sono quelli del modulo postflop.
//  - La `sit` postflop ha anche potInizio, stackInizio, rilanci e azioniStrada
//    ([{ pos, id, importo }], importo = totale sulla strada): il solver ne ricava
//    il percorso nell'albero. Testa a testa ha anche rangeHeroInizio e
//    rangeVillainInizio (range di inizio strada, la radice del solver), mentre
//    rangeHero/rangeVillain sono già ristretti dalle azioni della strada.
//  - Con 2 giocatori in gioco si usa strategiaPostflop (testa a testa), con 3 o
//    4 strategiaMultiway (approssimata, vedi src/postflop/multiway.js). Se in un
//    piatto a tre uno folda, da lì si gioca testa a testa.
//  - Quando uno è all-in e gli altri hanno chiamato si scoprono le carte rimaste.
//  - Il range "pubblico" di ciascuno è sempre quello del GTO per l'azione fatta
//    (anche se l'eroe ha giocato fuori strategia).
//
// CONTI: tutto in bb, arrotondato al centesimo a ogni passaggio. Il piccolo
// buio è 0.5, il grande 1, gli stack partono da 100 (o dallo stack scelto). Niente side pot, e non
// servono: chi arriva al flop ha messo tutti la stessa cifra (ognuno ha
// pareggiato l'ultimo rilancio), quindi gli stack di chi è in gioco sono uguali
// e restano uguali (ogni strada finisce con tutti allo stesso importo); un
// all-in è sempre della stessa misura per tutti. Se per qualche motivo non
// fosse così, l'eventuale eccedenza non chiamata torna a chi l'ha puntata.
//
// STATO: oggetto semplice serializzabile in JSON. Anche il generatore casuale è
// dentro lo stato (campo `seme`), così una mano salvata e ricaricata riprende
// esattamente da dove era.

import { nuovoMazzo, mescola, nomeMano } from '../motore/carte.js';
import { valuta, categoria } from '../motore/valuta.js';
import { POSIZIONI, strategia, rangeDopo, descriviSpot, nomeAzione, tagliaRilancio } from '../motore/range.js';
import { strategiaPostflop, restringiRange } from '../postflop/strategia.js';
import { strategiaMultiway, restringiRangeMultiway, sitMultiway } from '../postflop/multiway.js';
import { MAX_RILANCI, frazioneDi } from '../postflop/misure.js';
import { campoStack } from '../postflop/spot.js';

const VERSIONE = 2;
const STACK = 100;
const PICCOLO = 0.5;
const GRANDE = 1;
const MAX_FLOP = 4; // giocatori al massimo che vedono il flop
// ordine di parola postflop: chi viene prima è fuori posizione
const ORDINE_POST = ['SB', 'BB', 'UTG', 'HJ', 'CO', 'BTN'];
const STRADE = ['preflop', 'flop', 'turn', 'river'];
const AZIONI_LIBERE = ['check', 'bet33', 'bet50', 'bet75', 'bet125', 'allin'];
const CHI = { UTG: 'UTG', HJ: "l'HJ", CO: 'il CO', BTN: 'il BTN', SB: 'lo SB', BB: 'il BB' };

// ---------------------------------------------------------------- utilità

const r2 = (x) => Math.round(x * 100) / 100;
const r1 = (x) => Math.round(x * 10) / 10;
const bb = (x) => `${r2(x)}bb`;

// generatore mulberry32 con lo stato dentro `stato.seme`
function creaRng(stato) {
  return function () {
    stato.seme = (stato.seme + 0x6d2b79f5) >>> 0;
    let t = stato.seme;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function giocatore(stato, pos) {
  return stato.giocatori.find((g) => g.pos === pos);
}

function chi(stato, pos) {
  return pos === stato.heroPos ? `${pos} (tu)` : pos;
}

function totalePiatto(stato) {
  return r2(stato.giocatori.reduce((s, g) => s + g.investito, 0));
}

function puntataMassima(stato) {
  return Math.max(...stato.giocatori.map((g) => g.puntataStrada));
}

// porta la puntata del giocatore sulla strada a `finoA` (limitato dallo stack)
function metti(g, finoA) {
  const aggiunta = r2(Math.min(Math.max(0, finoA - g.puntataStrada), g.stack));
  g.stack = r2(g.stack - aggiunta);
  g.puntataStrada = r2(g.puntataStrada + aggiunta);
  g.investito = r2(g.investito + aggiunta);
  return aggiunta;
}

function attivi(stato) {
  return stato.giocatori.filter((g) => g.inGioco);
}

// tiene solo le azioni ammesse e rinormalizza; se resta tutto a zero sceglie
// la prima azione passiva disponibile
function normalizza(freq, ammesse) {
  const f = {};
  let somma = 0;
  for (const id of ammesse) {
    const v = Math.max(0, Number(freq?.[id]) || 0);
    f[id] = v;
    somma += v;
  }
  if (somma <= 0) {
    const ripiego = ['check', 'fold', 'call'].find((id) => ammesse.includes(id)) || ammesse[0];
    for (const id of ammesse) f[id] = id === ripiego ? 1 : 0;
    return f;
  }
  for (const id of ammesse) f[id] = f[id] / somma;
  return f;
}

function pesca(freq, rng) {
  const ids = Object.keys(freq);
  let x = rng();
  for (const id of ids) {
    x -= freq[id];
    if (x < 0) return id;
  }
  // per gli arrotondamenti: l'ultima con frequenza positiva
  for (let i = ids.length - 1; i >= 0; i--) if (freq[ids[i]] > 0) return ids[i];
  return ids[0];
}

function migliore(freq) {
  let best = null;
  for (const id of Object.keys(freq)) if (best === null || freq[id] > freq[best]) best = id;
  return best;
}

function rangeVuoto(r) {
  if (!r || typeof r !== 'object') return true;
  for (const k in r) if (r[k] > 0) return false;
  return true;
}

// range "di tutte le mani" usato solo come ripiego se una tabella è vuota
let RANGE_PIENO = null;
function rangePieno() {
  if (RANGE_PIENO) return RANGE_PIENO;
  const R = 'AKQJT98765432';
  const r = {};
  for (let i = 0; i < 13; i++) {
    for (let j = 0; j < 13; j++) {
      if (i === j) r[R[i] + R[j]] = 1;
      else if (i < j) r[R[i] + R[j] + 's'] = 1;
      else r[R[j] + R[i] + 'o'] = 1;
    }
  }
  RANGE_PIENO = r;
  return r;
}

// lo spot preflop con la profondità della mano: range e taglie di range.js per quello stack
// (40, 60, 100, 150; per gli altri la profondità più vicina). A 100bb nessun campo stack.
function spotS(stato, spot) {
  return { ...spot, ...campoStack(stato.stackIniziale || STACK) };
}

// le azioni ammesse fra quelle che la tabella dello spot prevede: per es. a 40bb contro una 4bet
// (che è all-in) si può solo foldare o chiamare
function soloDellaTabella(spot, ammesse) {
  let previste = null;
  try { previste = strategia(spot)?.azioni; } catch (e) { previste = null; }
  if (!Array.isArray(previste)) return ammesse;
  const ids = ammesse.filter((id) => previste.includes(id));
  return ids.length ? ids : ammesse;
}

// uno spot esiste nelle tabelle? (in cache)
const SPOT_OK = new Map();
function spotOk(spot) {
  const k = JSON.stringify(spot);
  if (SPOT_OK.has(k)) return SPOT_OK.get(k);
  let ok = true;
  try {
    strategia(spot);
  } catch (e) {
    ok = false;
  }
  SPOT_OK.set(k, ok);
  return ok;
}

// ----------------------------------------------------------------- nuova mano

export function nuovaMano({ heroPos = null, rng = Math.random, mani = null, stack = STACK } = {}) {
  if (heroPos !== null && !POSIZIONI.includes(heroPos)) {
    throw new Error(`Posizione dell'eroe sconosciuta: ${heroPos}`);
  }
  const S = Number.isFinite(Number(stack)) && Number(stack) >= 10 ? Number(stack) : STACK;
  const stato = {
    versione: VERSIONE,
    stackIniziale: S,
    seme: Math.floor(rng() * 4294967296) >>> 0,
    heroPos: null,
    fase: 'preflop',
    giocatori: [],
    mazzo: [],
    board: [],
    storia: [],
    pre: null,
    post: null,
    attesa: null,
    decisioni: [],
    esito: null,
    avvisi: [],
  };
  const r = creaRng(stato);
  stato.heroPos = heroPos || POSIZIONI[Math.floor(r() * POSIZIONI.length)];

  // carte forzate (per i test): { UTG:['As','Kd'], ..., board:['2c',...] }
  const forzate = new Set();
  if (mani) {
    for (const k of Object.keys(mani)) for (const c of mani[k] || []) {
      if (forzate.has(c)) throw new Error(`Carta forzata due volte: ${c}`);
      forzate.add(c);
    }
  }
  let mazzo = nuovoMazzo().filter((c) => !forzate.has(c));
  mazzo = mescola(mazzo, r) || mazzo;
  mazzo = mazzo.slice();

  for (const pos of POSIZIONI) {
    const carte = mani && mani[pos] ? mani[pos].slice() : [mazzo.shift(), mazzo.shift()];
    stato.giocatori.push({
      pos,
      stack: S,
      carte,
      inGioco: true,
      puntataStrada: 0,
      investito: 0,
      eHero: pos === stato.heroPos,
    });
  }
  stato.mazzo = (mani && mani.board ? mani.board.slice() : []).concat(mazzo);

  metti(giocatore(stato, 'SB'), PICCOLO);
  metti(giocatore(stato, 'BB'), GRANDE);
  stato.storia.push(`SB mette il piccolo buio (${bb(PICCOLO)}), BB il grande (${bb(GRANDE)})`);
  stato.pre = {
    tappa: 'rfi', // rfi -> aperto -> (vs3bet | vsSqueeze) -> vs4bet
    indice: 0,
    apritore: null,
    callers: [], // chi ha chiamato l'apertura, in ordine
    treBettor: null, // chi ha fatto 3bet o squeeze
    quattroBettor: null,
    daRispondere: [], // dopo uno squeeze: apritore e caller, in ordine
    indiceRisposta: 0,
    livello: 1, // 1 = solo i bui, 2 = apertura, 3 = 3bet/squeeze, 4 = 4bet, 5 = 5bet
    ultimoRilancio: null,
    ultime: {}, // pos -> { spot, azione }: ultima azione preflop di ciascuno
  };
  return stato;
}

// --------------------------------------------------------------------- preflop

function foldaAuto(stato, pos, motivo) {
  const g = giocatore(stato, pos);
  if (!g.inGioco) return;
  g.inGioco = false;
  stato.storia.push(`${chi(stato, pos)} folda`);
  if (motivo) stato.avvisi.push(motivo);
}

function turnoPreflop(stato) {
  const p = stato.pre;
  if (p.tappa === 'rfi') {
    if (p.indice >= 5) {
      // tutti foldano fino al BB
      chiudi(stato, ['BB'], null);
      return null;
    }
    const pos = POSIZIONI[p.indice];
    return { pos, fase: 'preflop', spot: spotS(stato, { tipo: 'rfi', hero: pos }), ammesse: ['fold', 'raise'] };
  }

  if (p.tappa === 'aperto') {
    const iHero = POSIZIONI.indexOf(stato.heroPos);
    while (p.indice < 6) {
      const pos = POSIZIONI[p.indice];
      const g = giocatore(stato, pos);
      if (!g.inGioco) {
        p.indice++;
        continue;
      }
      const heroDeveParlare = giocatore(stato, stato.heroPos).inGioco && iHero > p.indice;
      const nelPiatto = 1 + p.callers.length;
      if (nelPiatto >= MAX_FLOP || (pos !== stato.heroPos && heroDeveParlare && nelPiatto >= MAX_FLOP - 1)) {
        // al massimo 4 al flop (e l'eroe deve poter entrare)
        foldaAuto(stato, pos, null);
        p.indice++;
        continue;
      }
      let spot = p.callers.length === 0
        ? spotS(stato, { tipo: 'vsOpen', hero: pos, villain: p.apritore })
        : spotS(stato, { tipo: 'squeeze', hero: pos, villain: p.apritore, caller: p.callers[0] });
      if (!spotOk(spot) && spot.tipo === 'squeeze') {
        // il primo caller non ha tabella squeeze (es. lo SB): si prova con gli altri caller
        const alt = p.callers.slice(1).map((c) => spotS(stato, { tipo: 'squeeze', hero: pos, villain: p.apritore, caller: c })).find(spotOk);
        if (alt) spot = alt;
      }
      let senzaTabella = false;
      if (!spotOk(spot) && spot.tipo === 'squeeze') {
        // il caller è in una posizione che le tabelle squeeze non prevedono (lo SB):
        // si gioca vsOpen contro l'apritore, ma solo fold o call
        stato.avvisi.push(`squeeze senza tabella (caller ${p.callers[0]}): ${pos} usa vsOpen senza rilancio`);
        spot = spotS(stato, { tipo: 'vsOpen', hero: pos, villain: p.apritore });
        senzaTabella = true;
      }
      if (!spotOk(spot)) {
        foldaAuto(stato, pos, `spot mancante: ${JSON.stringify(spot)}, folda`);
        p.indice++;
        continue;
      }
      // regola dell'eroe: chi sta fra l'apritore e l'eroe non rilancia
      const vietaRilancio = senzaTabella || (pos !== stato.heroPos && heroDeveParlare);
      return {
        pos,
        fase: 'preflop',
        spot,
        ammesse: vietaRilancio ? ['fold', 'call'] : soloDellaTabella(spot, ['fold', 'call', 'raise']),
        vietaRilancio,
      };
    }
    if (!p.callers.length) chiudi(stato, [p.apritore], null); // nessuno ha difeso
    else vaiAlFlop(stato);
    return null;
  }

  if (p.tappa === 'vs3bet') {
    const spot = spotS(stato, { tipo: 'vs3bet', hero: p.apritore, villain: p.treBettor });
    return { pos: p.apritore, fase: 'preflop', spot, ammesse: soloDellaTabella(spot, ['fold', 'call', 'raise']) };
  }

  if (p.tappa === 'vsSqueeze') {
    while (p.indiceRisposta < p.daRispondere.length) {
      const pos = p.daRispondere[p.indiceRisposta];
      if (!giocatore(stato, pos).inGioco) {
        p.indiceRisposta++;
        continue;
      }
      const ruolo = pos === p.apritore ? 'apritore' : 'caller';
      const altro = ruolo === 'apritore' ? p.callers[0] : p.apritore;
      const spot = spotS(stato, { tipo: 'vsSqueeze', hero: pos, villain: p.treBettor, altro, ruolo });
      if (!spotOk(spot)) {
        // un caller in una posizione che le tabelle vsSqueeze non prevedono (lo SB che ha fatto
        // flat): come ripiego la tabella vs3bet contro lo squeezer, solo fold o call. L'eroe invece
        // folda (lo spot non si potrebbe descrivere bene).
        const ripiego = spotS(stato, { tipo: 'vs3bet', hero: pos, villain: p.treBettor });
        if (pos !== stato.heroPos && spotOk(ripiego)) {
          stato.avvisi.push(`vsSqueeze senza tabella per ${pos}: uso vs3bet senza rilancio`);
          return { pos, fase: 'preflop', spot: ripiego, ammesse: ['fold', 'call'], vietaRilancio: true, ripiegoSqueeze: true };
        }
        foldaAuto(stato, pos, `vsSqueeze senza tabella per ${pos}: folda`);
        p.indiceRisposta++;
        continue;
      }
      return { pos, fase: 'preflop', spot, ammesse: soloDellaTabella(spot, ['fold', 'call', 'raise']) };
    }
    // hanno risposto tutti
    if (attivi(stato).length < 2) chiudi(stato, [p.treBettor], null);
    else vaiAlFlop(stato);
    return null;
  }

  // vs4bet: chi aveva fatto 3bet/squeeze contro chi ha fatto la 4bet
  // (a 40bb la 4bet è all-in: allora solo fold o call)
  const spot4 = spotS(stato, { tipo: 'vs4bet', hero: p.treBettor, villain: p.quattroBettor });
  return { pos: p.treBettor, fase: 'preflop', spot: spot4, ammesse: soloDellaTabella(spot4, ['fold', 'call', 'raise']) };
}

// dopo un rilancio, chi deve ancora parlare per la prima volta folda
function foldaResto(stato, daIndice) {
  const p = stato.pre;
  const dentro = new Set([p.apritore, ...p.callers, p.treBettor, p.quattroBettor]);
  for (let i = daIndice; i < 6; i++) {
    const g = giocatore(stato, POSIZIONI[i]);
    if (g.inGioco && !dentro.has(g.pos)) {
      g.inGioco = false;
      stato.storia.push(`${chi(stato, g.pos)} folda`);
    }
  }
}

function rilancia(stato, g, spot) {
  // il 5bet è sempre all-in (anche con stack diversi da 100)
  const finoA = spot.tipo === 'vs4bet' ? r2(g.puntataStrada + g.stack) : tagliaRilancio(spot);
  metti(g, finoA);
  stato.pre.livello++;
  stato.pre.ultimoRilancio = g.pos;
  if (g.stack <= 0) stato.storia.push(`${chi(stato, g.pos)} va all-in (${bb(g.puntataStrada)})`);
  else stato.storia.push(`${chi(stato, g.pos)} rilancia a ${bb(g.puntataStrada)}`);
}

function chiama(stato, g) {
  const prima = g.puntataStrada;
  metti(g, puntataMassima(stato));
  const tutto = g.stack <= 0 ? ' (all-in)' : '';
  stato.storia.push(`${chi(stato, g.pos)} chiama ${bb(g.puntataStrada - prima)}${tutto}`);
}

function applicaPreflop(stato, t, id) {
  const p = stato.pre;
  const g = giocatore(stato, t.pos);
  const tipo = t.spot.tipo;
  p.ultime[t.pos] = { spot: t.spot, azione: id };

  if (t.ripiegoSqueeze) {
    // risposta allo squeeze con la tabella di ripiego: solo fold o call
    if (id === 'fold') {
      g.inGioco = false;
      stato.storia.push(`${chi(stato, t.pos)} folda`);
    } else chiama(stato, g);
    p.indiceRisposta++;
    return;
  }

  if (id === 'fold') {
    g.inGioco = false;
    stato.storia.push(`${chi(stato, t.pos)} folda`);
    if (tipo === 'rfi' || tipo === 'vsOpen' || tipo === 'squeeze') p.indice++;
    else if (tipo === 'vs3bet') chiudi(stato, [p.treBettor], null);
    else if (tipo === 'vsSqueeze') p.indiceRisposta++;
    else chiudi(stato, [p.quattroBettor], null);
    return;
  }

  if (tipo === 'rfi') {
    // id === 'raise'
    rilancia(stato, g, t.spot);
    p.apritore = t.pos;
    p.tappa = 'aperto';
    p.indice = POSIZIONI.indexOf(t.pos) + 1;
    return;
  }

  if (tipo === 'vsOpen' || tipo === 'squeeze') {
    if (id === 'call') {
      chiama(stato, g);
      p.callers.push(t.pos);
      p.indice++;
      return;
    }
    // 3bet (nessun caller) o squeeze (con caller)
    rilancia(stato, g, t.spot);
    p.treBettor = t.pos;
    foldaResto(stato, POSIZIONI.indexOf(t.pos) + 1);
    if (tipo === 'vsOpen') p.tappa = 'vs3bet';
    else {
      p.tappa = 'vsSqueeze';
      p.daRispondere = [p.apritore, ...p.callers];
      p.indiceRisposta = 0;
    }
    return;
  }

  if (tipo === 'vs3bet' || tipo === 'vsSqueeze') {
    if (id === 'call') {
      chiama(stato, g);
      if (tipo === 'vs3bet') vaiAlFlop(stato);
      else p.indiceRisposta++;
      return;
    }
    // 4bet: tutti gli altri (tranne chi ha fatto 3bet/squeeze) foldano
    rilancia(stato, g, t.spot);
    p.quattroBettor = t.pos;
    for (const altro of attivi(stato)) {
      if (altro.pos !== p.treBettor && altro.pos !== t.pos) {
        altro.inGioco = false;
        stato.storia.push(`${chi(stato, altro.pos)} folda`);
      }
    }
    p.tappa = 'vs4bet';
    return;
  }

  // vs4bet
  if (id === 'call') {
    chiama(stato, g);
    vaiAlFlop(stato);
    return;
  }
  // 5bet all-in: chi ha fatto la 4bet chiama sempre
  rilancia(stato, g, t.spot);
  chiama(stato, giocatore(stato, p.quattroBettor));
  restituisciEccesso(stato);
  scopriEShowdown(stato);
}

// ----------------------------------------------------------------- postflop

function rangeDaPreflop(stato, pos) {
  const u = stato.pre.ultime[pos];
  let r = null;
  try {
    r = u ? rangeDopo(u.spot, u.azione) : null;
  } catch (e) {
    stato.avvisi.push(`rangeDopo: ${e.message}`);
  }
  if (rangeVuoto(r) && u) {
    // l'eroe ha fatto un'azione che il GTO non fa mai (es. call dove il GTO
    // gioca solo 3bet o fold): come range pubblico si usano le mani che
    // continuano (call + raise) in quello spot
    try {
      const unione = {};
      for (const az of ['call', 'raise']) {
        for (const [m, q] of Object.entries(rangeDopo(u.spot, az))) unione[m] = Math.min(1, (unione[m] || 0) + q);
      }
      r = unione;
    } catch (e) {
      r = null;
    }
    stato.avvisi.push(`range vuoto per ${pos} dopo ${u.azione} in ${u.spot.tipo}: uso le mani che continuano`);
  }
  if (rangeVuoto(r)) r = rangePieno();
  return { ...r };
}

function vaiAlFlop(stato) {
  const p = stato.pre;
  const att = attivi(stato);
  if (att.length < 2) {
    chiudi(stato, att.map((g) => g.pos), null);
    return;
  }
  const iniziali = ORDINE_POST.filter((pos) => att.some((g) => g.pos === pos));
  const range = {};
  for (const g of att) range[g.pos] = rangeDaPreflop(stato, g.pos);
  if (new Set(att.map((g) => g.stack)).size > 1) {
    stato.avvisi.push(`stack diversi al flop: ${att.map((g) => `${g.pos} ${g.stack}`).join(', ')}`);
  }
  stato.post = {
    iniziali, // chi ha visto il flop, in ordine di parola
    aggressore: p.ultimoRilancio,
    tipoPiatto: p.livello >= 3 ? '3bet' : 'singolo',
    range,
    turno: null,
    haAgito: {}, // ha agito dopo l'ultima puntata (non deve più parlare se nessuno rilancia)
    agito: {}, // ha agito almeno una volta in questa strada
    rilanci: 0, // rilanci sulla strada (al massimo MAX_RILANCI)
    chiPunta: null,
    azioniStrada: [], // [{ pos, id, importo }] della strada, importo = totale sulla strada
    potInizio: 0,
  };
  if (att.length >= 3) stato.storia.push(`Piatto a ${att.length} giocatori`);
  iniziaStrada(stato, 'flop');
}

function pescaBoard(stato, n) {
  for (let i = 0; i < n; i++) stato.board.push(stato.mazzo.shift());
}

function iniziaStrada(stato, strada) {
  stato.fase = strada;
  pescaBoard(stato, strada === 'flop' ? 3 : 1);
  for (const g of stato.giocatori) g.puntataStrada = 0;
  const post = stato.post;
  post.haAgito = {};
  post.agito = {};
  post.rilanci = 0;
  post.chiPunta = null;
  post.azioniStrada = [];
  post.potInizio = totalePiatto(stato);
  post.rangeInizio = { ...post.range }; // radice dell'albero del solver per questa strada
  post.turno = post.iniziali.find((pos) => {
    const g = giocatore(stato, pos);
    return g.inGioco && g.stack > 0;
  }) || null;
  const nome = strada === 'flop' ? 'Flop' : strada === 'turn' ? 'Turn' : 'River';
  const carte = strada === 'flop' ? stato.board.join(' ') : stato.board[stato.board.length - 1];
  stato.storia.push(`— ${nome}: ${carte} (piatto ${bb(totalePiatto(stato))}) —`);
  if (attivi(stato).some((g) => g.stack <= 0) || !post.turno) scopriEShowdown(stato);
}

// situazione testa a testa (come prima) vista da `pos`, con in più gli avversari
function sitTestaATesta(stato, pos) {
  const post = stato.post;
  const p = giocatore(stato, pos);
  const o = attivi(stato).find((g) => g.pos !== pos);
  const daPagare = r2(Math.max(0, o.puntataStrada - p.puntataStrada));
  const iP = ORDINE_POST.indexOf(pos);
  return {
    mie: p.carte.slice(),
    board: stato.board.slice(),
    strada: stato.fase,
    pot: r2(totalePiatto(stato) - daPagare),
    stack: r2(Math.min(p.stack, o.stack + daPagare)),
    daPagare,
    puntataVillain: o.puntataStrada,
    ruolo: pos === post.aggressore ? 'aggressore' : 'difensore',
    inPosizione: iP > ORDINE_POST.indexOf(o.pos),
    rangeHero: post.range[pos],
    rangeVillain: post.range[o.pos],
    // range di inizio strada (il solver parte da qui e segue azioniStrada); stati salvati senza: quelli di ora
    rangeHeroInizio: post.rangeInizio?.[pos] || post.range[pos],
    rangeVillainInizio: post.rangeInizio?.[o.pos] || post.range[o.pos],
    tipoPiatto: post.tipoPiatto,
    heroPos: pos,
    villainPos: o.pos,
    numeroGiocatori: 2,
    chiPunta: daPagare > 0 ? o.pos : null,
    aggressorePos: post.aggressore,
    rilanci: rilanciDi(post),
    potInizio: post.potInizio || r2(totalePiatto(stato) - p.puntataStrada - o.puntataStrada),
    stackInizio: r2(Math.min(p.stack + p.puntataStrada, o.stack + o.puntataStrada)),
    azioniStrada: (post.azioniStrada || []).map((a) => ({ ...a })),
    avversari: post.iniziali.filter((q) => q !== pos).map((q) => {
      const g = giocatore(stato, q);
      return {
        pos: q,
        range: post.range[q],
        inGioco: g.inGioco,
        giaAgito: !!post.agito[q],
        dietroHero: ORDINE_POST.indexOf(q) > iP,
        aggressore: q === post.aggressore,
        puntata: g.puntataStrada,
      };
    }),
  };
}

// rilanci fatti sulla strada (compatibile con gli stati salvati col vecchio campo `rilancio`)
function rilanciDi(post) {
  return Number.isFinite(post.rilanci) ? post.rilanci : post.rilancio ? 1 : 0;
}

// situazione multiway vista da `pos`
function sitMulti(stato, pos) {
  const post = stato.post;
  const p = giocatore(stato, pos);
  const sit = sitMultiway({
    heroPos: pos,
    board: stato.board,
    strada: stato.fase,
    giocatori: post.iniziali.map((q) => {
      const g = giocatore(stato, q);
      return {
        pos: q,
        mie: q === pos ? g.carte : undefined,
        range: post.range[q],
        inGioco: g.inGioco,
        stack: g.stack,
        puntata: g.puntataStrada,
        giaAgito: !!post.agito[q],
      };
    }),
    piatto: totalePiatto(stato),
    aggressore: post.aggressore,
    tipoPiatto: post.tipoPiatto,
    chiPunta: post.chiPunta,
    rilanci: rilanciDi(post),
  });
  return {
    ...sit,
    potInizio: post.potInizio || 0,
    stackInizio: r2(p.stack + p.puntataStrada),
    azioniStrada: (post.azioniStrada || []).map((a) => ({ ...a })),
  };
}

function turnoPostflop(stato) {
  const post = stato.post;
  const pos = post.turno;
  const p = giocatore(stato, pos);
  const att = attivi(stato);
  const multi = att.length >= 3;
  const sit = multi ? sitMulti(stato, pos) : sitTestaATesta(stato, pos);
  let ammesse;
  if (sit.daPagare <= 0) ammesse = AZIONI_LIBERE.slice();
  else {
    ammesse = ['fold', 'call'];
    const altriConFiches = att.some((g) => g.pos !== pos && g.stack > 0);
    if (rilanciDi(post) < MAX_RILANCI && altriConFiches && p.stack > sit.daPagare) ammesse.push('raise', 'allin');
  }
  return { pos, fase: stato.fase, sit, ammesse, multi };
}

// importo "fino a" (puntata totale sulla strada) per bet e raise
function importoPostflop(stato, pos, id, sit, azioniStrategia) {
  const p = giocatore(stato, pos);
  const tetto = r2(p.puntataStrada + p.stack);
  if (id === 'allin') return tetto;
  const dalModulo = azioniStrategia?.find((a) => a.id === id)?.importo;
  let finoA;
  if (id === 'raise') {
    // rilancio: 3 volte la puntata avversaria (o l'importo del modulo, inteso come totale)
    finoA = typeof dalModulo === 'number' && dalModulo > sit.puntataVillain ? dalModulo : 3 * sit.puntataVillain;
  } else {
    finoA = typeof dalModulo === 'number' && dalModulo > 0 ? dalModulo : sit.pot * (frazioneDi(id) || 0.5);
    finoA = Math.max(GRANDE, finoA);
  }
  return Math.min(tetto, r1(finoA));
}

function restituisciEccesso(stato) {
  // se gli altri hanno chiamato per meno (all-in corti) l'eccedenza torna a chi ha puntato
  const att = attivi(stato).slice().sort((a, b) => b.puntataStrada - a.puntataStrada);
  if (att.length < 2) return;
  const alto = att[0];
  const eccesso = r2(alto.puntataStrada - att[1].puntataStrada);
  if (eccesso > 0 && att.slice(1).every((g) => g.stack <= 0)) {
    alto.stack = r2(alto.stack + eccesso);
    alto.puntataStrada = r2(alto.puntataStrada - eccesso);
    alto.investito = r2(alto.investito - eccesso);
    stato.storia.push(`${chi(stato, alto.pos)} si riprende ${bb(eccesso)} non chiamati`);
  }
}

// passa la parola al prossimo che deve agire, o chiude la strada
function prossimo(stato, pos) {
  const post = stato.post;
  const max = puntataMassima(stato);
  const ordine = post.iniziali;
  const i0 = ordine.indexOf(pos);
  for (let k = 1; k <= ordine.length; k++) {
    const q = ordine[(i0 + k) % ordine.length];
    const g = giocatore(stato, q);
    if (g.inGioco && g.stack > 0 && (!post.haAgito[q] || g.puntataStrada < max)) {
      post.turno = q;
      return;
    }
  }
  fineStrada(stato);
}

function applicaPostflop(stato, t, id, azioniStrategia) {
  const post = stato.post;
  const pos = t.pos;
  const p = giocatore(stato, pos);

  // il range pubblico di chi agisce si restringe con l'azione fatta
  try {
    const nuovo = t.multi
      ? restringiRangeMultiway(post.range[pos], stato.board, t.sit, id)
      : restringiRange(post.range[pos], stato.board, t.sit, id);
    if (!rangeVuoto(nuovo)) post.range[pos] = nuovo;
  } catch (e) {
    stato.avvisi.push(`restringiRange: ${e.message}`);
  }
  post.agito[pos] = true;
  if (!post.azioniStrada) post.azioniStrada = [];
  const traccia = () => post.azioniStrada.push({ pos, id, importo: p.puntataStrada });

  if (id === 'fold') {
    p.inGioco = false;
    traccia();
    stato.storia.push(`${chi(stato, pos)} folda`);
    const restano = attivi(stato);
    if (restano.length === 1) {
      chiudi(stato, [restano[0].pos], null);
      return;
    }
    prossimo(stato, pos);
    return;
  }
  if (id === 'check') {
    post.haAgito[pos] = true;
    traccia();
    stato.storia.push(`${chi(stato, pos)} fa check`);
    prossimo(stato, pos);
    return;
  }
  if (id === 'call') {
    const prima = p.puntataStrada;
    metti(p, puntataMassima(stato));
    post.haAgito[pos] = true;
    traccia();
    const tutto = p.stack <= 0 ? ' (all-in)' : '';
    stato.storia.push(`${chi(stato, pos)} chiama ${bb(p.puntataStrada - prima)}${tutto}`);
    restituisciEccesso(stato);
    prossimo(stato, pos);
    return;
  }
  // puntate (bet33, bet50, bet75, bet125), allin, raise
  const massimaPrima = puntataMassima(stato);
  const finoA = importoPostflop(stato, pos, id, t.sit, azioniStrategia);
  metti(p, finoA);
  // rilancio = mettere più della puntata più alta quando c'era già una puntata
  if (massimaPrima > 0 && p.puntataStrada > massimaPrima + 1e-9) post.rilanci = rilanciDi(post) + 1;
  delete post.rilancio;
  traccia();
  for (const g of attivi(stato)) post.haAgito[g.pos] = false;
  post.haAgito[pos] = true;
  post.chiPunta = pos;
  if (p.stack <= 0) stato.storia.push(`${chi(stato, pos)} va all-in (${bb(p.puntataStrada)})`);
  else if (id === 'raise') stato.storia.push(`${chi(stato, pos)} rilancia a ${bb(p.puntataStrada)}`);
  else stato.storia.push(`${chi(stato, pos)} punta ${bb(p.puntataStrada)}`);
  prossimo(stato, pos);
}

function fineStrada(stato) {
  if (stato.esito) return;
  if (attivi(stato).some((g) => g.stack <= 0) || stato.fase === 'river') {
    scopriEShowdown(stato);
    return;
  }
  iniziaStrada(stato, STRADE[STRADE.indexOf(stato.fase) + 1]);
}

function scopriEShowdown(stato) {
  if (stato.esito) return;
  const mancanti = 5 - stato.board.length;
  if (mancanti > 0) {
    const prima = stato.board.length;
    pescaBoard(stato, mancanti);
    stato.storia.push(`Si scoprono le carte: ${stato.board.slice(prima).join(' ')}`);
  }
  const ingioco = attivi(stato);
  let migliorValore = -Infinity;
  const valori = ingioco.map((g) => {
    const v = valuta([...g.carte, ...stato.board]);
    if (v > migliorValore) migliorValore = v;
    return v;
  });
  const vincitori = ingioco.filter((g, i) => valori[i] === migliorValore).map((g) => g.pos);
  const showdown = ingioco.map((g) => ({
    pos: g.pos,
    carte: g.carte.slice(),
    mano: categoria([...g.carte, ...stato.board]).nome,
  }));
  for (const s of showdown) stato.storia.push(`${chi(stato, s.pos)} mostra ${s.carte.join(' ')}: ${s.mano}`);
  chiudi(stato, vincitori, showdown);
}

// ------------------------------------------------------------------ fine mano

function chiudi(stato, vincitori, showdown) {
  if (stato.esito) return;
  const piatto = totalePiatto(stato);
  const n = vincitori.length;
  const centesimi = Math.round(piatto * 100);
  const quota = Math.floor(centesimi / n);
  vincitori.forEach((pos, i) => {
    const g = giocatore(stato, pos);
    const parte = (quota + (i === 0 ? centesimi - quota * n : 0)) / 100;
    g.stack = r2(g.stack + parte);
  });
  for (const g of stato.giocatori) g.puntataStrada = 0;
  if (n === 1) stato.storia.push(`${chi(stato, vincitori[0])} vince ${bb(piatto)}`);
  else stato.storia.push(`Pareggio: ${vincitori.map((p) => chi(stato, p)).join(' e ')} si dividono ${bb(piatto)}`);
  const hero = giocatore(stato, stato.heroPos);
  stato.esito = {
    vincitori: vincitori.slice(),
    piatto,
    showdown,
    risultatoHero: r2(hero.stack - (stato.stackIniziale || STACK)),
    faseFinale: stato.fase, // strada in cui si è chiusa l'azione
    giocatoriAlFlop: stato.post ? stato.post.iniziali.length : 0,
  };
  stato.fase = 'fine';
  stato.attesa = null;
}

// ------------------------------------------------------------------ uscite

function tavolo(stato) {
  return stato.giocatori.map((g) => ({
    pos: g.pos,
    stack: g.stack,
    inGioco: g.inGioco,
    puntataStrada: g.puntataStrada,
    eHero: g.eHero,
    ...(g.eHero ? { carte: g.carte.slice() } : {}),
  }));
}

function uscitaDecisione(stato) {
  const a = stato.attesa;
  const hero = giocatore(stato, stato.heroPos);
  const out = {
    tipo: 'decisione',
    fase: a.fase,
    azioni: a.azioni.map((x) => ({ id: x.id, etichetta: x.etichetta })),
    freqGTO: { ...a.freqGTO },
    spiegazione: a.spiegazione,
    board: stato.board.slice(),
    pot: totalePiatto(stato),
    storia: stato.storia.slice(),
    tavolo: tavolo(stato),
    carte: hero.carte.slice(),
    mano: nomeMano(hero.carte[0], hero.carte[1]),
    heroPos: stato.heroPos,
    numeroGiocatori: attivi(stato).length,
  };
  if (a.fase === 'preflop') out.spot = { ...a.spot };
  else out.sit = a.sit;
  return out;
}

function uscitaFine(stato) {
  const e = stato.esito;
  return {
    tipo: 'fine',
    vincitori: e.vincitori.slice(),
    piatto: e.piatto,
    showdown: e.showdown ? e.showdown.map((s) => ({ ...s, carte: s.carte.slice() })) : null,
    risultatoHero: e.risultatoHero,
    storia: stato.storia.slice(),
    board: stato.board.slice(),
    tavolo: tavolo(stato),
    giocatoriAlFlop: e.giocatoriAlFlop || 0,
  };
}

// --------------------------------------------------------------- decisioni

function frequenzePreflop(stato, t) {
  const g = giocatore(stato, t.pos);
  const mano = nomeMano(g.carte[0], g.carte[1]);
  let f = null;
  try {
    f = strategia(t.spot)?.freq?.[mano];
  } catch (e) {
    stato.avvisi.push(`strategia ${t.spot.tipo}: ${e.message}`);
  }
  f = f || { fold: 1 };
  // regola dell'eroe: il rilancio diventa fold
  if (t.vietaRilancio) f = { fold: (f.fold || 0) + (f.raise || 0), call: f.call || 0 };
  return normalizza(f, t.ammesse);
}

function etichettaPreflop(spot, id) {
  try {
    const e = nomeAzione(spot, id);
    if (e) return e;
  } catch (e) {
    /* ripiego sotto */
  }
  return { fold: 'Fold', call: 'Call', raise: 'Raise' }[id] || id;
}

function etichettaPostflopRipiego(id) {
  return {
    check: 'Check', bet33: 'Punta 33%', bet50: 'Punta 50%', bet75: 'Punta 75%', bet125: 'Overbet 125%',
    allin: 'All-in', fold: 'Fold', call: 'Call', raise: 'Rilancia',
  }[id] || id;
}

// descrizione dello spot preflop, corretta quando la mano reale ha più giocatori
// di quelli che lo spot delle tabelle prevede
function spiegazionePreflop(stato, t) {
  let s = '';
  try {
    s = descriviSpot(t.spot) || '';
  } catch (e) {
    return '';
  }
  const p = stato.pre;
  if (t.spot.tipo === 'squeeze' && p.callers.length > 1) {
    s += ` (ha chiamato anche ${p.callers.slice(1).map((q) => CHI[q]).join(' e ')})`;
  }
  if (t.spot.tipo === 'vsOpen' && p.tappa === 'aperto' && p.callers.length) {
    s += ` e ${p.callers.map((q) => CHI[q]).join(' e ')} chiama (qui puoi solo foldare o chiamare)`;
  }
  if (t.spot.tipo === 'vsSqueeze') {
    const prima = p.daRispondere.slice(0, p.indiceRisposta).filter((q) => q !== t.pos && giocatore(stato, q).inGioco);
    const altro = t.spot.altro;
    if (t.spot.ruolo === 'caller' && prima.includes(altro)) {
      s = s.replace(` e ${CHI[altro]} folda`, ` e ${CHI[altro]} chiama`);
    }
    const extra = prima.filter((q) => q !== altro);
    if (extra.length) s += ` (ha chiamato lo squeeze anche ${extra.map((q) => CHI[q]).join(' e ')})`;
    if (t.spot.ruolo === 'apritore' && p.callers.length > 1) {
      s += ` (aveva chiamato anche ${p.callers.slice(1).map((q) => CHI[q]).join(' e ')})`;
    }
  }
  return s;
}

function strategiaPost(t, veloce, rng) {
  return t.multi ? strategiaMultiway(t.sit, { veloce, rng }) : strategiaPostflop(t.sit, { veloce, rng });
}

function preparaAttesa(stato, t, rng) {
  if (t.fase === 'preflop') {
    stato.attesa = {
      fase: 'preflop',
      pos: t.pos,
      spot: t.spot,
      ammesse: t.ammesse,
      vietaRilancio: !!t.vietaRilancio,
      azioni: t.ammesse.map((id) => ({ id, etichetta: etichettaPreflop(t.spot, id) })),
      freqGTO: frequenzePreflop(stato, t),
      spiegazione: spiegazionePreflop(stato, t),
    };
    return;
  }
  const res = strategiaPost(t, false, rng);
  const perId = {};
  for (const a of res?.azioni || []) perId[a.id] = a;
  const ammesse = azioniValide(t.ammesse, res);
  stato.attesa = {
    fase: t.fase,
    pos: t.pos,
    sit: t.sit,
    multi: !!t.multi,
    ammesse,
    azioni: ammesse.map((id) => ({
      id,
      etichetta: perId[id]?.etichetta || etichettaPostflopRipiego(id),
      importo: perId[id]?.importo,
    })),
    freqGTO: normalizza(res?.freq, ammesse),
    spiegazione: res?.spiegazione || '',
  };
}

// le azioni davvero giocabili: quelle che la strategia propone (es. niente
// all-in se lo stack è molto più grande del piatto, niente bet75 se supera lo
// stack) fra quelle ammesse dalle regole (un solo rilancio per strada)
function azioniValide(ammesse, res) {
  const proposte = new Set((res?.azioni || []).map((a) => a.id));
  const ids = ammesse.filter((id) => proposte.has(id));
  return ids.length >= 2 ? ids : ammesse;
}

function sceltaAvversario(stato, t, rng) {
  if (t.fase === 'preflop') return { id: pesca(frequenzePreflop(stato, t), rng), azioni: null };
  let res = null;
  try {
    res = strategiaPost(t, true, rng);
  } catch (e) {
    stato.avvisi.push(`strategiaPostflop: ${e.message}`);
  }
  const freq = normalizza(res?.freq, azioniValide(t.ammesse, res));
  return { id: pesca(freq, rng), azioni: res?.azioni || null };
}

// ------------------------------------------------------------------- API

/**
 * Fa agire gli avversari finché tocca all'eroe o la mano finisce.
 * Restituisce { tipo:'decisione', ... } oppure { tipo:'fine', ... }.
 * Chiamarla di nuovo mentre si aspetta l'eroe restituisce la stessa decisione.
 */
export function avanza(stato) {
  if (stato.esito) return uscitaFine(stato);
  if (stato.attesa) return uscitaDecisione(stato);
  const rng = creaRng(stato);
  for (let giri = 0; giri < 500 && !stato.esito; giri++) {
    const t = stato.fase === 'preflop' ? turnoPreflop(stato) : turnoPostflop(stato);
    if (!t) continue; // la mano è avanzata da sola (fine mano o flop)
    if (t.pos === stato.heroPos) {
      preparaAttesa(stato, t, rng);
      return uscitaDecisione(stato);
    }
    const { id, azioni } = sceltaAvversario(stato, t, rng);
    if (t.fase === 'preflop') applicaPreflop(stato, t, id);
    else applicaPostflop(stato, t, id, azioni);
  }
  if (!stato.esito) throw new Error('La mano non finisce: troppi turni');
  return uscitaFine(stato);
}

/**
 * Applica l'azione dell'eroe (registrando la decisione col confronto GTO)
 * e restituisce lo stato aggiornato. Poi si richiama avanza(stato).
 */
export function agisciHero(stato, idAzione) {
  const a = stato.attesa;
  if (!a) throw new Error("Non tocca all'eroe");
  if (!a.ammesse.includes(idAzione)) {
    throw new Error(`Azione non disponibile: ${idAzione} (ammesse: ${a.ammesse.join(', ')})`);
  }
  const best = migliore(a.freqGTO);
  const freqScelta = a.freqGTO[idAzione] || 0;
  const freqMigliore = a.freqGTO[best] || 0;
  const etichetta = (id) => a.azioni.find((x) => x.id === id)?.etichetta || id;
  stato.decisioni.push({
    fase: a.fase,
    board: stato.board.slice(),
    scelta: idAzione,
    etichettaScelta: etichetta(idAzione),
    freqGTO: { ...a.freqGTO },
    freqScelta,
    migliore: best,
    etichettaMigliore: etichetta(best),
    freqMigliore,
    punteggio: freqMigliore > 0 ? Math.min(1, freqScelta / freqMigliore) : 1,
    numeroGiocatori: attivi(stato).length,
  });
  const t = {
    pos: a.pos,
    fase: a.fase,
    spot: a.spot,
    sit: a.sit,
    ammesse: a.ammesse,
    multi: !!a.multi,
    vietaRilancio: !!a.vietaRilancio,
  };
  stato.attesa = null;
  if (a.fase === 'preflop') applicaPreflop(stato, t, idAzione);
  else applicaPostflop(stato, t, idAzione, a.azioni);
  return stato;
}

/**
 * Riassunto della mano: le decisioni dell'eroe col punteggio (freq scelta /
 * freq migliore), l'aderenza media (null se l'eroe non ha mai deciso, per
 * esempio BB con tutti che foldano) e il risultato in bb (null se la mano non
 * è ancora finita).
 */
export function riepilogo(stato) {
  const decisioni = stato.decisioni.map((d) => ({
    fase: d.fase,
    scelta: d.scelta,
    etichettaScelta: d.etichettaScelta,
    freqScelta: d.freqScelta,
    freqMigliore: d.freqMigliore,
    migliore: d.migliore,
    etichettaMigliore: d.etichettaMigliore,
    freqGTO: { ...d.freqGTO },
    punteggio: d.punteggio,
    numeroGiocatori: d.numeroGiocatori || null,
  }));
  const aderenza = decisioni.length
    ? decisioni.reduce((s, d) => s + d.punteggio, 0) / decisioni.length
    : null;
  return {
    decisioni,
    aderenza,
    risultatoHero: stato.esito ? stato.esito.risultatoHero : null,
  };
}
