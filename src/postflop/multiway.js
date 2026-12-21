// Strategia POSTFLOP MULTIWAY: piatti a 3 (al massimo 4) giocatori, NLH cash 6-max 100bb.
//
// NOTA ONESTA: qui non c'è un solver, e i solver stessi in multiway sono poco affidabili e
// lentissimi. Questa è un'APPROSSIMAZIONE costruita a mano sopra la strategia testa a testa
// (stessa analisi della mano, stessa texture, stesse azioni), corretta con i principi noti
// del gioco a più giocatori. I numeri vanno presi come indicazioni di massima:
//  - si punta MOLTO meno spesso: per far foldare due o tre avversari serve che foldino tutti,
//    quindi i bluff puri spariscono quasi del tutto e si punta per valore e coi progetti forti;
//  - il c-bet dell'aggressore preflop è molto più basso che testa a testa;
//  - le soglie di valore salgono: con più avversari qualcuno ha spesso una mano migliore;
//  - per chiamare servono mani più forti: la "MDF" si divide fra più giocatori e l'equity
//    contro più range è più bassa (qui: equity contro uno elevata a un esponente che cresce
//    con il numero di avversari, i progetti la conservano meglio);
//  - chi è in mezzo (con giocatori che parlano dopo) gioca più stretto, sia puntando sia
//    chiamando: può essere rilanciato o "chiuso" in mezzo;
//  - chi non ha rilanciato preflop di solito fa check verso l'aggressore (niente donk);
//  - check-raise e rilanci quasi solo di valore (più protezione, pochi semi-bluff);
//  - slowplay quasi assente: con tanti giocatori i progetti vanno fatti pagare subito.
//
// Due modalità come testa a testa:
//  - veloce (per gli avversari e per restringere i range): solo stime, pochi microsecondi;
//  - precisa: Monte Carlo contro TUTTI i range ancora in gioco (si pesca una combo per
//    avversario, senza carte in comune) e, se c'è una puntata, contro il range di chi ha
//    puntato ristretto a quella puntata.
//
// La situazione `sit` ha gli stessi campi di quella testa a testa (mie, board, strada, pot,
// stack, daPagare, puntataVillain, ruolo, tipoPiatto, rangeHero, inPosizione...) più:
//   avversari: [{ pos, range, inGioco, giaAgito, dietroHero, aggressore?, puntata? }]
//   heroPos, numeroGiocatori, chiPunta (chi ha fatto l'ultima puntata o null), aggressorePos.
// Convenzione: pot = soldi nel mezzo MENO quello che l'eroe deve pagare (come testa a testa:
// senza puntata è il piatto, di fronte a una puntata è il piatto prima di pagarla).

import { comboDi, numeroCombo } from '../motore/carte.js';
import { codice, valutaCodici } from '../motore/valuta.js';
import { texture } from './texture.js';
import {
  analizzaMano, nomeManoFatta, statisticheRange, azioniOrdinate, equityStimata, dividiRilancio, NOME_AZIONE,
} from './strategia.js';
import { azioniPossibili, frazioneDi, ePuntata, idEquivalente, aggressivaPiuVicina } from './misure.js';

const ORDINE_POST = { SB: 0, BB: 1, UTG: 2, HJ: 3, CO: 4, BTN: 5 };

const sig = (x) => 1 / (1 + Math.exp(-x));
const lim = (x, a, b) => (x < a ? a : x > b ? b : x);
const r2 = (x) => Math.round(x * 100) / 100;

// ---------------------------------------------------------------------------
// Costruzione della situazione (la usano la simulazione e il generatore di spot)

/**
 * Situazione multiway vista da `heroPos`.
 * giocatori: [{ pos, mie?, range, inGioco, stack, puntata (sulla strada), giaAgito }]
 *            (tutti quelli che hanno visto il flop, eroe compreso)
 * piatto: tutti i soldi nel mezzo (puntate della strada comprese).
 */
