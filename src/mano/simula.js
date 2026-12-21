// Simulazione di una mano completa di No-Limit Hold'em cash 6-max, 100bb.
//
// Si gioca una mano intera a sei: gli avversari agiscono da soli secondo la
// strategia (preflop con le tabelle di range.js, postflop con strategiaPostflop
// "veloce"); a ogni decisione dell'eroe si mostra cosa farebbe il GTO e alla
// fine si misura quanto ci si è attenuti.
//
// SEMPLIFICAZIONI (i range preflop coprono solo spot a due giocatori):
//  - Preflop il primo che entra apre (spot rfi). Niente limp: in rfi le azioni
//    sono solo fold o raise (un'eventuale frequenza di call viene ignorata e le
//    altre rinormalizzate).
//  - Dopo l'apertura i giocatori successivi agiscono con vsOpen contro
//    l'apritore; appena uno di loro chiama o 3betta, tutti quelli dopo foldano
//    (niente squeeze, niente multiway).
//  - Regola dell'eroe: se l'eroe deve ancora parlare dopo l'apertura, gli
//    avversari seduti fra l'apritore e l'eroe foldano senza pensarci, così
//    l'eroe affronta sempre un'apertura "pulita" con lo spot vsOpen. Se l'eroe
//    folda, quelli dopo di lui riprendono a giocare normalmente.
//  - Se l'apritore riceve 3bet usa vs3bet; se 4betta, il 3bettor usa vs4bet;
//    un 5bet è all-in e l'apritore lo chiama sempre (automatico, niente
//    decisione): si scoprono le carte e si va a showdown.
//  - Se tutti foldano fino al BB, il BB vince i bui.
//  - Postflop sempre testa a testa: senza puntata da pagare check / bet33 /
//    bet75 / allin, di fronte a una puntata fold / call / raise. Al massimo un
//    rilancio per strada: dopo un raise l'altro può solo foldare o chiamare.
//    Fra queste si offrono solo quelle che strategiaPostflop propone (per es.
//    l'all-in compare solo se lo stack è al massimo ~1.1 volte il piatto);
//    gli importi di bet e raise sono quelli del modulo postflop (raise = 3x).
//  - Quando uno è all-in e l'altro ha chiamato si scoprono le carte rimaste.
//  - Il range "pubblico" di ciascuno è sempre quello del GTO per l'azione fatta
//    (anche se l'eroe ha giocato fuori strategia).
//
// CONTI: tutto in bb, arrotondato al centesimo a ogni passaggio. Il piccolo
// buio è 0.5, il grande 1, gli stack partono da 100. Niente side pot (a fine
// preflop si è sempre al massimo in due e con stack uguali).
//
// STATO: oggetto semplice serializzabile in JSON. Anche il generatore casuale è
// dentro lo stato (campo `seme`), così una mano salvata e ricaricata riprende
// esattamente da dove era.

import { nuovoMazzo, mescola, nomeMano } from '../motore/carte.js';
import { valuta, categoria } from '../motore/valuta.js';
import { POSIZIONI, strategia, rangeDopo, descriviSpot, nomeAzione, tagliaRilancio } from '../motore/range.js';
import { strategiaPostflop, restringiRange } from '../postflop/strategia.js';

const STACK = 100;
const PICCOLO = 0.5;
const GRANDE = 1;
// ordine di parola postflop: chi viene prima è fuori posizione
const ORDINE_POST = ['SB', 'BB', 'UTG', 'HJ', 'CO', 'BTN'];
const STRADE = ['preflop', 'flop', 'turn', 'river'];
const AZIONI_LIBERE = ['check', 'bet33', 'bet75', 'allin'];
const FRAZIONE_PUNTATA = { bet33: 0.33, bet75: 0.75 };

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

// ----------------------------------------------------------------- nuova mano