export function sitMultiway({ heroPos, board, strada, giocatori, piatto, aggressore = null, tipoPiatto = 'singolo', chiPunta = null, rilanci = null }) {
  const hero = giocatori.find((g) => g.pos === heroPos);
  if (!hero) throw new Error('sitMultiway: eroe non trovato fra i giocatori');
  const altri = giocatori.filter((g) => g.pos !== heroPos);
  const attivi = altri.filter((g) => g.inGioco !== false);
  const maxP = Math.max(0, ...attivi.map((g) => g.puntata || 0));
  const hp = hero.puntata || 0;
  const daPagare = r2(Math.max(0, maxP - hp));
  const coperto = Math.max(0, ...attivi.map((g) => (g.stack || 0) + (g.puntata || 0) - hp));
  const ordH = ORDINE_POST[heroPos];
  const villain = attivi.find((g) => g.pos === chiPunta) || attivi.find((g) => g.pos === aggressore) || attivi[0];
  const st = strada || (board.length === 3 ? 'flop' : board.length === 4 ? 'turn' : 'river');
  return {
    mie: hero.mie ? hero.mie.slice() : null,
    board: board.slice(),
    strada: st,
    pot: r2(piatto - daPagare),
    stack: r2(Math.min(hero.stack, coperto)),
    daPagare,
    puntataVillain: r2(maxP),
    ruolo: heroPos === aggressore ? 'aggressore' : 'difensore',
    inPosizione: attivi.every((g) => ORDINE_POST[g.pos] < ordH),
    rangeHero: hero.range,
    rangeVillain: villain ? villain.range : null,
    tipoPiatto,
    heroPos,
    numeroGiocatori: attivi.length + 1,
    chiPunta: daPagare > 0 ? (chiPunta || villain?.pos || null) : null,
    aggressorePos: aggressore,
    rilanci: Number.isFinite(rilanci) ? rilanci : (daPagare > 0 && hp > 0 ? 1 : 0),
    villainPos: villain ? villain.pos : null,
    avversari: altri.map((g) => ({
      pos: g.pos,
      range: g.range,
      inGioco: g.inGioco !== false,
      giaAgito: !!g.giaAgito,
      dietroHero: ORDINE_POST[g.pos] > ordH,
      aggressore: g.pos === aggressore,
      puntata: r2(g.puntata || 0),
    })),
  };
}

// ---------------------------------------------------------------------------
// Equity contro più range (Monte Carlo)

const CACHE_COMBO = new Map();
function comboCodici(mano) {
  let v = CACHE_COMBO.get(mano);
  if (!v) {
    v = comboDi(mano).map(([a, b]) => [codice(a), codice(b)]);
    CACHE_COMBO.set(mano, v);
  }
  return v;
}

function comboPesate(range, morte) {
  const combo = [];
  const cumulata = [];
  let totale = 0;
  for (const mano in range) {
    const p = range[mano];
    if (!(p > 0)) continue;
    for (const [a, b] of comboCodici(mano)) {
      if (morte[a] || morte[b]) continue;
      combo.push(a, b);
      totale += p;
      cumulata.push(totale);
    }
  }
  return { combo, cumulata, totale };
}

function pescaIndice(cumulata, x) {
  let lo = 0, hi = cumulata.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cumulata[mid] > x) hi = mid; else lo = mid + 1;
  }
  return lo;
}

/**
 * Equity di `mie` contro più avversari, uno per range: a ogni giro si pesca una combo per
 * avversario (senza carte in comune con le altre), si completa il board e si vince solo
 * battendo tutti (i pareggi si dividono).
 */
export function equityMulti(mie, ranges, board = [], iterazioni = 1000, rng = Math.random) {
  const morte = new Uint8Array(52);
  const h0 = codice(mie[0]), h1 = codice(mie[1]);
  morte[h0] = 1; morte[h1] = 1;
  const b = board.map(codice);
  for (const c of b) morte[c] = 1;
  const liste = ranges.filter(Boolean).map((r) => comboPesate(r, morte)).filter((l) => l.cumulata.length);
  if (!liste.length) return 0.5;
  const mazzo = [];
  for (let c = 0; c < 52; c++) if (!morte[c]) mazzo.push(c);
  const nm = mazzo.length;
  const manca = 5 - b.length;
  const n = liste.length;
  const io = new Uint8Array(7);
  const loro = [];
  for (let i = 0; i < n; i++) loro.push(new Uint8Array(7));
  io[0] = h0; io[1] = h1;
  for (let i = 0; i < b.length; i++) { io[2 + i] = b[i]; for (const l of loro) l[2 + i] = b[i]; }
  const segno = new Uint32Array(52);
  let timbro = 0, punti = 0, contate = 0;

  for (let it = 0; it < iterazioni; it++) {
    timbro++;
    let ok = true;
    for (let j = 0; j < n && ok; j++) {
      const L = liste[j];
      ok = false;
      for (let t = 0; t < 25; t++) {
        const k = pescaIndice(L.cumulata, rng() * L.totale);
        const x = L.combo[2 * k], y = L.combo[2 * k + 1];
        if (segno[x] === timbro || segno[y] === timbro) continue;
        segno[x] = timbro; segno[y] = timbro;
        loro[j][0] = x; loro[j][1] = y;
        ok = true;
        break;
      }
    }
    if (!ok) continue;
    for (let i = 0; i < manca; i++) {
      let c;
      do { c = mazzo[(rng() * nm) | 0]; } while (segno[c] === timbro);
      segno[c] = timbro;
      io[2 + b.length + i] = c;
      for (const l of loro) l[2 + b.length + i] = c;
    }
    const mio = valutaCodici(io, 7);
    let meglio = -1, pari = 0;
    for (const l of loro) {
      const v = valutaCodici(l, 7);
      if (v > meglio) { meglio = v; pari = v === mio ? 1 : 0; } else if (v === meglio && v === mio) pari++;
    }
    if (mio > meglio) punti += 1;
    else if (mio === meglio) punti += 1 / (1 + pari);
    contate++;
  }
  return contate ? punti / contate : 0.5;
}

// ---------------------------------------------------------------------------
// Stima veloce dell'equity contro più avversari

// Da un'equity "contro uno" a quella contro k avversari: la parte di mano fatta si eleva a k
// (bisogna battere tutti), la parte dei progetti si conserva (quando chiudi, di solito vinci
// contro tutti). k può essere frazionario: chi deve ancora parlare conta meno, perché spesso folda.
function combina(eq, d, k) {
  const dd = lim(d, 0, 0.6) * 0.75;
  const base = lim((eq - dd) / (1 - dd), 0.005, 0.995);
  const bk = Math.pow(base, Math.max(1, k));
  return lim(bk + (1 - bk) * dd, 0, 1);
}

function eqVsVeloce(h, c) {
  // chi punta in multiway ha un range più forte che testa a testa: un po' di spinta in più
  const eqUno = Math.max(0.01, equityStimata(h, { daPagare: c.daPagare, pot: c.potRif, strada: c.strada, rilanci: c.rilanci }) - 0.03);
  return combina(eqUno, h.d, 1 + 0.85 * c.nPagato + 0.45 * c.nDietro);
}

// ---------------------------------------------------------------------------
// Contesto (tutto ciò che non dipende dalle carte dell'eroe)

function contestoMW(sit) {
  const board = sit.board;
  const tex = texture(board);
  const strada = sit.strada || (board.length === 3 ? 'flop' : board.length === 4 ? 'turn' : 'river');
  const avv = (sit.avversari || []).filter((a) => a.inGioco !== false);
  const nOpp = Math.max(1, avv.length);
  const heroPos = sit.heroPos;
  const daPagare = sit.daPagare || 0;
  const puntataVillain = sit.puntataVillain || daPagare;
  const heroBet = Math.max(0, puntataVillain - daPagare);

  // vantaggio di range: media dei confronti con ciascun avversario
  const sH = statisticheRange(sit.rangeHero, board, tex);
  let adv = 0, nutAdv = 0, conti = 0;
  if (sH && sH.combo > 0) {
    for (const a of avv) {
      const sV = statisticheRange(a.range, board, tex);
      if (!sV || !(sV.combo > 0)) continue;
      adv += lim((sH.media - sV.media) * 6 + (sH.forti - sV.forti) * 2.5, -1, 1);
      nutAdv += lim((sH.nut - sV.nut) * 6, -1, 1);
      conti++;
    }
  }
  if (conti) { adv /= conti; nutAdv /= conti; } else {
    const aggr = sit.ruolo === 'aggressore';
    adv = aggr ? (tex.alta && !tex.bagnato ? 0.4 : 0.15) : -0.2;
    nutAdv = aggr ? 0.05 : 0;
  }

  const aggrPos = sit.aggressorePos || (avv.find((a) => a.aggressore) || {}).pos || (sit.ruolo === 'aggressore' ? heroPos : null);
  let chiPunta = null, nPagato = 0, nDietro = 0;
  if (daPagare > 0) {
    chiPunta = sit.chiPunta || (avv.slice().sort((x, y) => (y.puntata || 0) - (x.puntata || 0))[0] || {}).pos || null;
    for (const a of avv) {
      if (a.pos === chiPunta) continue;
      if (a.puntata !== undefined && a.puntata >= puntataVillain - 1e-9) nPagato++;
      else nDietro++;
    }
    // senza il campo puntata non si sa chi ha già pagato: si contano "dietro" quelli che non hanno agito
    if (avv.every((a) => a.puntata === undefined)) {
      nPagato = 0;
      nDietro = avv.filter((a) => a.pos !== chiPunta && !a.giaAgito).length;
    }
  } else {
    nDietro = avv.filter((a) => !a.giaAgito).length;
  }
  const aggrAvv = aggrPos && aggrPos !== heroPos ? avv.find((a) => a.pos === aggrPos) : null;
  const inPos = sit.inPosizione !== undefined ? !!sit.inPosizione
    : avv.every((a) => ORDINE_POST[a.pos] < ORDINE_POST[heroPos]);
  return {
    tex, strada, adv, nutAdv, sH, avv, nOpp, heroPos,
    pot: sit.pot, stack: sit.stack, daPagare, puntataVillain, heroBet,
    rilanci: Number.isFinite(sit.rilanci) ? sit.rilanci : heroBet > 0 ? 1 : 0,
    multi: true,
    potRif: Math.max(1, sit.pot - nPagato * puntataVillain),
    inPos, ruolo: sit.ruolo, tipoPiatto: sit.tipoPiatto || 'singolo',
    chiPunta, nPagato, nDietro, aggrPos,
    aggrDietro: !!(aggrAvv && !aggrAvv.giaAgito && daPagare <= 0),
    aggrHaCheckato: !!(aggrAvv && aggrAvv.giaAgito && daPagare <= 0),
  };
}