export function nuovaMano({ heroPos = null, rng = Math.random, mani = null } = {}) {
  if (heroPos !== null && !POSIZIONI.includes(heroPos)) {
    throw new Error(`Posizione dell'eroe sconosciuta: ${heroPos}`);
  }
  const stato = {
    versione: 1,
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
      stack: STACK,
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
    tappa: 'rfi',
    indice: 0,
    apritore: null,
    difensore: null,
    livello: 1, // 1 = solo i bui, 2 = apertura, 3 = 3bet, 4 = 4bet, 5 = 5bet
    ultimoRilancio: null,
    ultime: {}, // pos -> { spot, azione }: ultima azione preflop di ciascuno
  };
  return stato;
}

// --------------------------------------------------------------------- preflop

function turnoPreflop(stato) {
  const p = stato.pre;
  if (p.tappa === 'rfi') {
    if (p.indice >= 5) {
      // tutti foldano fino al BB
      chiudi(stato, ['BB'], null);
      return null;
    }
    const pos = POSIZIONI[p.indice];
    return { pos, fase: 'preflop', spot: { tipo: 'rfi', hero: pos }, ammesse: ['fold', 'raise'] };
  }
  if (p.tappa === 'vsOpen') {
    const iHero = POSIZIONI.indexOf(stato.heroPos);
    const heroDeveParlare = giocatore(stato, stato.heroPos).inGioco && iHero > POSIZIONI.indexOf(p.apritore);
    while (p.indice < 6) {
      const pos = POSIZIONI[p.indice];
      if (heroDeveParlare && p.indice < iHero) {
        // regola dell'eroe: chi sta fra l'apritore e l'eroe passa la mano
        const g = giocatore(stato, pos);
        g.inGioco = false;
        stato.storia.push(`${chi(stato, pos)} folda`);
        p.indice++;
        continue;
      }
      return {
        pos,
        fase: 'preflop',
        spot: { tipo: 'vsOpen', hero: pos, villain: p.apritore },
        ammesse: ['fold', 'call', 'raise'],
      };
    }
    // nessuno ha difeso: l'apritore vince i bui
    chiudi(stato, [p.apritore], null);
    return null;
  }
  if (p.tappa === 'vs3bet') {
    return {
      pos: p.apritore,
      fase: 'preflop',
      spot: { tipo: 'vs3bet', hero: p.apritore, villain: p.difensore },
      ammesse: ['fold', 'call', 'raise'],
    };
  }
  // vs4bet
  return {
    pos: p.difensore,
    fase: 'preflop',
    spot: { tipo: 'vs4bet', hero: p.difensore, villain: p.apritore },
    ammesse: ['fold', 'call', 'raise'],
  };
}

function foldaResto(stato, daIndice) {
  const p = stato.pre;
  for (let i = daIndice; i < 6; i++) {
    const g = giocatore(stato, POSIZIONI[i]);
    if (g.inGioco && g.pos !== p.apritore && g.pos !== p.difensore) {
      g.inGioco = false;
      stato.storia.push(`${chi(stato, g.pos)} folda`);
    }
  }
}