// ---------------------------------------------------------------------------
// Politica senza puntata da pagare: check / bet33 / bet75 / allin

function politicaPuntata(h, c, azioni) {
  const { tex, strada, adv, nutAdv, inPos, ruolo, nOpp, nDietro } = c;
  const v = h.v, d = h.d;
  const extra = nOpp - 2; // 0 a tre giocatori, 1 a quattro

  let A = 0.36 + 0.4 * adv + 0.2 * nutAdv + (inPos ? 0.08 : -0.04) - 0.1 * extra - 0.04 * nDietro;
  if (ruolo === 'aggressore') A += 0.25 * (0.3 - tex.umido) + (tex.alta ? 0.08 : tex.bassa ? -0.08 : 0);
  // chi non è l'aggressore e ha l'aggressore dietro fa check e aspetta (niente donk)
  const donk = ruolo !== 'aggressore' && c.aggrDietro;
  if (donk) A -= strada === 'flop' ? 0.25 : 0.1;
  if (c.aggrHaCheckato) A += 0.04;
  A = lim(A, 0.03, 0.9);

  // valore: soglia più alta che testa a testa, e sale con più avversari e con chi parla dopo
  const sogliaBase = strada === 'flop' ? 0.62 : strada === 'turn' ? 0.67 : 0.72;
  const Tv = sogliaBase + 0.04 * extra + 0.02 * nDietro - 0.15 * (A - 0.4) - (ruolo === 'aggressore' ? 0.03 : 0);
  let pv = sig((v - Tv) / 0.035);
  if (donk) pv *= strada === 'flop' ? 0.4 : 0.7; // le mani forti preferiscono il check-raise
  // niente slowplay: in multiway i progetti vanno fatti pagare subito

  // mani medie: quasi sempre check (un po' di protezione per l'aggressore sui board secchi)
  let pm = lim((A - 0.4) * 0.9, 0, 0.3) * (ruolo === 'aggressore' ? 1 : 0.5);
  if (strada === 'turn') pm *= 0.5;
  if (strada === 'river') pm *= 0.2;

  // progetti forti: semi-bluff (quelli deboli fanno check)
  const pd = strada === 'river' ? 0 : sig((d - 0.27) / 0.035) * lim(0.15 + 0.6 * A, 0.1, 0.65) * (donk ? 0.5 : 1);

  // aria: i bluff puri quasi spariscono
  let pa = (strada === 'flop' ? 0.14 : strada === 'turn' ? 0.06 : 0.04) * A * A * (extra > 0 ? 0.4 : 1);
  if (h.blocker) pa *= 1.3;
  pa = lim(pa, 0, 0.1);

  const wBasso = 1 - sig((v - 0.27) / 0.025);
  const pBluff = 1 - (1 - pd) * (1 - wBasso * pa);
  const pMedia = (1 - wBasso) * pm;
  const mV = pv;
  const mB = (1 - pv) * pBluff;
  const mM = (1 - pv) * (1 - pBluff) * pMedia;

  // taglia: board bagnati e strade avanzate -> più grande (protezione e polarizzazione)
  let P = 0.2 + 0.5 * tex.umido + (strada === 'turn' ? 0.12 : strada === 'river' ? 0.2 : 0)
    + 0.25 * Math.max(0, nutAdv) - 0.15 * Math.max(0, adv) * (1 - tex.umido)
    - (tex.accoppiato ? 0.08 : 0) - (tex.monotone && strada === 'flop' ? 0.12 : 0);
  P = lim(P, 0.05, 0.9);
  const gV = Math.min(0.95, P * (0.5 + 0.8 * sig((v - 0.8) / 0.04)));
  const gB = pd + wBasso * pa > 0 ? (pd * Math.min(0.95, P * (0.7 + 0.5 * tex.umido)) + wBasso * pa * P * 0.5) / (pd + wBasso * pa) : P;
  const gM = P * 0.1;

  const pBet = mV + mB + mM;
  let grande = mV * gV + mB * gB + mM * gM;
  let piccola = pBet - grande;

  // misure del nodo (in multiway niente overbet: 33/75, 50/75 nei piatti 3bet, + all-in con SPR basso)
  const ids = azioni.map((a) => a.id);
  const puntate = ids.filter(ePuntata).sort((a, b) => frazioneDi(a) - frazioneDi(b));
  const idPiccola = puntate.length >= 2 ? puntate[0] : puntate.find((x) => frazioneDi(x) < 0.6) || null;
  const idGrande = puntate.length >= 2 ? puntate[puntate.length - 1] : puntate.find((x) => frazioneDi(x) >= 0.6) || null;
  const haAllin = ids.includes('allin');
  let allin = 0;
  if (haAllin) {
    const spr = c.stack / Math.max(c.pot, 1e-9);
    const quota = lim((mV * sig((v - 0.8) / 0.04) * 0.7 + mB * 0.4) / Math.max(1e-9, mV + mB + mM), 0, 1) * lim(1.6 - 0.5 * spr, 0.5, 1);
    allin = grande * quota;
    grande -= allin;
  }
  if (!idGrande) { if (haAllin) allin += grande; else piccola += grande; grande = 0; }
  if (!idPiccola) { if (idGrande) grande += piccola; else allin += piccola; piccola = 0; }

  const freq = { check: 1 - pBet };
  if (idPiccola) freq[idPiccola] = piccola;
  if (idGrande) freq[idGrande] = grande;
  if (haAllin) freq.allin = allin;

  const tipo = mV >= Math.max(mB, mM) && v >= Tv - 0.1 ? 'valore'
    : (pd > 0.2 && d >= 0.12) ? 'progetto'
    : wBasso > 0.5 ? 'aria' : 'media';
  return { freq, info: { A, P, Tv, tipo, pv, donk } };
}

// ---------------------------------------------------------------------------
// Politica di fronte a una puntata: fold / call / raise

function politicaRisposta(h, c, azioni, eqVs) {
  const { strada, tex, pot, stack, nDietro, nOpp } = c;
  const v = h.v, d = h.d;
  const daPagare = Math.min(c.daPagare, stack);
  const r = c.daPagare / Math.max(c.potRif, 1e-9);
  const serve = daPagare / Math.max(1e-9, pot + 2 * daPagare); // pot odds (pot = piatto prima di pagare)

  // realizzazione: peggiore con giocatori dietro e fuori posizione; i progetti hanno implied odds
  let R = 1;
  if (strada !== 'river') {
    R = (nDietro === 0 && c.inPos ? 0.9 : 0.8) + 0.5 * (eqVs - 0.5);
    if (d >= 0.15) R += 0.1;
    R = lim(R, 0.6, 1.05);
    // SPR basso dopo il call (o call all-in): l'equity si realizza quasi tutta, come testa a testa
    const sprDopo = Math.max(0, stack - daPagare) / Math.max(1e-9, pot + 2 * daPagare);
    R = 1 - (1 - R) * lim(sprDopo / 1.5, 0, 1);
  }
  // chi è in mezzo rischia il rilancio di chi parla dopo: chiama più stretto
  const margine = eqVs * R - serve - 0.025 * nDietro;
  const pCont = sig(margine / 0.035);

  const puoRilanciare = azioni.some((a) => a.id === 'raise' || a.id === 'allin');
  let pR = 0;
  if (puoRilanciare) {
    // contro un rilancio (3bet postflop) solo le mani al top, niente semi-bluff
    const sopra = c.rilanci >= 1 ? 0.1 : 0;
    const Tr = Math.min(0.98, (strada === 'flop' ? 0.82 : strada === 'turn' ? 0.86 : 0.9) + 0.02 * Math.max(0, nOpp - 2) + sopra);
    const pRv = sig((v - Tr) / 0.03) * (strada === 'river' ? 0.85 : 0.8);
    let pRd = 0;
    if (strada !== 'river' && c.rilanci < 1) {
      pRd = sig((d - 0.3) / 0.04) * (r <= 0.5 ? 0.1 : 0.05) * (nDietro ? 0.5 : 1) * (strada === 'turn' ? 0.6 : 1);
      if (tex.accoppiato) pRd *= 0.7;
    }
    if (stack <= pot * 0.8) pRd *= 0.5;
    pR = 1 - (1 - pRv) * (1 - pRd);
  }
  const freq = { fold: (1 - pR) * (1 - pCont), call: (1 - pR) * pCont, ...dividiRilancio(pR, c, azioni) };
  return { freq, info: { serve, eqVs, r, pCont } };
}

function decidi(h, c, azioni, eqVs) {
  if (c.daPagare > 0) return politicaRisposta(h, c, azioni, eqVs);
  return politicaPuntata(h, c, azioni);
}

// ---------------------------------------------------------------------------
// Spiegazione in italiano (nasce dalle frequenze finali, come testa a testa)

function pct(x) { return Math.round(x * 100) + '%'; }

function fraseMisto(freq) {
  const [primo, secondo] = azioniOrdinate(freq);
  if (!secondo || secondo[1] < 0.2) return '';
  const nome = (id) => NOME_AZIONE[id] || id;
  return ' È uno spot misto: ' + nome(primo[0]) + ' ' + pct(primo[1]) + ', ma anche ' +
    nome(secondo[0]) + ' ' + pct(secondo[1]) + '.';
}