function rilancia(stato, g, spot) {
  const finoA = tagliaRilancio(spot);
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

  if (id === 'fold') {
    g.inGioco = false;
    stato.storia.push(`${chi(stato, t.pos)} folda`);
    if (tipo === 'rfi' || tipo === 'vsOpen') p.indice++;
    else if (tipo === 'vs3bet') chiudi(stato, [p.difensore], null);
    else chiudi(stato, [p.apritore], null);
    return;
  }

  if (tipo === 'rfi') {
    // id === 'raise'
    rilancia(stato, g, t.spot);
    p.apritore = t.pos;
    p.tappa = 'vsOpen';
    p.indice = POSIZIONI.indexOf(t.pos) + 1;
    return;
  }

  if (tipo === 'vsOpen') {
    p.difensore = t.pos;
    if (id === 'call') chiama(stato, g);
    else rilancia(stato, g, t.spot);
    foldaResto(stato, POSIZIONI.indexOf(t.pos) + 1);
    if (id === 'call') vaiAlFlop(stato);
    else p.tappa = 'vs3bet';
    return;
  }

  if (tipo === 'vs3bet') {
    if (id === 'call') {
      chiama(stato, g);
      vaiAlFlop(stato);
    } else {
      rilancia(stato, g, t.spot);
      p.tappa = 'vs4bet';
    }
    return;
  }

  // vs4bet
  if (id === 'call') {
    chiama(stato, g);
    vaiAlFlop(stato);
    return;
  }
  // 5bet all-in: l'apritore chiama sempre
  rilancia(stato, g, t.spot);
  const apr = giocatore(stato, p.apritore);
  chiama(stato, apr);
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
        for (const [m, p] of Object.entries(rangeDopo(u.spot, az))) unione[m] = Math.min(1, (unione[m] || 0) + p);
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
  const [a, b] = attivi(stato).map((g) => g.pos);
  const oop = ORDINE_POST.indexOf(a) < ORDINE_POST.indexOf(b) ? a : b;
  const ip = oop === a ? b : a;
  stato.post = {
    oop,
    ip,
    aggressore: p.ultimoRilancio,
    tipoPiatto: p.livello >= 3 ? '3bet' : 'singolo',
    range: { [a]: rangeDaPreflop(stato, a), [b]: rangeDaPreflop(stato, b) },
    turno: oop,
    haAgito: {},
    rilancio: false,
  };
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
  post.turno = post.oop;
  post.haAgito = {};
  post.rilancio = false;
  const nome = strada === 'flop' ? 'Flop' : strada === 'turn' ? 'Turn' : 'River';
  const carte = strada === 'flop' ? stato.board.join(' ') : stato.board[stato.board.length - 1];
  stato.storia.push(`— ${nome}: ${carte} (piatto ${bb(totalePiatto(stato))}) —`);
  if (attivi(stato).some((g) => g.stack <= 0)) scopriEShowdown(stato);
}

function altroDi(stato, pos) {
  return pos === stato.post.oop ? stato.post.ip : stato.post.oop;
}

function situazione(stato, pos) {
  const post = stato.post;
  const p = giocatore(stato, pos);
  const o = giocatore(stato, altroDi(stato, pos));
  const daPagare = r2(Math.max(0, o.puntataStrada - p.puntataStrada));
  return {
    mie: p.carte.slice(),
    board: stato.board.slice(),
    strada: stato.fase,
    pot: r2(totalePiatto(stato) - daPagare),
    stack: r2(Math.min(p.stack, o.stack + daPagare)),
    daPagare,
    puntataVillain: o.puntataStrada,
    ruolo: pos === post.aggressore ? 'aggressore' : 'difensore',
    inPosizione: pos === post.ip,
    rangeHero: post.range[pos],
    rangeVillain: post.range[o.pos],
    tipoPiatto: post.tipoPiatto,
  };
}

function turnoPostflop(stato) {
  const post = stato.post;
  const pos = post.turno;
  const p = giocatore(stato, pos);
  const o = giocatore(stato, altroDi(stato, pos));
  const sit = situazione(stato, pos);
  let ammesse;
  if (sit.daPagare <= 0) ammesse = AZIONI_LIBERE.slice();
  else {
    ammesse = ['fold', 'call'];
    if (!post.rilancio && o.stack > 0 && p.stack > sit.daPagare) ammesse.push('raise');
  }
  return { pos, fase: stato.fase, sit, ammesse };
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
    finoA = typeof dalModulo === 'number' && dalModulo > 0 ? dalModulo : sit.pot * FRAZIONE_PUNTATA[id];
    finoA = Math.max(GRANDE, finoA);
  }
  return Math.min(tetto, r1(finoA));
}

function restituisciEccesso(stato) {
  // se uno ha chiamato per meno (all-in corto) l'eccedenza torna a chi ha puntato
  const [a, b] = attivi(stato);
  if (!a || !b) return;
  const [alto, basso] = a.puntataStrada >= b.puntataStrada ? [a, b] : [b, a];
  const eccesso = r2(alto.puntataStrada - basso.puntataStrada);
  if (eccesso > 0 && basso.stack <= 0) {
    alto.stack = r2(alto.stack + eccesso);
    alto.puntataStrada = r2(alto.puntataStrada - eccesso);
    alto.investito = r2(alto.investito - eccesso);
    stato.storia.push(`${chi(stato, alto.pos)} si riprende ${bb(eccesso)} non chiamati`);
  }
}