function spiegaPuntata(h, c, info, freq) {
  const n = c.nOpp + 1;
  const nome = nomeManoFatta(h);
  const top = azioniOrdinate(freq)[0][0];
  let s1 = 'Piatto a ' + n + ' giocatori, board ' + c.tex.descrizione + ': ';
  if (info.donk) s1 += "chi non ha rilanciato preflop di solito fa check e lascia parlare l'aggressore.";
  else if (c.nDietro > 0 && c.ruolo === 'aggressore') s1 += 'hai giocatori che parlano dopo di te, quindi punti meno spesso e quasi solo per valore.';
  else if (c.ruolo === 'aggressore') s1 += 'in multiway il c-bet è molto meno frequente che testa a testa.';
  else if (c.aggrHaCheckato) s1 += "l'aggressore ha fatto check, ma contro più avversari si punta comunque poco e quasi solo per valore.";
  else s1 += 'contro più avversari si punta meno spesso, quasi solo per valore e coi progetti forti.';

  let s2 = 'Con ' + nome + ' ';
  const tipo = info.tipo;
  if (top === 'check') {
    if (tipo === 'valore' && info.donk && h.v >= 0.8) s2 += "sei forte, ma conviene il check: lascia puntare l'aggressore e poi rilancia (check-raise).";
    else if (tipo === 'valore') s2 += 'hai una mano buona, ma contro più avversari non basta per puntare per valore: check.';
    else if (tipo === 'progetto') s2 += 'il progetto non basta per un semi-bluff contro più giocatori: check e vedi la prossima carta.';
    else if (tipo === 'media') s2 += "hai un po' di valore da showdown: check, contro più avversari una mano media non regge una puntata.";
    else s2 += 'niente bluff contro più avversari, qualcuno ha quasi sempre qualcosa: fai check.';
  } else if (top === 'bet50') {
    if (tipo === 'valore') s2 += 'sei avanti: punta metà piatto per valore, col piatto già gonfio la misura media fa pagare più avversari e prepara l\'all-in.';
    else if (tipo === 'progetto') s2 += 'punta metà piatto come semi-bluff: il progetto è forte e puoi vincere subito o migliorare.';
    else if (tipo === 'media') s2 += 'una puntata media (metà piatto) protegge la mano.';
    else s2 += 'un bluff con metà piatto, raro in multiway' + (h.blocker ? ': almeno hai il blocker al colore.' : '.');
  } else if (top === 'bet33') {
    if (tipo === 'valore') s2 += 'sei avanti: punta per valore, piccolo per farti pagare da più mani peggiori.';
    else if (tipo === 'progetto') s2 += 'punta piccolo come semi-bluff: il progetto è forte e costa poco.';
    else if (tipo === 'media') s2 += 'una puntata piccola protegge la mano senza gonfiare il piatto.';
    else s2 += 'un bluff piccolo, raro in multiway' + (h.blocker ? ': almeno hai il blocker al colore.' : '.');
  } else {
    const azione = top === 'allin' ? 'vai all-in' : 'punta grande';
    if (tipo === 'valore') s2 += 'sei avanti: ' + azione + ' per valore e per protezione, con più avversari ci sono tanti progetti che devono pagare.';
    else if (tipo === 'progetto') s2 += azione + ' come semi-bluff: il progetto è forte, puoi vincere subito o migliorare.';
    else if (tipo === 'media') s2 += azione + ': qui la mano va giocata in modo polarizzato.';
    else s2 += azione + ' come bluff, ma in multiway è raro.';
  }
  return s1 + ' ' + s2 + fraseMisto(freq);
}

function spiegaRisposta(h, c, info, precisa, freq) {
  const n = c.nOpp + 1;
  const nome = nomeManoFatta(h);
  // "ti hanno rilanciato" solo se l'eroe aveva puntato; altrimenti il rilancio è sulla puntata di un altro
  const rilancio = c.heroBet > 0 ? 'ti hanno rilanciato' : "c'è già un rilancio";
  let s1 = 'Piatto a ' + n + ' giocatori: ' + (c.rilanci >= 1 ? rilancio + ' (' + pct(info.r) + ' del piatto), e chi rilancia in multiway ha quasi sempre una mano molto forte' : 'ti puntano il ' + pct(info.r) + ' del piatto');
  if (c.nPagato > 0) s1 += ', ' + (c.nPagato === 1 ? 'uno ha già pagato' : c.nPagato + ' hanno già pagato');
  if (c.nDietro > 0) s1 += (c.nPagato > 0 ? ' e ' : ', e ') + "c'è ancora chi parla dopo di te";
  s1 += '. Per chiamare ti serve circa il ' + pct(info.serve) + ' di equity, e contro più avversari è più difficile averla.';
  const eqTxt = precisa ? ' (circa ' + pct(info.eqVs) + ' contro tutti)' : '';
  const top = azioniOrdinate(freq)[0][0];
  let s2 = 'Con ' + nome + ' ';
  if (top === 'raise' || top === 'allin') {
    const azione = top === 'allin' ? 'vai all-in' : 'rilancia';
    s2 += h.v >= 0.8 ? 'sei molto avanti: ' + azione + ' per valore e per protezione, con tanti giocatori nel piatto i progetti devono pagare.'
      : 'hai tanta equity' + eqTxt + ': ' + azione + ' come semi-bluff (in multiway succede di rado).';
  } else if (top === 'call') {
    s2 += h.v >= 0.84 ? 'sei molto forte: qui chiamare tiene dentro anche gli altri giocatori.'
      : 'hai equity sufficiente' + eqTxt + ': chiama.';
  } else {
    s2 += 'contro più avversari non hai abbastanza equity' + eqTxt + ': lascia.';
  }
  return s1 + ' ' + s2 + fraseMisto(freq);
}

// ---------------------------------------------------------------------------
// API

function normalizza(freq) {
  let t = 0;
  for (const k in freq) { if (!(freq[k] > 0)) freq[k] = 0; t += freq[k]; }
  if (t <= 0) { const k = Object.keys(freq)[0]; freq[k] = 1; return freq; }
  for (const k in freq) freq[k] = Math.round((freq[k] / t) * 1e4) / 1e4;
  let somma = 0, top = null;
  for (const k in freq) { somma += freq[k]; if (top === null || freq[k] > freq[top]) top = k; }
  freq[top] = Math.round((freq[top] + 1 - somma) * 1e4) / 1e4;
  return freq;
}


/**
 * La situazione come la vedeva chi ha puntato, appena prima di puntare (approssimata: chi
 * parla prima di lui aveva fatto check, chi parla dopo non aveva ancora agito).
 * Serve per restringere il suo range alla puntata. Restituisce { sit, id } o null.
 */
function sitDelPuntatore(sit, c) {
  const b = c.avv.find((a) => a.pos === c.chiPunta);
  if (!b || !b.range) return null;
  const totale = sit.pot + sit.daPagare;
  const ordB = ORDINE_POST[b.pos];
  const eroe = { pos: sit.heroPos, range: sit.rangeHero, inGioco: true };
  const altri = [eroe, ...c.avv.filter((a) => a.pos !== b.pos)];
  let pot, daPagare, puntataVillain, id;
  if (c.heroBet > 0) {
    // ha rilanciato sopra la puntata dell'eroe
    daPagare = c.heroBet;
    puntataVillain = c.heroBet;
    pot = Math.max(1, totale - c.puntataVillain * (1 + c.nPagato) - c.heroBet);
    id = 'raise';
  } else {
    daPagare = 0;
    puntataVillain = 0;
    pot = Math.max(1, totale - c.puntataVillain * (1 + c.nPagato));
  }
  // stack uguali a inizio strada: prima di puntare aveva quello che ha l'eroe più la sua puntata
  const stack = sit.stack + c.heroBet;
  const s = {
    mie: null,
    board: sit.board,
    strada: sit.strada,
    pot: r2(pot),
    stack: r2(stack),
    daPagare,
    puntataVillain,
    ruolo: b.pos === c.aggrPos ? 'aggressore' : 'difensore',
    inPosizione: altri.every((a) => ORDINE_POST[a.pos] < ordB),
    rangeHero: b.range,
    rangeVillain: sit.rangeHero,
    tipoPiatto: sit.tipoPiatto,
    rilanci: c.heroBet > 0 ? Math.max(0, c.rilanci - 1) : 0,
    heroPos: b.pos,
    numeroGiocatori: altri.length + 1,
    chiPunta: c.heroBet > 0 ? sit.heroPos : null,
    aggressorePos: c.aggrPos,
    avversari: altri.map((a) => ({
      pos: a.pos,
      range: a.range,
      inGioco: true,
      giaAgito: c.heroBet > 0 ? a.pos === sit.heroPos || ORDINE_POST[a.pos] < ordB : ORDINE_POST[a.pos] < ordB,
      dietroHero: ORDINE_POST[a.pos] > ordB,
      aggressore: a.pos === c.aggrPos,
      puntata: c.heroBet > 0 && a.pos === sit.heroPos ? c.heroBet : 0,
    })),
  };
  const azioniB = azioniPossibili({ ...s, tex: c.tex, strada: c.strada, multi: true });
  id = aggressivaPiuVicina(azioniB, c.puntataVillain) || id || 'bet75';
  return { sit: s, id };
}

function massa(range) {
  let t = 0;
  for (const m in range) if (range[m] > 0) t += range[m] * numeroCombo(m);
  return t;
}

// Il range ristretto dal nostro modello approssimato è spesso troppo "pulito" (troppo forte):
// per non fidarsi ciecamente lo si mescola col range di partenza, che pesa la quota `quota`.
function ammorbidisci(ristretto, intero, quota) {
  const mr = massa(ristretto), mi = massa(intero);
  if (!(mr > 0) || !(mi > 0)) return ristretto;
  const k = (quota / (1 - quota)) * (mr / mi);
  const out = {};
  for (const m in intero) {
    const w = Math.min(1, (ristretto[m] || 0) + k * (intero[m] || 0));
    if (w > 0) out[m] = w;
  }
  return out;
}