function applicaPostflop(stato, t, id, azioniStrategia) {
  const post = stato.post;
  const pos = t.pos;
  const p = giocatore(stato, pos);
  const altro = altroDi(stato, pos);
  const o = giocatore(stato, altro);

  // il range pubblico di chi agisce si restringe con l'azione fatta
  try {
    const nuovo = restringiRange(post.range[pos], stato.board, t.sit, id);
    if (!rangeVuoto(nuovo)) post.range[pos] = nuovo;
  } catch (e) {
    stato.avvisi.push(`restringiRange: ${e.message}`);
  }

  if (id === 'fold') {
    p.inGioco = false;
    stato.storia.push(`${chi(stato, pos)} folda`);
    chiudi(stato, [altro], null);
    return;
  }
  if (id === 'check') {
    post.haAgito[pos] = true;
    stato.storia.push(`${chi(stato, pos)} fa check`);
    if (post.haAgito[altro]) fineStrada(stato);
    else post.turno = altro;
    return;
  }
  if (id === 'call') {
    const prima = p.puntataStrada;
    metti(p, o.puntataStrada);
    const tutto = p.stack <= 0 ? ' (all-in)' : '';
    stato.storia.push(`${chi(stato, pos)} chiama ${bb(p.puntataStrada - prima)}${tutto}`);
    restituisciEccesso(stato);
    fineStrada(stato);
    return;
  }
  // bet33 / bet75 / allin / raise
  const finoA = importoPostflop(stato, pos, id, t.sit, azioniStrategia);
  metti(p, finoA);
  if (id === 'raise') post.rilancio = true;
  post.haAgito[pos] = true;
  post.haAgito[altro] = false;
  if (p.stack <= 0) stato.storia.push(`${chi(stato, pos)} va all-in (${bb(p.puntataStrada)})`);
  else if (id === 'raise') stato.storia.push(`${chi(stato, pos)} rilancia a ${bb(p.puntataStrada)}`);
  else stato.storia.push(`${chi(stato, pos)} punta ${bb(p.puntataStrada)}`);
  post.turno = altro;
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
    risultatoHero: r2(hero.stack - STACK),
    faseFinale: stato.fase, // strada in cui si è chiusa l'azione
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
  return normalizza(f || { fold: 1 }, t.ammesse);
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
  return { check: 'Check', bet33: 'Punta 33%', bet75: 'Punta 75%', allin: 'All-in', fold: 'Fold', call: 'Call', raise: 'Rilancia' }[id] || id;
}

function preparaAttesa(stato, t, rng) {
  if (t.fase === 'preflop') {
    let spiegazione = '';
    try {
      spiegazione = descriviSpot(t.spot) || '';
    } catch (e) {
      /* niente spiegazione */
    }
    stato.attesa = {
      fase: 'preflop',
      pos: t.pos,
      spot: t.spot,
      ammesse: t.ammesse,
      azioni: t.ammesse.map((id) => ({ id, etichetta: etichettaPreflop(t.spot, id) })),
      freqGTO: frequenzePreflop(stato, t),
      spiegazione,
    };
    return;
  }
  const res = strategiaPostflop(t.sit, { veloce: false, rng });
  const perId = {};
  for (const a of res?.azioni || []) perId[a.id] = a;
  const ammesse = azioniValide(t.ammesse, res);
  stato.attesa = {
    fase: t.fase,
    pos: t.pos,
    sit: t.sit,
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
    res = strategiaPostflop(t.sit, { veloce: true, rng });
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
    if (!t) continue; // la mano è avanzata da sola (fine mano)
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
  });
  const t = { pos: a.pos, fase: a.fase, spot: a.spot, sit: a.sit, ammesse: a.ammesse };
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