function haCombo(range, morte) {
  for (const m in range) if (range[m] > 0 && comboDi(m, morte).length) return true;
  return false;
}

/**
 * Strategia per un piatto a 3-4 giocatori. Stesso formato di strategiaPostflop:
 * { azioni: [{ id, etichetta, importo }], freq: { id: 0..1 }, spiegazione }.
 */
export function strategiaMultiway(sit, opzioni = { veloce: false, rng: undefined }) {
  const veloce = !!(opzioni && opzioni.veloce);
  const rng = (opzioni && opzioni.rng) || Math.random;
  const c = contestoMW(sit);
  const azioni = azioniPossibili(c);
  let h = analizzaMano(sit.mie, sit.board, c.tex);
  let eqVs = null;
  let precisa = false;

  if (!veloce) {
    const morte = sit.mie.concat(sit.board);
    if (c.daPagare > 0) {
      // contro il range di chi ha puntato (ristretto alla puntata) e quelli di chi ha già pagato;
      // chi deve ancora parlare conta solo in parte (spesso folda)
      const b = c.avv.find((a) => a.pos === c.chiPunta);
      let rB = b ? b.range : null;
      const sb = sitDelPuntatore(sit, c);
      if (sb && rB) {
        try {
          const ristretto = restringiRangeMultiway(rB, sit.board, sb.sit, sb.id);
          if (haCombo(ristretto, morte)) rB = ammorbidisci(ristretto, rB, 0.4);
        } catch (e) { /* resta il range intero */ }
      }
      const pagato = c.avv.filter((a) => a.pos !== c.chiPunta && a.puntata !== undefined && a.puntata >= c.puntataVillain - 1e-9).map((a) => a.range);
      const ranges = [rB, ...pagato].filter((r) => r && haCombo(r, morte));
      if (ranges.length) {
        precisa = true;
        let eqMC = equityMulti(sit.mie, ranges, sit.board, 900, rng);
        eqMC *= Math.pow(lim(h.eq, 0.05, 1), 0.4 * c.nDietro);
        eqVs = 0.75 * eqMC + 0.25 * eqVsVeloce(h, c);
      }
    } else {
      const ranges = c.avv.map((a) => a.range).filter((r) => r && haCombo(r, morte));
      if (ranges.length) {
        precisa = true;
        const eqMC = equityMulti(sit.mie, ranges, sit.board, 900, rng);
        const stima = combina(h.eq, h.d, ranges.length);
        const delta = lim(eqMC - stima, -0.12, 0.12) * 0.5;
        h = { ...h, v: lim(h.v + delta, 0.01, 1), eq: lim(h.eq + delta, 0, 1), eqMC };
      }
    }
  }
  if (c.daPagare > 0 && eqVs === null) eqVs = eqVsVeloce(h, c);

  const { freq, info } = decidi(h, c, azioni, eqVs);
  for (const a of azioni) if (!(a.id in freq)) freq[a.id] = 0;
  for (const k of Object.keys(freq)) if (!azioni.some((a) => a.id === k)) delete freq[k];
  normalizza(freq);

  const spiegazione = c.daPagare > 0 ? spiegaRisposta(h, c, info, precisa, freq) : spiegaPuntata(h, c, info, freq);
  return { azioni, freq, spiegazione };
}

/**
 * Come restringiRange, ma con la strategia multiway veloce: nuovo peso di ogni mano =
 * peso * frequenza media (sulle combo non bloccate dal board) con cui farebbe `idAzione`.
 */
export function restringiRangeMultiway(range, board, sitDiChiAgisce, idAzione) {
  const sit = { ...sitDiChiAgisce, board, rangeHero: range };
  if (!sit.strada) sit.strada = board.length === 3 ? 'flop' : board.length === 4 ? 'turn' : 'river';
  const c = contestoMW(sit);
  const azioni = azioniPossibili(c);
  const id = idEquivalente(idAzione, azioni);
  const out = {};
  for (const mano in range) {
    const w = range[mano];
    if (!(w > 0)) continue;
    const combo = comboDi(mano, board);
    if (!combo.length) continue;
    let somma = 0;
    for (const cb of combo) {
      const h = analizzaMano(cb, board, c.tex);
      const eqVs = c.daPagare > 0 ? eqVsVeloce(h, c) : null;
      const { freq } = decidi(h, c, azioni, eqVs);
      let t = 0;
      for (const k in freq) t += freq[k] > 0 ? freq[k] : 0;
      somma += t > 0 ? (freq[id] || 0) / t : 0;
    }
    const nw = w * (somma / combo.length);
    if (nw > 1e-4) out[mano] = Math.round(nw * 1e5) / 1e5;
  }
  return out;
}
