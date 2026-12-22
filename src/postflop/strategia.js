// Strategia POSTFLOP (No-Limit Hold'em cash 6-max, 100bb).
//
// NOTA ONESTA: qui non c'è un solver. Questa strategia è un'APPROSSIMAZIONE costruita a
// mano sui principi GTO più noti, non un equilibrio calcolato. Le frequenze sono sensate e
// coerenti fra loro (le mani simili fanno cose simili, il range intero punta più o meno
// spesso a seconda del board), ma i numeri precisi di un solver possono essere diversi anche
// di parecchio in certi spot. Principi usati:
//  - texture del board (secco/bagnato, alto/basso, accoppiato, monotone, connesso);
//  - vantaggio di range e di nut, misurato confrontando i due range sul board;
//  - chi ha vantaggio punta spesso e piccolo, chi non ce l'ha punta meno e più grande;
//  - le puntate grandi sono polarizzate (mani forti + progetti/bluff), le mani medie fanno check;
//  - semi-bluff con i progetti, bluff migliori con i blocker, l'aria al river si arrende;
//  - di fronte a una puntata: pot odds ed equity (contro il range che punta), MDF;
//  - rilanci per valore con le mani molto forti, a volte semi-bluff coi progetti forti;
//  - frequenze miste ai bordi (sigmoidi): fra "sempre" e "mai" ci sono mix credibili.
//
// Due modalità:
//  - veloce: solo classificaMano + texture + statistiche dei range (in cache). Costa pochissimo,
//    la usa la simulazione per far giocare gli avversari e per restringere i range.
//  - precisa (default): come la veloce, ma l'equity è calcolata con Monte Carlo contro il range
//    dell'avversario (ristretto alla puntata, se c'è una puntata da pagare).
//
// Convenzione sui range: {mano: peso} con peso = probabilità che OGNI combo di quella mano sia
// nel range (0..1). Le combo bloccate dal board le toglie chi usa il range (equity, comboDi...).

//
// Misure (vedi misure.js, le stesse del solver): al flop 33% e 75%; al turn e al river 33%, 75% e
// overbet 125% (50% al posto del 33% nei piatti 3bet e sui board bagnati); all-in quando lo stack
// è al massimo 2 volte il piatto. Di fronte a una puntata: fold, call, rilancio a 3x e all-in
// (con SPR basso), fino a 2 rilanci per strada. Il range che rilancia un rilancio (3bet
// postflop) è molto forte: quasi solo mani al top, qualche progetto forte al flop.
//
// Campi in più della `sit` (facoltativi): rilanci (quanti rilanci ci sono già stati sulla strada;
// se manca: 1 se l'eroe aveva già puntato, altrimenti 0), azioniStrada ([{pos, id, importo}],
// le azioni della strada in ordine, importo = totale messo sulla strada), potInizio e
// stackInizio (piatto e stack effettivo a inizio strada), heroPos, villainPos.

import { RANGHI, comboDi } from '../motore/carte.js';
import { classificaMano, equity, codice, valutaCodici } from '../motore/valuta.js';
import { texture, valoreRango, cartaBella } from './texture.js';
import {
  azioniPossibili, misurePuntata, frazioneDi, ePuntata, eAggressiva, idEquivalente, aggressivaPiuVicina, formattaBB,
} from './misure.js';

export { texture } from './texture.js';
export { generaSpotPostflop } from './spot.js';
export { formattaBB, misurePuntata, MAX_RILANCI } from './misure.js';

// ---------------------------------------------------------------------------
// Utilità

const sig = (x) => 1 / (1 + Math.exp(-x));
const lim = (x, a, b) => (x < a ? a : x > b ? b : x);

const R_IDX = {};
for (let i = 0; i < RANGHI.length; i++) R_IDX[RANGHI[i]] = i + 2;

// ---------------------------------------------------------------------------
// Analisi della mano dell'eroe sul board

// Forza della mano fatta (v) -> equity media contro il range intero dell'avversario.
// Punti tarati con il Monte Carlo su piatti BTN vs BB (vedi test): servono per le pot odds
// e per confrontare i range, mentre v resta la scala per decidere valore / medie / aria.
const TABELLA_EQ = {
  flop: [[0, 0.27], [0.04, 0.29], [0.15, 0.4], [0.17, 0.44], [0.33, 0.47], [0.35, 0.52], [0.44, 0.645],
    [0.53, 0.75], [0.64, 0.79], [0.72, 0.8], [0.8, 0.84], [0.9, 0.92], [1, 0.99]],
  turn: [[0, 0.19], [0.04, 0.21], [0.15, 0.33], [0.17, 0.355], [0.33, 0.46], [0.35, 0.49], [0.44, 0.65],
    [0.53, 0.745], [0.64, 0.8], [0.72, 0.81], [0.8, 0.83], [0.9, 0.9], [1, 0.99]],
  river: [[0, 0.1], [0.04, 0.13], [0.15, 0.25], [0.17, 0.29], [0.33, 0.46], [0.35, 0.48], [0.44, 0.645],
    [0.53, 0.75], [0.64, 0.8], [0.72, 0.8], [0.8, 0.84], [0.9, 0.89], [1, 0.99]],
};

function interpola(punti, x) {
  if (x <= punti[0][0]) return punti[0][1];
  for (let i = 1; i < punti.length; i++) {
    const [x1, y1] = punti[i];
    if (x <= x1) {
      const [x0, y0] = punti[i - 1];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0 || 1);
    }
  }
  return punti[punti.length - 1][1];
}

/**
 * Forza della mano fatta (v, 0..1, circa "equity contro un range che continua"),
 * valore dei progetti (d, probabilità di migliorare a una mano forte) e altre info.
 */
export function analizzaMano(mie, board, tex = texture(board)) {
  const cl = classificaMano(mie, board);
  const n = board.length;
  const strada = n === 3 ? 'flop' : n === 4 ? 'turn' : 'river';
  const v1 = R_IDX[mie[0][0]], v2 = R_IDX[mie[1][0]];
  const alta = Math.max(v1, v2);
  const f = cl.fatta;
  let v;

  if (cl.delBoard) {
    v = 0.15 + (alta === 14 ? 0.03 : 0);
  } else {
    switch (f) {
      case 'scala_colore': v = 1; break;
      case 'poker': v = 0.99; break;
      case 'full': v = 0.95; break;
      case 'colore': {
        // quante carte dello stesso seme, fuori dal board e dalla nostra mano, battono la nostra
        const s = tex.semeDominante;
        const mieSeme = mie.filter(c => c[1] === s).map(c => R_IDX[c[0]]);
        const top = Math.max(...mieSeme);
        let sopra = 0;
        for (let r = top + 1; r <= 14; r++) {
          const c = RANGHI[r - 2] + s;
          if (!board.includes(c) && !mie.includes(c)) sopra++;
        }
        v = sopra === 0 ? 0.97 : sopra === 1 ? 0.92 : sopra === 2 ? 0.88 : Math.max(0.74, 0.86 - 0.025 * (sopra - 3));
        if (tex.accoppiato) v -= 0.05;
        break;
      }
      case 'scala':
        v = 0.88;
        if (tex.monotone) v -= 0.16;
        if (tex.accoppiato) v -= 0.04;
        if (tex.maxFinestra >= 4 && !cl.usaEntrambe) v -= 0.05;
        break;
      case 'tris':
        v = cl.set ? 0.91 : 0.81 + (Math.max(v1, v2) >= 13 ? 0.03 : 0);
        break;
      case 'doppia': {
        const vb = board.map(c => R_IDX[c[0]]).sort((a, b) => b - a);
        const top2 = (v1 === vb[0] || v2 === vb[0]) && (v1 === vb[1] || v2 === vb[1]);
        const conTop = v1 === vb[0] || v2 === vb[0];
        v = top2 ? 0.86 : conTop ? 0.82 : 0.78;
        break;
      }
      case 'overpair': {
        const pv = v1;
        v = 0.69 + (pv - 10) * 0.012;
        break;
      }
      case 'top_pair':
        v = cl.kicker === 'alto' ? 0.64 : cl.kicker === 'medio' ? 0.58 : 0.53;
        v += (tex.cartaAlta - 10) * 0.004;
        break;
      case 'seconda_coppia': v = 0.44; break;
      case 'coppia_bassa': v = 0.35; break;
      case 'sottocoppia': v = 0.33; break;
      case 'coppia_del_board': v = 0.14 + (alta === 14 ? 0.04 : alta >= 13 ? 0.02 : 0); break;
      case 'asso_alto': v = 0.17; break;
      default: v = 0.04 + Math.max(0, alta - 9) * 0.012 + (cl.overcard || 0) * 0.02;
    }
  }

  // pericoli del board: colore o scala possibili abbassano coppie, doppie e tris
  const eColore = f === 'colore' || f === 'scala_colore';
  const eScala = f === 'scala' || eColore || f === 'full' || f === 'poker';
  if (!cl.delBoard && !eColore && v >= 0.3 && f !== 'full' && f !== 'poker') {
    if (tex.quattroColore) v -= f === 'tris' || f === 'doppia' || f === 'scala' ? 0.2 : 0.14;
    else if (tex.monotone) v -= f === 'tris' || f === 'doppia' ? 0.08 : f === 'scala' ? 0 : 0.07;
    if (!eScala && strada !== 'flop') {
      if (tex.maxFinestra >= 4) v -= 0.09;
      else if (tex.connesso) v -= 0.04;
    }
    if (strada === 'flop' && tex.umido > 0.4 && v < 0.8) v -= 0.03; // mani vulnerabili
  }
  v = lim(v, 0.01, 1);

  // progetti -> outs -> probabilità di migliorare
  let outs = 0;
  const p = cl.progetti || {};
  const giaForte = v >= 0.84;
  if (strada !== 'river' && !giaForte) {
    if (p.colore === 'diretto') outs += p.coloreNut ? 9 : (tex.monotone ? 6 : 8.5);
    else if (p.colore === 'backdoor') outs += p.coloreNut ? 1.8 : 1.3;
    if (p.scala === 'bilaterale') outs += p.colore === 'diretto' ? 6 : 8;
    else if (p.scala === 'interna') outs += p.colore === 'diretto' ? 3 : 4;
    else if (p.scala === 'backdoor') outs += 1;
    if ((f === 'niente' || f === 'asso_alto') && cl.overcard) outs += 2.5 * cl.overcard;
    if (tex.accoppiato && outs > 0) outs *= 0.85; // full possibili contro di noi
    outs = Math.min(outs, 16);
  }
  const d = strada === 'flop' ? 1 - (1 - outs / 47) * (1 - outs / 46) : strada === 'turn' ? outs / 46 : 0;
  // equity stimata contro un range "medio" dell'avversario (tabelle tarate col Monte Carlo)
  const eqBase = interpola(TABELLA_EQ[strada], v);
  const eq = lim(eqBase + (1 - eqBase) * d * 0.8, 0, 1);

  // blocker al colore: abbiamo l'asso (o il re, se l'asso è sul board) del seme pericoloso
  let blocker = false;
  if (!eColore && (tex.monotone || (tex.duecolori && strada !== 'river'))) {
    const s = tex.semeDominante;
    let nut = 14;
    while (nut >= 2 && board.includes(RANGHI[nut - 2] + s)) nut--;
    blocker = mie.includes(RANGHI[nut - 2] + s);
  }

  return { cl, v, d, eq, outs, blocker, strada, alta, mie };
}

/** Nome della mano in italiano, breve. */
export function nomeManoFatta(h) {
  const cl = h.cl;
  let s;
  if (cl.delBoard) s = 'solo la mano del board';
  else {
    switch (cl.fatta) {
      case 'scala_colore': s = 'scala colore'; break;
      case 'poker': s = 'poker'; break;
      case 'full': s = 'full'; break;
      case 'colore': s = h.v >= 0.95 ? 'colore nut' : h.v >= 0.88 ? 'colore alto' : 'colore basso'; break;
      case 'scala': s = 'scala'; break;
      case 'tris': s = cl.set ? 'set' : 'tris'; break;
      case 'doppia': s = 'doppia coppia'; break;
      case 'overpair': s = 'overpair'; break;
      case 'top_pair': s = 'top pair kicker ' + (cl.kicker || 'medio'); break;
      case 'seconda_coppia': s = 'seconda coppia'; break;
      case 'coppia_bassa': s = 'coppia bassa'; break;
      case 'sottocoppia': s = 'coppia sotto il board'; break;
      case 'coppia_del_board': s = h.alta === 14 ? 'asso alto (la coppia è del board)' : 'nessuna coppia tua'; break;
      case 'asso_alto': s = 'asso alto'; break;
      default: s = 'aria';
    }
  }
  const p = cl.progetti || {};
  const extra = [];
  if (h.strada !== 'river' && h.v < 0.84) {
    if (p.colore === 'diretto') extra.push(p.coloreNut ? 'progetto colore nut' : 'progetto colore');
    if (p.scala === 'bilaterale') extra.push('progetto di scala bilaterale');
    else if (p.scala === 'interna') extra.push('gutshot');
    if (!extra.length && h.strada === 'flop' && (p.colore === 'backdoor' || p.scala === 'backdoor')) extra.push('progetti backdoor');
  }
  if (!extra.length) return s;
  if (s === 'aria' || s === 'asso alto' || s === 'nessuna coppia tua' || s.startsWith('asso alto (')) return extra.join(' e ') + (s.startsWith('asso alto') ? ' (asso alto)' : '');
  return s + ' + ' + extra.join(' e ');
}

// ---------------------------------------------------------------------------
// Statistiche di un range sul board (in cache: costano qualche ms la prima volta)

const CACHE_STAT = new WeakMap();

export function statisticheRange(range, board, tex = texture(board)) {
  if (!range) return null;
  const chiave = board.join('');
  let perRange = CACHE_STAT.get(range);
  if (!perRange) { perRange = new Map(); CACHE_STAT.set(range, perRange); }
  const salvata = perRange.get(chiave);
  if (salvata) return salvata;

  let peso = 0, somma = 0, nut = 0, forti = 0, deboli = 0;
  for (const mano in range) {
    const w = range[mano];
    if (!(w > 0)) continue;
    const combo = comboDi(mano, board);
    if (!combo.length) continue;
    // al massimo 3 combo per mano (prima, centrale, ultima): bastano per i semi
    const scelte = combo.length <= 3 ? combo : [combo[0], combo[combo.length >> 1], combo[combo.length - 1]];
    const wc = (w * combo.length) / scelte.length;
    for (const c of scelte) {
      const h = analizzaMano(c, board, tex);
      peso += wc;
      somma += wc * h.eq;
      if (h.v >= 0.85) nut += wc;
      if (h.v >= 0.6) forti += wc;
      if (h.eq < 0.25) deboli += wc;
    }
  }
  const st = peso > 0
    ? { media: somma / peso, nut: nut / peso, forti: forti / peso, deboli: deboli / peso, combo: peso }
    : { media: 0.3, nut: 0.05, forti: 0.2, deboli: 0.5, combo: 0 };
  perRange.set(chiave, st);
  return st;
}

// ---------------------------------------------------------------------------
// Contesto della decisione (tutto ciò che non dipende dalle carte dell'eroe)

function contesto(sit) {
  const board = sit.board;
  const tex = texture(board);
  const strada = sit.strada || (board.length === 3 ? 'flop' : board.length === 4 ? 'turn' : 'river');
  const sH = statisticheRange(sit.rangeHero, board, tex);
  const sV = statisticheRange(sit.rangeVillain, board, tex);
  let adv, nutAdv;
  if (sH && sV && sH.combo > 0 && sV.combo > 0) {
    // vantaggio di range: equity media e quota di mani "che hanno preso il board" (top pair+)
    adv = lim((sH.media - sV.media) * 6 + (sH.forti - sV.forti) * 2.5, -1, 1);
    nutAdv = lim((sH.nut - sV.nut) * 6, -1, 1);
  } else {
    // senza range: regole di massima
    const aggr = sit.ruolo === 'aggressore';
    adv = aggr ? (tex.alta && !tex.bagnato ? 0.5 : tex.bagnato && !tex.alta ? 0 : 0.25) : -0.25;
    nutAdv = aggr ? (tex.bagnato && !tex.alta ? -0.1 : 0.1) : 0;
  }
  const daPagare = sit.daPagare || 0;
  const puntataVillain = sit.puntataVillain || daPagare;
  const heroBet = daPagare > 0 ? Math.max(0, puntataVillain - daPagare) : 0;
  return {
    tex, strada, adv, nutAdv, sH, sV,
    pot: sit.pot, stack: sit.stack,
    daPagare,
    puntataVillain,
    heroBet,
    rilanci: Number.isFinite(sit.rilanci) ? sit.rilanci : heroBet > 0 ? 1 : 0,
    inPos: !!sit.inPosizione,
    ruolo: sit.ruolo,
    tipoPiatto: sit.tipoPiatto || 'singolo',
    sit,
  };
}

// ---------------------------------------------------------------------------
// Azioni disponibili (le regole sono in misure.js, uguali a quelle del solver)

export function azioniDisponibili(ctx) {
  return azioniPossibili(ctx);
}

// Le misure di puntata presenti fra le azioni: piccola (< 60%), grande (60-100%), overbet (> 100%).
function misureNelNodo(azioni) {
  const p = azioni.map((a) => a.id).filter(ePuntata).sort((a, b) => frazioneDi(a) - frazioneDi(b));
  return {
    piccola: p.find((x) => frazioneDi(x) < 0.6) || null,
    grande: p.find((x) => frazioneDi(x) >= 0.6 && frazioneDi(x) <= 1) || null,
    over: p.find((x) => frazioneDi(x) > 1) || null,
    allin: azioni.some((a) => a.id === 'allin'),
  };
}

/**
 * Divide la massa delle puntate fra le misure del nodo. m = { piccola, grande, over, allin }
 * (masse); le misure che nel nodo non ci sono passano alla più vicina (un overbet diventato
 * all-in va nell'all-in). → freq senza il check.
 */
function distribuisciPuntate(m, nodo, menu) {
  let { piccola, grande, over, allin } = m;
  const overDiventaAllin = menu.some((f) => f > 1) && nodo.allin;
  if (!nodo.over) { if (overDiventaAllin) allin += over; else grande += over; over = 0; }
  if (!nodo.grande) { if (nodo.over) over += grande; else if (nodo.allin) allin += grande; else piccola += grande; grande = 0; }
  if (!nodo.piccola) { if (nodo.grande) grande += piccola; else if (nodo.over) over += piccola; else allin += piccola; piccola = 0; }
  const freq = {};
  if (nodo.piccola) freq[nodo.piccola] = piccola;
  if (nodo.grande) freq[nodo.grande] = grande;
  if (nodo.over) freq[nodo.over] = over;
  if (nodo.allin) freq.allin = allin;
  return freq;
}

// ---------------------------------------------------------------------------
// Aperture del river con i range (nessuno ha ancora puntato): conti esatti fra i range, come
// politicaRispostaRiver. Per ogni misura l'avversario paga con la parte alta del suo range (quota
// vicina alla MDF, 1 / (1 + f)); si punta per valore con le combo che battono quella parte, sulla
// misura che rende di più (le nuts sulle misure grandi, il valore sottile su quella piccola), e a
// ogni misura si aggiungono bluff nella quota teorica f / (1 + 2f), scelti fra le combo senza valore
// di showdown con i blocker migliori (tolgono mani che pagano, lasciano quelle che foldano).
// Range polarizzato: le mani medie fanno check. Tarato sul solver vero del river
// (tools/confronta-river.mjs, 150 spot): EV perso alle aperture da 1,62 a 0,61% del piatto.

const APRE_RIVER = {
  difesa: 0.65, // l'avversario paga con la quota difesa / (1 + f) del suo range, la parte più forte
  sogliaValore: 0.74, // valore a una misura se l'equity contro chi paga supera questa soglia
  larghezza: 0.03,
  maxValore: 1, // misurato: col valore chiaro conviene puntare sempre (il check costa più EV)
  tau: 0.05, // scelta della misura: più è piccolo, più il valore va tutto sulla misura che rende di più
  sogliaAria: 0.2, // bluff solo con equity (contro il range intero) sotto questa soglia
  maxBluff: 1,
  quotaBluff: 1, // moltiplica la quota teorica di bluff f / (1 + 2f)
  rifBlocker: 0.75, // misura di riferimento per il punteggio dei blocker
  svPend: 0.1, // la soglia sale di tanto per ogni piatto di puntata oltre il 75%
};

/** Le puntate del nodo con la loro frazione del piatto (l'all-in compreso). */
function misureApertura(ctx, azioni) {
  const pot = Math.max(ctx.pot, 1e-9);
  return azioni.filter((a) => eAggressiva(a.id) && a.importo > 0).map((a) => ({ id: a.id, f: a.importo / pot }));
}

/**
 * Per una combo (codici a, b, punteggio r): equity s contro il range intero, equity e[k] contro la
 * parte che paga ogni misura (punteggio ≥ rTop[k]) e punteggio dei blocker (quota bloccata della
 * parte che paga la misura di riferimento meno quota bloccata della parte che folda).
 */
function equityApertura(a, b, r, Lv, d) {
  const K = d.rTop.length;
  let W = 0, V = 0, bf = 0, bd = 0;
  const We = new Float64Array(K), Ve = new Float64Array(K);
  for (let j = 0; j < Lv.n; j++) {
    const x = Lv.k1[j], y = Lv.k2[j], w = Lv.w[j], rj = Lv.r[j];
    if (x === a || x === b || y === a || y === b) {
      if (rj >= d.rRif) bf += w; else bd += w;
      continue;
    }
    const v = r > rj ? w : r === rj ? w / 2 : 0;
    W += w; V += v;
    for (let k = 0; k < K; k++) if (rj >= d.rTop[k]) { We[k] += w; Ve[k] += v; }
  }
  const s = W > 0 ? V / W : 0.5;
  const e = new Float64Array(K);
  for (let k = 0; k < K; k++) e[k] = We[k] > 0 ? Ve[k] / We[k] : s;
  const score = (d.Wf > 0 ? bf / d.Wf : 0) - (d.Wd > 0 ? bd / d.Wd : 0);
  return { s, e, score };
}

/** Valore di una combo: probabilità di puntare per valore e come si divide fra le misure. */
function valoreApertura(e, d) {
  const P = d.P, K = e.length;
  let pmax = 0, tot = 0;
  const quota = new Float64Array(K);
  for (let k = 0; k < K; k++) {
    const val = sig((e[k] - P.sogliaValore - P.svPend * (d.mis[k].f - 0.75)) / P.larghezza);
    if (val > pmax) pmax = val;
    // quanto rende la puntata per valore rispetto al check: paga la quota c, vinciamo f con e
    const ev = d.c[k] * d.mis[k].f * (2 * e[k] - 1);
    quota[k] = val * Math.exp(ev / P.tau);
    tot += quota[k];
  }
  for (let k = 0; k < K; k++) quota[k] = tot > 0 ? quota[k] / tot : 1 / K;
  return { pv: P.maxValore * pmax, quota };
}

/**
 * Per tutto il range dell'eroe: equity, valore per misura, candidati al bluff ordinati per blocker
 * e la massa di bluff di ogni misura (quota teorica della massa di valore che ci va).
 */
function datiAperturaRiver(Lh, Lv, mis, P = APRE_RIVER) {
  const K = mis.length;
  const ord = Array.from({ length: Lv.n }, (_, j) => j).sort((x, y) => Lv.r[y] - Lv.r[x]);
  const soglia = (c) => {
    let acc = 0, rT = -Infinity;
    for (const j of ord) { acc += Lv.w[j]; rT = Lv.r[j]; if (acc >= c * Lv.W) break; }
    return rT;
  };
  const c = mis.map((m) => lim(P.difesa / (1 + m.f), 0.05, 1));
  const rTop = Float64Array.from(c.map(soglia));
  const rRif = soglia(lim(P.difesa / (1 + P.rifBlocker), 0.05, 1));
  let Wf = 0, Wd = 0;
  for (let j = 0; j < Lv.n; j++) { if (Lv.r[j] >= rRif) Wf += Lv.w[j]; else Wd += Lv.w[j]; }
  const d = { P, mis, c, rTop, rRif, Wf, Wd };
  const n = Lh.n;
  const s = new Float64Array(n), score = new Float64Array(n), cand = new Float64Array(n), pv = new Float64Array(n);
  const quote = [];
  const Mv = new Float64Array(K);
  for (let i = 0; i < n; i++) {
    const q = equityApertura(Lh.k1[i], Lh.k2[i], Lh.r[i], Lv, d);
    const vv = valoreApertura(q.e, d);
    s[i] = q.s; score[i] = q.score; pv[i] = vv.pv; quote.push(vv.quota);
    cand[i] = (1 - sig((q.s - P.sogliaAria) / 0.03)) * (1 - vv.pv);
    for (let k = 0; k < K; k++) Mv[k] += Lh.w[i] * vv.pv * vv.quota[k];
  }
  // bluff per misura: la quota teorica f / (1 + 2f) della massa di valore di quella misura
  const Mbk = new Float64Array(K);
  let Mb = 0;
  for (let k = 0; k < K; k++) {
    const q = lim(P.quotaBluff * mis[k].f / (1 + 2 * mis[k].f), 0, 0.6);
    Mbk[k] = (Mv[k] * q) / (1 - q);
    Mb += Mbk[k];
  }
  const quotaB = Array.from(Mbk, (x) => (Mb > 0 ? x / Mb : 0));
  // i candidati con i blocker migliori, fino alla massa Mb
  const idx = Array.from({ length: n }, (_, i) => i).filter((i) => cand[i] > 1e-6).sort((x, y) => score[y] - score[x]);
  const scoreOrd = new Float64Array(idx.length), posOrd = new Float64Array(idx.length);
  let C = 0;
  for (let k = 0; k < idx.length; k++) {
    const i = idx[k], m = Lh.w[i] * cand[i];
    scoreOrd[k] = score[i]; posOrd[k] = C + m / 2; C += m;
  }
  const Kb = Mb / P.maxBluff, sigma = 0.25 * Kb + 1e-9;
  const pos = new Float64Array(n).fill(Infinity);
  for (let k = 0; k < idx.length; k++) pos[idx[k]] = posOrd[k];
  const mappa = new Map();
  for (let i = 0; i < n; i++) mappa.set(Lh.k1[i] * 52 + Lh.k2[i], i);
  return { ...d, s, score, cand, pv, quote, quotaB, Kb, sigma, pos, scoreOrd, posOrd, mappa };
}

function politicaPuntataRiver(h, ctx, azioni) {
  const sit = ctx.sit, board = sit.board;
  const mis = misureApertura(ctx, azioni);
  if (!mis.length) return null;
  const Lh = listaRiver(sit.rangeHero, board), Lv = listaRiver(sit.rangeVillain, board);
  if (!Lh.n || !Lv.n) return null;
  const P = APRE_RIVER;
  const chiave = 'a|' + board.join('') + '|' + (ctx.inPos ? 'ip|' : 'oop|') + chiaveSit(ctx, mis.map((m) => m.id).join(','));
  const dr = inCache(sit.rangeHero, sit.rangeVillain, chiave, () => datiAperturaRiver(Lh, Lv, mis, P));
  const a = codice(h.mie[0]), b = codice(h.mie[1]);
  let i = dr.mappa.get(Math.min(a, b) * 52 + Math.max(a, b));
  if (i === undefined) i = dr.mappa.get(Math.max(a, b) * 52 + Math.min(a, b));
  let s, pv, quota, pb;
  if (i !== undefined) {
    s = dr.s[i]; pv = dr.pv[i]; quota = dr.quote[i];
    pb = dr.cand[i] > 1e-6 && dr.Kb > 0 ? dr.cand[i] * P.maxBluff * sig((dr.Kb - dr.pos[i]) / dr.sigma) : 0;
  } else {
    // combo fuori dal range dell'eroe: i conti qui, la posizione fra i bluff dal punteggio
    const q = equityApertura(a, b, punteggio(h.mie, board), Lv, dr);
    const vv = valoreApertura(q.e, dr);
    s = q.s; pv = vv.pv; quota = vv.quota;
    const cand = (1 - sig((s - P.sogliaAria) / 0.03)) * (1 - pv);
    let k = 0;
    while (k < dr.scoreOrd.length && dr.scoreOrd[k] > q.score) k++;
    const pos = k < dr.posOrd.length ? dr.posOrd[k] : (dr.posOrd.length ? dr.posOrd[dr.posOrd.length - 1] : 0);
    pb = cand > 1e-6 && dr.Kb > 0 ? cand * P.maxBluff * sig((dr.Kb - pos) / dr.sigma) : 0;
  }
  pb = Math.min(pb, 1 - pv);
  const freq = { check: 1 - pv - pb };
  for (let k = 0; k < mis.length; k++) freq[mis[k].id] = pv * quota[k] + pb * dr.quotaB[k];
  const tipo = pv >= pb && pv > 0.25 ? 'valore' : pb > 0.25 ? 'aria' : s >= P.sogliaAria ? (s >= 0.6 ? 'valore' : 'media') : 'aria';
  return { freq, info: { tipo, pv, river: { s, pv, pb, bluff: pb > pv, blocco: pb > 0.05 ? bloccoDi(h.mie, board) : null } } };
}

// ---------------------------------------------------------------------------
// Aperture al turn testa a testa (nessuno ha ancora puntato sulla strada: OOP per primo, IP dopo
// il check). Stessa forma della politica generale, ma tarata contro il solver turn+river
// (tools/confronta-turn.mjs, 60 spot fissi). Cosa cambia rispetto al flop:
//  - slowplay fuori posizione: col range sfavorito (A basso) le mani forti fanno spesso check,
//    così i check non sono solo mani deboli e c'è il check-raise; col range forte quasi mai.
//    In posizione le mani forti puntano quasi sempre (il check chiuderebbe la strada).
//  - bluff con l'aria che crescono in fretta col vantaggio di range (A^2.6): quasi nessuno col
//    range sfavorito, tanti col range forte; il blocker al colore li raddoppia.
//  - semi-bluff: in posizione più spesso, fuori posizione meno (i progetti fanno check e
//    vedono il river), e soprattutto piccoli.
//  - taglie: le mani quasi nut si dividono fra puntata piccola, grande e overbet; le mani medie
//    puntano solo piccolo; l'overbet ha anche qualche bluff, così non è solo valore.
const APRE_TURN = {
  posIP: 0.1, posOOP: -0.01, // aggressività: bonus/malus di posizione
  soglia: 0.63, // soglia del valore (v), si abbassa col range forte
  slowK: 0.85, slowE: 0.7, slowMax: 0.8, slowV: 0.7, // slowplay OOP = min(max, K (1-A)^E) per v > slowV
  medie: 0.6, medieOOP: 1.6, // mani medie: puntata piccola quando il range è forte
  semiC: 0.19, semiIP: 1.3, semiOOP: 0.55, // semi-bluff: soglia di d e peso per posizione
  bluffK: 1.25, bluffE: 2.6, bluffBlocker: 2, // bluff con l'aria: K A^E
  polar: 0.18, valoreGrande: 2, // polarizzazione (quota di puntate grandi)
  over: 0.7, overV: 0.85, overBluff: 0.15, // overbet: valore quasi nut e qualche bluff
};

function politicaPuntataTurn(h, ctx, azioni) {
  const { tex, adv, nutAdv, inPos, ruolo } = ctx;
  const T = APRE_TURN;
  const v = h.v, d = h.d;

  let A = 0.4 + 0.6 * adv + 0.3 * nutAdv + (inPos ? T.posIP : T.posOOP);
  if (ruolo === 'aggressore') A += 0.35 * (0.3 - tex.umido) + (tex.alta ? 0.12 : tex.bassa ? -0.1 : 0);
  if (ctx.tipoPiatto === '3bet' && ruolo === 'aggressore') A += 0.05;
  A = lim(A, 0.03, 0.97);

  // valore, con lo slowplay fuori posizione quando il range è sfavorito
  const Tv = T.soglia - 0.2 * (A - 0.5);
  const pv0 = sig((v - Tv) / 0.035);
  let slow = inPos ? 0 : Math.min(T.slowMax, T.slowK * Math.pow(1 - A, T.slowE)) * sig((v - T.slowV) / 0.03);
  // con i mostri sui board secchi un po' di slowplay anche in posizione
  if (v >= 0.88 && tex.secco) slow = 1 - (1 - slow) * (1 - 0.25 * (inPos ? 0.8 : 1.2));
  const pv = pv0 * (1 - slow);

  const pm = lim(lim((A - 0.5) * 1.9, 0, 0.85) * T.medie * (inPos ? 1 : T.medieOOP), 0, 0.9);
  const pd = lim(sig((d - T.semiC) / 0.03) * lim(0.3 + 0.7 * A, 0.2, 0.95) * (inPos ? T.semiIP : T.semiOOP), 0, 0.95);
  const pa = lim(T.bluffK * Math.pow(A, T.bluffE) * (h.blocker ? T.bluffBlocker : 1), 0, 0.9);

  const wBasso = 1 - sig((v - 0.27) / 0.025); // niente valore da showdown
  const pBluff = 1 - (1 - pd) * (1 - wBasso * pa);
  const mV = pv;
  const mB = (1 - pv) * pBluff;
  const mM = (1 - pv) * (1 - pBluff) * (1 - wBasso) * pm;

  // taglie: le mani molto forti grandi o overbet, i semi-bluff piccoli, le mani medie solo piccole
  const P = lim(0.1 + 0.55 * tex.umido + T.polar + 0.35 * Math.max(0, nutAdv)
    - 0.25 * Math.max(0, adv) * (1 - tex.umido) - (tex.accoppiato ? 0.08 : 0), 0.03, 0.92);
  const gV = Math.min(0.95, P * (0.4 + T.valoreGrande * sig((v - 0.8) / 0.04)));
  const gB = pd + wBasso * pa > 0 ? (pd * Math.min(0.95, P * 0.8 * tex.umido) + wBasso * pa * P * (0.25 + 0.6 * tex.umido)) / (pd + wBasso * pa) : P;
  const pBet = mV + mB + mM;
  let grande = mV * gV + mB * gB;
  const piccola = pBet - grande;

  let over = 0;
  const nodo = misureNelNodo(azioni);
  const menu = misurePuntata('turn', tex, ctx.tipoPiatto);
  if (menu.some((f) => f > 1)) {
    const Po = lim(T.over + 0.55 * Math.max(0, nutAdv) - 0.3 * Math.max(0, -nutAdv)
      + 0.1 * Math.max(0, adv) - (tex.accoppiato ? 0.06 : 0) + (inPos ? 0.04 : 0), 0, 0.8);
    const qV = Po * sig((v - T.overV) / 0.03);
    const qB = Math.min(0.9, Po * T.overBluff * (h.blocker ? 1.2 : 1));
    over = mV * gV * qV + mB * gB * qB;
    grande -= over;
  }

  // niente all-in di scelta: se l'overbet non c'è perché lo stack è corto, diventa all-in
  const freq = { check: 1 - pBet, ...distribuisciPuntate({ piccola, grande, over, allin: 0 }, nodo, menu) };
  const tipo = pv0 >= 0.5 && v >= Tv - 0.08 ? 'valore'
    : (pd > 0.3 && d >= 0.12) ? 'progetto'
    : wBasso > 0.5 ? 'aria' : 'media';
  return { freq, info: { A, P, Tv, tipo, pv, slow } };
}

// ---------------------------------------------------------------------------
// Politica senza puntata da pagare: check / puntata piccola (33-50%) / grande (75%) / overbet / allin

function politicaPuntata(h, ctx, azioni) {
  const { tex, strada, adv, nutAdv, inPos, ruolo } = ctx;
  // al river, coi range, i conti sono esatti (politicaPuntataRiver)
  if (strada === 'river' && h.mie && ctx.sit && ctx.sit.rangeHero && ctx.sit.rangeVillain && ctx.sit.board.length === 5) {
    const r = politicaPuntataRiver(h, ctx, azioni);
    if (r) return r;
  }
  // al turn testa a testa: aperture tarate col solver (politicaPuntataTurn)
  if (strada === 'turn') return politicaPuntataTurn(h, ctx, azioni);
  const v = h.v, d = h.d;

  // aggressività del contesto: vantaggio di range e di nut, posizione
  let A = 0.4 + 0.6 * adv + 0.3 * nutAdv + (inPos ? 0.1 : -0.06);
  // l'aggressore preflop punta di più sui board secchi (equity statica: puntare piccolo con
  // tutto il range funziona) e meno su quelli bagnati
  // e sui board alti (il range di chi chiama ha poche carte alte forti: quelle le avrebbe rilanciate)
  if (ruolo === 'aggressore') A += 0.35 * (0.3 - tex.umido) + (tex.alta ? 0.12 : tex.bassa ? -0.1 : 0);
  // al flop il difensore fuori posizione di solito fa check e lascia puntare l'aggressore
  // (anche con le mani forti: check-raise più tardi)
  const donk = strada === 'flop' && ruolo === 'difensore' && !inPos;
  if (donk) A -= 0.3 + 0.15 * tex.umido;
  if (ctx.tipoPiatto === '3bet' && ruolo === 'aggressore') A += 0.05;
  A = lim(A, 0.03, 0.97);

  // valore
  const sogliaBase = strada === 'flop' ? 0.6 : strada === 'turn' ? 0.65 : 0.7;
  const Tv = sogliaBase - 0.2 * (A - 0.5);
  let pv = sig((v - Tv) / 0.035);
  if (donk) pv *= 0.3;
  // slowplay: con i mostri sui board secchi a volte si fa check
  if (strada !== 'river' && v >= 0.88) pv *= 1 - (tex.secco ? 0.25 : 0.08) * (inPos ? 0.8 : 1.2);

  // mani medie: puntata piccola di protezione / valore sottile quando il range è forte
  let pm = lim((A - 0.5) * 1.9, 0, 0.85);
  if (strada === 'turn') pm *= 0.6;
  if (strada === 'river') pm *= 0.2;

  // progetti: semi-bluff
  const pd = strada === 'river' ? 0 : sig((d - 0.17) / 0.03) * lim(0.3 + 0.7 * A, 0.2, 0.95) * (donk ? 0.5 : 1);

  // aria: bluff
  let pa;
  if (strada === 'flop') pa = 0.8 * Math.pow(A, 1.5) + (h.cl.overcard ? 0.08 * h.cl.overcard * A : 0);
  else if (strada === 'turn') pa = 0.5 * Math.pow(A, 1.5);
  else pa = 0.36 * Math.pow(A, 1.3);
  if (h.blocker) pa *= 1.4;
  pa = lim(pa, 0, 0.9);

  const wBasso = 1 - sig((v - 0.27) / 0.025); // niente valore da showdown
  const pBluff = 1 - (1 - pd) * (1 - wBasso * pa);
  const pMedia = (1 - wBasso) * pm;
  const mV = pv;
  const mB = (1 - pv) * pBluff;
  const mM = (1 - pv) * (1 - pBluff) * pMedia;

  // quanto si punta grande: polarizzazione
  let P = 0.1 + 0.55 * tex.umido + (strada === 'turn' ? 0.18 : strada === 'river' ? 0.3 : 0)
    + 0.35 * Math.max(0, nutAdv) - 0.25 * Math.max(0, adv) * (1 - tex.umido)
    - (tex.accoppiato ? 0.08 : 0) - (tex.monotone && strada === 'flop' ? 0.15 : 0);
  P = lim(P, 0.03, 0.92);
  // le mani molto forti e i progetti forti vanno sulla puntata grande, l'aria pura più spesso
  // su quella piccola: così la puntata grande resta carica di valore (circa 2 a 1 sui bluff)
  const gV = Math.min(0.95, P * (0.4 + 0.9 * sig((v - 0.8) / 0.04)));
  const gB = pd + wBasso * pa > 0 ? (pd * Math.min(0.95, P * (0.55 + 0.8 * tex.umido)) + wBasso * pa * P * (0.25 + 0.6 * tex.umido)) / (pd + wBasso * pa) : P;
  const gM = P * 0.12;

  const pBet = mV + mB + mM;
  let grande = mV * gV + mB * gB + mM * gM;
  const piccola = pBet - grande;

  // overbet (turn e river): le mani quasi nut e i bluff migliori, più spesso quando il range ha
  // più mani nut dell'avversario. Le mani medie non fanno mai overbet. I bluff seguono il valore
  // (circa la stessa quota), così l'overbet resta bilanciato come la puntata grande.
  let over = 0;
  const nodo = misureNelNodo(azioni);
  const menu = misurePuntata(strada, tex, ctx.tipoPiatto);
  if (strada !== 'flop' && menu.some((f) => f > 1)) {
    const Po = lim((strada === 'river' ? 0.45 : 0.3) + 0.55 * Math.max(0, nutAdv) - 0.3 * Math.max(0, -nutAdv)
      + 0.1 * Math.max(0, adv) - (tex.accoppiato ? 0.06 : 0) + (inPos ? 0.04 : 0), 0, 0.8);
    const qV = Po * sig((v - 0.85) / 0.03);
    const qB = Math.min(0.9, Po * (strada === 'river' ? 0.85 : 0.45) * (h.blocker ? 1.2 : 1));
    over = mV * gV * qV + mB * gB * qB;
    grande -= over;
  }

  // all-in (solo con stack corti rispetto al piatto): prende dalle puntate grandi
  let allin = 0;
  if (nodo.allin) {
    const spr = ctx.stack / Math.max(ctx.pot, 1e-9);
    const quota = lim((mV * sig((v - 0.8) / 0.04) * 0.6 + mB * 0.45) / Math.max(1e-9, mV + mB + mM), 0, 1) * lim(1.6 - 0.5 * spr, 0.5, 1);
    const tot = grande + over;
    if (tot > 0) {
      allin = tot * quota;
      grande -= allin * (grande / tot);
      over -= allin * (over / tot);
    }
  }

  const freq = { check: 1 - pBet, ...distribuisciPuntate({ piccola, grande, over, allin }, nodo, menu) };

  // categoria della mano, per la spiegazione
  const tipo = mV >= Math.max(mB, mM) && v >= Tv - 0.08 ? 'valore'
    : (pd > 0.3 && d >= 0.12) ? 'progetto'
    : wBasso > 0.5 ? 'aria' : 'media';
  return { freq, info: { A, P, Tv, tipo, pv } };
}

// ---------------------------------------------------------------------------
// Politica di fronte a una puntata: fold / call / raise

// Quanto perde l'equity contro il range che PUNTA rispetto al range intero, per strada,
// per puntata piccola (p, ~33%) e grande (g, ~75%), in funzione dell'equity stimata.
// Tarato col Monte Carlo contro i range ristretti da questa stessa strategia: le puntate grandi
// sono polarizzate (contengono progetti e bluff), quindi le mani medie soffrono meno al flop,
// mentre al river i range che puntano sono carichi di valore e le coppie soffrono di più.
const SPINTA = {
  flop: {
    p: [[0, 0.12], [0.45, 0.12], [0.75, 0.075], [0.95, 0]],
    g: [[0, 0.09], [0.45, 0.07], [0.75, 0.045], [0.95, 0]],
  },
  // al turn (tarato col solver turn+river, tools/confronta-turn.mjs): chi punta ha poche mani
  // peggiori di un asso alto o di una coppia piccola, che contro di lui hanno molta meno equity
  turn: {
    p: [[0, 0.18], [0.45, 0.15], [0.6, 0.09], [0.7, 0.1], [0.85, 0.04], [0.95, 0]],
    g: [[0, 0.15], [0.45, 0.11], [0.6, 0.055], [0.7, 0.065], [0.85, 0.05], [0.95, 0]],
  },
  river: {
    p: [[0, 0.1], [0.45, 0.13], [0.7, 0.25], [0.83, 0.13], [0.95, 0.04]],
    g: [[0, 0.06], [0.45, 0.07], [0.7, 0.2], [0.83, 0.19], [0.95, 0.05]],
  },
};

// In più, di fronte a un RILANCIO: chi rilancia ha un range molto più forte di chi punta
// (quasi solo valore e progetti forti), quindi le mani medie perdono molta equity.
const SPINTA_RILANCIO = {
  flop: [[0, 0.05], [0.45, 0.12], [0.7, 0.2], [0.85, 0.12], [0.95, 0.03]],
  turn: [[0, 0.02], [0.45, 0.04], [0.7, 0.08], [0.85, 0.05], [0.95, 0.015]], // al turn chi rilancia ha anche tanti progetti
  river: [[0, 0.05], [0.45, 0.1], [0.7, 0.25], [0.85, 0.2], [0.95, 0.06]],
};

// implied odds dei progetti al turn (vedi politicaRisposta)
const IMPLIED_TURNO = 1;
// rilanci al turn contro una puntata: soglia di v per il valore (puntata piccola / grande),
// larghezza e frequenza massima; soglia dei progetti (outsTurno/46) e frequenza dei semi-bluff
const RIL_TURNO = { trP: 0.64, trG: 0.8, trO: 0.94, tr3bet: 0.08, larV: 0.04, maxV: 0.9, td: 0.15, semiP: 0.75, semiG: 0.3 };
// spinta in più (sulla parte fatta dell'equity) nei piatti 3bet al turn
const EXTRA_3BET_TURNO = 0.06;

/**
 * Solo al turn, di fronte a una puntata: gli outs che contano davvero. Quelli delle overcard
 * (una coppia in più) battono di rado chi punta, che ha già coppie migliori, doppie e scale;
 * quelli della scala interna sono spesso sporchi (scale più alte, colori, full).
 */
function outsTurno(h) {
  const outs = h.outs || 0;
  if (!h.cl || !(outs > 0)) return outs;
  const f = h.cl.fatta, p = h.cl.progetti || {};
  const ov = (f === 'niente' || f === 'asso_alto') && h.cl.overcard ? 2.5 * h.cl.overcard : 0;
  const gut = p.scala === 'interna' ? (p.colore === 'diretto' ? 3 : 4) : 0;
  return Math.max(0, outs - 0.7 * ov - 0.3 * gut);
}

/**
 * equityStimata al turn: la spinta del range che punta (SPINTA.turn) colpisce solo la parte
 * "fatta" dell'equity (lo showdown), non i progetti: le carte che chiudono il colore o la scala
 * vincono anche contro le mani forti di chi punta. Gli outs sono quelli puliti di outsTurno.
 */
function equityStimataTurno(h, ctx) {
  const r = ctx.daPagare / Math.max(ctx.pot, 1e-9);
  const d = h.d || 0, dT = outsTurno(h) / 46;
  const eqFatta = d > 0 ? lim((h.eq - 0.8 * d) / (1 - 0.8 * d), 0, 1) : h.eq;
  const t = lim((r - 0.33) / 0.42, 0, 1);
  let spinta = (1 - t) * interpola(SPINTA.turn.p, eqFatta) + t * interpola(SPINTA.turn.g, eqFatta);
  if (r > 0.8) spinta += 0.04 * Math.min(r - 0.8, 1.5);
  const ril = ctx.rilanci || 0;
  if (ril >= 1) spinta += interpola(SPINTA_RILANCIO.turn, eqFatta) * (ril >= 2 ? 1.3 : 1);
  // nei piatti 3bet i range sono stretti e forti: le coppie medie e gli assi alti valgono meno
  if (ctx.tipoPiatto === '3bet' || ctx.tipoPiatto === '4bet') spinta += EXTRA_3BET_TURNO * lim((0.9 - eqFatta) / 0.15, 0, 1);
  const fatta = lim(eqFatta - spinta, 0.01, 0.99);
  return lim(fatta + (1 - fatta) * dT * 0.8 * (ril >= 1 ? 0.85 : 1), 0.01, 0.99);
}

/** Stima veloce dell'equity contro il range che punta (senza Monte Carlo). */
export function equityStimata(h, ctx) {
  if (ctx.strada === 'turn' && h.cl) return equityStimataTurno(h, ctx);
  const r = ctx.daPagare / Math.max(ctx.pot, 1e-9);
  const base = h.eq;
  const tab = SPINTA[ctx.strada] || SPINTA.flop;
  const t = lim((r - 0.33) / 0.42, 0, 1);
  let spinta = (1 - t) * interpola(tab.p, base) + t * interpola(tab.g, base);
  if (r > 0.8) spinta += 0.04 * Math.min(r - 0.8, 1.5); // overbet / all-in: range più forte
  const ril = ctx.rilanci || 0;
  if (ril >= 1) spinta += interpola(SPINTA_RILANCIO[ctx.strada] || SPINTA_RILANCIO.flop, base) * (ril >= 2 ? 1.3 : 1);
  return lim(base - spinta, 0.01, 0.99);
}

/**
 * Quanta parte dei rilanci va all-in quando ci sono sia il rilancio a 3x sia l'all-in: di più se
 * dopo il 3x resterebbe poco dietro (il rilancio impegna comunque lo stack) e contro un rilancio.
 */
function quotaAllinRilancio(ctx) {
  const a = 3 * (ctx.puntataVillain || ctx.daPagare);
  const tetto = ctx.stack + ctx.heroBet;
  const potDopo = Math.max(1e-9, ctx.pot - 2 * ctx.heroBet + 2 * a);
  const sprDopo = Math.max(0, tetto - a) / potDopo;
  return lim(0.15 + 0.7 * (1 - sprDopo) + (ctx.rilanci >= 1 ? 0.25 : 0), 0.1, 0.95);
}

/** Divide la frequenza dei rilanci fra 'raise' (3x) e 'allin'. */
export function dividiRilancio(pR, ctx, azioni) {
  const raise = azioni.some((a) => a.id === 'raise'), allin = azioni.some((a) => a.id === 'allin');
  const out = {};
  if (raise && allin) {
    const q = quotaAllinRilancio(ctx);
    out.allin = pR * q;
    out.raise = pR - out.allin;
  } else if (allin) out.allin = pR;
  else if (raise) out.raise = pR;
  return out;
}

function politicaRisposta(h, ctx, azioni, eqVs) {
  if (ctx.strada === 'river' && h.mie && ctx.sit && ctx.sit.rangeHero && ctx.sit.rangeVillain && ctx.sit.board.length === 5) {
    const r = politicaRispostaRiver(h, ctx, azioni);
    if (r) return r;
  }
  if (!(eqVs >= 0)) eqVs = equityStimata(h, ctx);
  const { strada, tex, inPos, pot, stack, rilanci } = ctx;
  const v = h.v, d = h.d;
  const daPagare = Math.min(ctx.daPagare, stack);
  const puntata = ctx.puntataVillain || ctx.daPagare;
  const r = ctx.daPagare / Math.max(pot, 1e-9);
  const serve = daPagare / (pot + puntata + daPagare - ctx.heroBet); // pot odds

  // realizzazione dell'equity: le mani forti la realizzano tutta, quelle deboli (soprattutto
  // fuori posizione) molto meno; i progetti hanno implied odds
  let R = 1;
  if (strada !== 'river') {
    R = (inPos ? 0.92 : 0.82) + 0.5 * (eqVs - 0.5);
    if (d >= 0.15) R += 0.08;
    if (strada === 'turn' && d >= 0.15 && outsTurno(h) / 46 < 0.15) R -= 0.08; // al turn: outs sporchi, niente implied odds
    R = lim(R, 0.6, 1.05);
    // con poco stack dietro dopo il call (SPR basso, o all-in) non ci sono più puntate che possano
    // far foldare l'eroe: l'equity si realizza quasi tutta (tutta, se il call è all-in)
    const potDopo = pot + puntata + daPagare - ctx.heroBet;
    const sprDopo = Math.max(0, stack - daPagare) / Math.max(1e-9, potDopo);
    R = 1 - (1 - R) * lim(sprDopo / 1.5, 0, 1);
    // al turn i progetti veri hanno implied odds: quando entrano l'avversario paga ancora al river,
    // tanto più quanto stack resta dietro (in equity: circa gli outs per la parte di piatto in più)
    if (strada === 'turn') R += IMPLIED_TURNO * Math.max(0, outsTurno(h) / 46 - 0.05) * lim(sprDopo, 0, 1) / Math.max(eqVs, 0.05);
  }
  const margine = eqVs * R - serve;
  let pCont = sig(margine / 0.035);
  // al river (senza i range: stima a regole) le mani al top non foldano mai
  if (strada === 'river') {
    pCont = Math.max(pCont, sig((v - 0.9) / 0.01));
    if (rilanci >= 2) pCont = Math.max(pCont, sig((v - 0.8) / 0.012)); // come in politicaRispostaRiver
  }

  const puoRilanciare = azioni.some(a => a.id === 'raise' || a.id === 'allin');
  let pR = 0;
  if (puoRilanciare) {
    let pRv, pRd = 0;
    if (rilanci >= 1) {
      // contro un rilancio si rilancia ancora (3bet postflop) quasi solo con le mani al top;
      // qualche progetto molto forte al flop, mai bluff puri
      const Tr = strada === 'flop' ? 0.92 : strada === 'turn' ? 0.94 : 0.96;
      pRv = sig((v - Tr) / 0.025) * 0.8;
      if (strada === 'flop') pRd = sig((d - 0.33) / 0.04) * 0.07;
    } else {
      const Tr = strada === 'flop' ? 0.84 : strada === 'turn' ? 0.87 : 0.9;
      pRv = sig((v - Tr) / 0.03) * (strada === 'flop' && tex.secco ? 0.6 : 0.85);
      if (strada === 'river') pRv = sig((v - Tr) / 0.025) * 0.9;
      if (strada !== 'river') pRd = sig((d - 0.22) / 0.04) * (r <= 0.5 ? 0.28 : 0.12) * (strada === 'turn' ? 0.6 : 1);
      if (strada === 'river' && h.blocker && v < 0.2 && r <= 0.5) pRd = 0.04;
      if (strada === 'turn') {
        // al turn (tarato col solver turn+river) si rilancia molto di più: per valore contro le
        // puntate piccole già da top pair buona e overpair, contro quelle grandi da doppia e set, e
        // come semi-bluff con i progetti veri (colore, bilaterale), più spesso contro le piccole;
        // contro un overbet (range polarizzato: nuts o bluff) solo le mani quasi nut: il rilancio
        // fa foldare i bluff e lo pagano solo le mani migliori. Nei piatti 3bet (range forti)
        // la top pair non rilancia più per valore
        const P = RIL_TURNO, piccola = r <= 0.5;
        const tr3 = ctx.tipoPiatto === '3bet' || ctx.tipoPiatto === '4bet' ? P.tr3bet : 0;
        pRv = sig((v - (piccola ? P.trP + tr3 : r > 1 ? P.trO : P.trG)) / P.larV) * P.maxV;
        pRd = sig((outsTurno(h) / 46 - P.td) / 0.04) * (piccola ? P.semiP : P.semiG);
      }
    }
    // con stack molto corto rispetto al piatto il rilancio è un all-in: solo valore e progetti forti
    if (stack <= pot * 0.8) pRd *= 0.5;
    pR = 1 - (1 - pRv) * (1 - pRd);
  }
  const freq = { fold: (1 - pR) * (1 - pCont), call: (1 - pR) * pCont, ...dividiRilancio(pR, ctx, azioni) };
  const tipo = pR > 0.35 ? (v >= 0.8 ? 'rilancioValore' : 'rilancioBluff') : pCont >= 0.5 ? 'call' : 'fold';
  return { freq, info: { serve, eqVs, r, tipo, pCont } };
}

// ---------------------------------------------------------------------------
// River testa a testa: rilanci bilanciati e difesa contro i rilanci, con i conti esatti fra i range
//
// Sul river l'equity di una combo contro un range è esatta (si confrontano i punteggi delle mani,
// senza Monte Carlo), quindi qui si ragiona sul range intero di chi decide:
//  - contro una puntata B (piatto P prima della puntata) si rilancia a T per valore con le mani che
//    battono gran parte del range che ha puntato (la soglia sale con la misura: contro un rilancio
//    grande chi ha puntato continua meno), e si aggiungono bluff fino alla quota teorica
//    q = (T − B) / (P + 2T), quella che rende indifferente chi chiama il rilancio (rischia T − B per
//    vincere P + B + T); contro overbet e all-in un po' meno. I bluff sono le mani senza showdown
//    che tolgono più combo forti al range avversario (blocker al colore, alla scala, alle coppie
//    alte), mai le mani medie. Un range avversario "capped" (poche mani forti) lascia più mani da
//    rilanciare per valore, quindi anche più bluff. Vale anche per il check-raise fuori posizione.
//  - contro un rilancio si difende circa la MDF (la quota del range che rende il bluff in pari),
//    con le mani più forti contro il range che rilancia; contro una 3bet o un all-in un po' meno.
//    L'aria non chiama (serve equity vicina alle pot odds), le mani al top non foldano mai.
// Il range di chi ha puntato o rilanciato è quello della `sit` se l'azione c'è già dentro (spot
// generati e mano completa: lo dice azioniStrada), altrimenti lo si restringe qui con restringiRange.

const CACHE_LISTE = new WeakMap();

/** Le combo di un range sul board di 5 carte: codici, pesi e punteggi delle mani (in cache). */
function listaRiver(range, board) {
  let perRange = CACHE_LISTE.get(range);
  if (!perRange) { perRange = new Map(); CACHE_LISTE.set(range, perRange); }
  const chiave = board.join('');
  let L = perRange.get(chiave);
  if (L) return L;
  const sette = board.map(codice).concat([0, 0]);
  const k1 = [], k2 = [], w = [], r = [];
  const mappa = PESI_COMBO.get(range);
  let W = 0;
  const aggiungi = (c, p) => {
    if (!(p > 0) || board.includes(c[0]) || board.includes(c[1])) return;
    const a = codice(c[0]), b = codice(c[1]);
    sette[5] = a; sette[6] = b;
    k1.push(a); k2.push(b); w.push(p); r.push(valutaCodici(sette, 7));
    W += p;
  };
  // coi pesi per combo si leggono quelli (anche le combo di mani che nel range per mano sono
  // sparite perché il loro peso medio è sotto la soglia)
  if (mappa) for (const [k, p] of mappa) aggiungi([k.slice(0, 2), k.slice(2)], p);
  else {
    for (const mano in range) {
      if (!(range[mano] > 0)) continue;
      for (const c of comboDi(mano, board)) aggiungi(c, range[mano]);
    }
  }
  L = { n: w.length, k1: Int8Array.from(k1), k2: Int8Array.from(k2), w: Float64Array.from(w), r: Int32Array.from(r), W };
  perRange.set(chiave, L);
  return L;
}

const punteggio = (mie, board) => valutaCodici(board.map(codice).concat(mie.map(codice)), 7);

/** Equity esatta di una combo (codici a, b, punteggio r) contro le combo di L non bloccate. */
function eqControLista(a, b, r, L) {
  let W = 0, V = 0;
  for (let j = 0; j < L.n; j++) {
    const x = L.k1[j], y = L.k2[j];
    if (x === a || x === b || y === a || y === b) continue;
    const w = L.w[j];
    W += w;
    if (r > L.r[j]) V += w; else if (r === L.r[j]) V += w / 2;
  }
  return W > 0 ? V / W : 0.5;
}

const CACHE_RIVER = new WeakMap();
function inCache(a, b, chiave, fn) {
  let m1 = CACHE_RIVER.get(a);
  if (!m1) { m1 = new WeakMap(); CACHE_RIVER.set(a, m1); }
  let m2 = m1.get(b);
  if (!m2) { m2 = new Map(); m1.set(b, m2); }
  if (m2.has(chiave)) return m2.get(chiave);
  const v = fn();
  m2.set(chiave, v);
  return v;
}

/** L'ultima azione sulla strada dell'eroe (mia) o dell'avversario, da sit.azioniStrada. */
function ultimaAzione(sit, mia) {
  const st = sit.azioniStrada;
  if (!Array.isArray(st) || !st.length || !sit.heroPos) return null;
  for (let i = st.length - 1; i >= 0; i--) {
    const a = st[i];
    if (mia ? a.pos === sit.heroPos : sit.villainPos ? a.pos === sit.villainPos : a.pos && a.pos !== sit.heroPos) return a;
  }
  return null;
}

const chiaveSit = (s, id) => [s.pot, s.stack, s.daPagare, s.puntataVillain, s.rilanci, s.ruolo, s.inPosizione, s.tipoPiatto, id].join('|');

/** Il range dell'avversario con dentro la puntata (o il rilancio) che l'eroe ha di fronte. */
function rangeDiChiPunta(sit, ctx) {
  const ua = ultimaAzione(sit, false);
  if (ua && eAggressiva(ua.id)) return sit.rangeVillain; // già ristretto da chi ha generato lo spot
  const { sit: sv, id } = sitAvversario(sit, ctx);
  return inCache(sit.rangeVillain, sit.rangeHero, 'v|' + sit.board.join('') + '|' + chiaveSit(sv, id), () => {
    const r = restringiRange(sit.rangeVillain, sit.board, sv, id);
    return listaRiver(r, sit.board).n ? r : sit.rangeVillain;
  });
}

/** Il range dell'eroe con dentro la sua puntata (di fronte a un rilancio). */
function rangeMioDopoLaPuntata(sit, ctx) {
  const ua = ultimaAzione(sit, true);
  if ((ua && eAggressiva(ua.id)) || ctx.rilanci !== 1 || !(ctx.heroBet > 0)) return sit.rangeHero;
  // senza la storia della strada: l'eroe ha puntato heroBet in un piatto senza puntate
  const sh = {
    mie: null, board: sit.board, strada: ctx.strada, ruolo: sit.ruolo, inPosizione: sit.inPosizione,
    rangeHero: sit.rangeHero, rangeVillain: sit.rangeVillain, tipoPiatto: sit.tipoPiatto,
    pot: ctx.pot - 2 * ctx.heroBet, stack: sit.stack + ctx.heroBet, daPagare: 0, puntataVillain: 0, rilanci: 0,
  };
  const id = aggressivaPiuVicina(azioniPossibili({ ...sh, tex: ctx.tex }), ctx.heroBet) || 'bet75';
  return inCache(sit.rangeHero, sit.rangeVillain, 'h|' + sit.board.join('') + '|' + chiaveSit(sh, id), () => {
    const r = restringiRange(sit.rangeHero, sit.board, sh, id);
    return listaRiver(r, sit.board).n ? r : sit.rangeHero;
  });
}

/** Che cosa blocca una mano (per la spiegazione dei bluff): 'colore', 'scala', 'coppie' o null. */
function bloccoDi(mie, board) {
  const semi = {};
  for (const c of board) semi[c[1]] = (semi[c[1]] || 0) + 1;
  const s = Object.keys(semi).find((k) => semi[k] >= 3);
  if (s && mie.some((c) => c[1] === s)) return 'colore';
  const rb = new Set(board.map((c) => R_IDX[c[0]]));
  if (rb.has(14)) rb.add(1);
  for (const c of mie) {
    const x = R_IDX[c[0]];
    if (rb.has(x)) continue;
    for (const xx of x === 14 ? [14, 1] : [x]) {
      for (let lo = Math.max(1, xx - 4); lo <= Math.min(10, xx); lo++) {
        let k = 0;
        for (let y = lo; y < lo + 5; y++) if (rb.has(y)) k++;
        if (k >= 3) return 'scala';
      }
    }
  }
  const top = Math.max(...board.map((c) => R_IDX[c[0]]));
  if (mie.some((c) => R_IDX[c[0]] === top)) return 'coppie';
  return null;
}

// Parametri del river (tarati sul solver vero del river: vedi tools/confronta-river.mjs)
const RIVER = {
  sogliaValore: 0.55, // rilancio per valore se s ≥ 1 − sogliaValore · (difesa attesa di chi ha puntato)
  maxValore: 0.97, // le mani più forti rilanciano quasi sempre
  sogliaAria: 0.2, // bluff solo con s sotto questa soglia (o sotto le pot odds, se più alte)
  maxBluff: 0.9,
  forzaBlocker: 1.2, // quanto i bluff si concentrano sulle combo coi blocker migliori
  quotaMin: 0.12, quotaMax: 0.4,
  calaOverbet: 0.8, // meno bluff contro le puntate grandi (per ogni piatto oltre l'80%)
  // difesa = MDF · fattore (tarato con tools/confronta-river.mjs). Contro un rilancio la MDF piena:
  // sui range del solver servirebbe di più (~1.3), ma coi range del modello (quelli dell'app) si
  // difenderebbe già ben oltre la MDF, chiamando in perdita.
  difesaPuntata: 0.88, difesaRilancio: 1, difesa3bet: 1.15, difesaAllin: 1,
  bluff3bet: 0.3, // le 3bet hanno meno bluff della quota teorica (il solver ne fa pochi)
  pavimento: 0.925, // sopra questa forza (v) non si folda mai contro un rilancio o una 3bet
  margineEquity: 0.04, // si continua comunque se l'equity supera le pot odds di tanto
  gateEquity: 0.2, // e mai se è sotto le pot odds di più di tanto
  soglia3bet: 0.9, max3bet: 0.85,
};

/**
 * Misure del nodo (vale contro una puntata, un rilancio o una 3bet): la difesa da tenere (MDF per
 * fattore), il rilancio possibile, la quota teorica di bluff nei rilanci, la soglia del valore.
 * Con M = tutto quello che c'è in mezzo, Tv = totale dell'avversario sulla strada, hb = il nostro:
 * rilanciando a T chi chiama aggiunge T − Tv per vincere M + 2T − hb − Tv in tutto, quindi la quota
 * di bluff che lo rende indifferente è q = (T − Tv) / (M + 2T − hb − Tv) (contro una puntata B nel
 * piatto P: (T − B) / (P + 2T)).
 */
function geometriaRiver(ctx, azioni) {
  const sit = ctx.sit, rilanci = ctx.rilanci || 0;
  const M = ctx.pot + ctx.daPagare, hb = ctx.heroBet, Tv = ctx.puntataVillain || ctx.daPagare;
  const daPagare = Math.min(ctx.daPagare, ctx.stack);
  const serve = daPagare / (ctx.pot + Tv + daPagare - hb);
  // MDF: l'avversario ha aggiunto X = Tv − (quello che aveva già messo) a un piatto di M − X
  let prima = 0;
  const storia = Array.isArray(sit.azioniStrada) ? sit.azioniStrada : null;
  if (storia && sit.heroPos) {
    const sue = storia.filter((x) => (sit.villainPos ? x.pos === sit.villainPos : x.pos && x.pos !== sit.heroPos));
    if (sue.length >= 2) prima = sue[sue.length - 2].importo || 0;
  } else if (rilanci >= 2) prima = hb / 3;
  const mdf = lim(1 - (Tv - prima) / Math.max(M, 1e-9), 0.05, 0.95);
  const allinVillain = ctx.daPagare >= ctx.stack - 1e-9;
  const difesa = mdf * (rilanci >= 2 ? RIVER.difesa3bet : rilanci === 1 ? RIVER.difesaRilancio : RIVER.difesaPuntata)
    * (allinVillain ? RIVER.difesaAllin : 1);
  const az = azioni.find((a) => a.id === 'raise') || azioni.find((a) => a.id === 'allin');
  // contro una 3bet si difende la parte alta del range anche se il range che rilancia sembra solo
  // valore (il solver ci mette qualche bluff): niente soglia sull'equity, l'aria resta in fondo
  const g = { serve, mdf, difesa, puoRilanciare: !!az && rilanci <= 1, gate: rilanci >= 2 ? 1 : RIVER.gateEquity };
  if (g.puoRilanciare) {
    const T = az.importo;
    g.difesaAttesa = lim(1 - (T - hb) / (M + T - hb), 0.05, 0.95); // MDF dell'avversario contro il rilancio
    const r = ctx.daPagare / Math.max(ctx.pot, 1e-9);
    let q = ((T - Tv) / (M + 2 * T - hb - Tv)) * (1 - RIVER.calaOverbet * lim(r - 0.8, 0, 1));
    if (az.id === 'allin' && T > 3.5 * Tv) q *= 0.9;
    if (rilanci >= 1) q *= RIVER.bluff3bet;
    g.q = lim(q, rilanci >= 1 ? 0.05 : RIVER.quotaMin, RIVER.quotaMax);
    g.soglia = rilanci >= 1 ? RIVER.soglia3bet : 1 - RIVER.sogliaValore * g.difesaAttesa;
    g.maxValore = rilanci >= 1 ? RIVER.max3bet : RIVER.maxValore;
    g.larghezza = rilanci >= 1 ? 0.02 : 0.03;
  }
  return g;
}

/** Probabilità di continuare (call o rilancio) con equity s, quota del range sopra e difesa d. */
function continuaRiver(s, sopra, g) {
  const margine = s - g.serve;
  const pEq = sig((margine - RIVER.margineEquity) / 0.025);
  // la soglia sull'equity (l'aria non chiama) non vale per la metà alta della difesa: le mani al
  // top del range non foldano anche se, per le carte che bloccano, battono pochi bluff
  const gate = Math.max(sig((margine + g.gate) / 0.03), sig((0.5 * g.difesa - sopra) / 0.03));
  const pM = sig((g.difesa - sopra) / 0.03) * gate;
  return 1 - (1 - pEq) * (1 - pM);
}

/**
 * Per ogni combo del range dell'eroe l'equity esatta s contro il range che ha puntato (o
 * rilanciato), la quota del range con equity più alta (per la difesa), il rilancio per valore, i
 * candidati al bluff con il loro punteggio di blocker e la frequenza di bluff che porta la quota di
 * bluff nel range di rilancio a q.
 */
function datiRiver(Lh, Lv, g) {
  // la parte forte del range avversario: quella che continuerebbe contro il nostro rilancio
  const difesaAttesa = g.puoRilanciare ? g.difesaAttesa : 0.5;
  const ordV = Array.from({ length: Lv.n }, (_, j) => j).sort((a, b) => Lv.r[b] - Lv.r[a]);
  let acc = 0, rTop = Infinity;
  for (const j of ordV) { acc += Lv.w[j]; rTop = Lv.r[j]; if (acc >= difesaAttesa * Lv.W) break; }
  let Wf = 0, Wd = 0;
  for (let j = 0; j < Lv.n; j++) { if (Lv.r[j] >= rTop) Wf += Lv.w[j]; else Wd += Lv.w[j]; }
  const n = Lh.n;
  const s = new Float64Array(n), score = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = Lh.k1[i], b = Lh.k2[i], r = Lh.r[i];
    let W = 0, V = 0, bf = 0, bd = 0;
    for (let j = 0; j < Lv.n; j++) {
      const x = Lv.k1[j], y = Lv.k2[j], w = Lv.w[j];
      if (x === a || x === b || y === a || y === b) {
        if (Lv.r[j] >= rTop) bf += w; else bd += w;
        continue;
      }
      W += w;
      if (r > Lv.r[j]) V += w; else if (r === Lv.r[j]) V += w / 2;
    }
    s[i] = W > 0 ? V / W : 0.5;
    score[i] = (Wf > 0 ? bf / Wf : 0) - (Wd > 0 ? bd / Wd : 0);
  }
  // ordine per forza allo showdown (dalla più alta) e pesi cumulati: la quota "sopra" di ogni combo.
  // Per punteggio e non per equity: le combo della stessa mano (es. la stessa scala) stanno insieme
  // anche se, per le carte che bloccano, battono un po' più o un po' meno bluff.
  const ord = Array.from({ length: n }, (_, i) => i).sort((x, y) => Lh.r[y] - Lh.r[x]);
  const rOrd = new Int32Array(n), cum = new Float64Array(n + 1);
  for (let k = 0; k < n; k++) { rOrd[k] = Lh.r[ord[k]]; cum[k + 1] = cum[k] + Lh.w[ord[k]]; }
  const dr = { s, score, rOrd, r: Lh.r, cum, W: cum[n], Wf, Wd, rTop, mappa: new Map(), lambda: 0, media: 0, sd: 1 };
  for (let i = 0; i < n; i++) dr.mappa.set(Math.min(Lh.k1[i], Lh.k2[i]) * 52 + Math.max(Lh.k1[i], Lh.k2[i]), i);
  if (!g.puoRilanciare) return dr;

  // valore e candidati al bluff (le mani che folderebbero, senza showdown)
  const cand = new Float64Array(n);
  let Mv = 0, Mc = 0, S1 = 0, S2 = 0;
  for (let i = 0; i < n; i++) {
    const pv = g.maxValore * sig((s[i] - g.soglia) / g.larghezza);
    const pc = continuaRiver(s[i], sopraDi(dr, Lh.r[i]), g);
    cand[i] = (1 - pc) * (1 - sig((s[i] - Math.max(RIVER.sogliaAria, g.serve)) / 0.03)) * (1 - pv);
    Mv += Lh.w[i] * pv;
    const m = Lh.w[i] * cand[i];
    Mc += m; S1 += m * score[i]; S2 += m * score[i] * score[i];
  }
  dr.cand = cand;
  dr.Mv = Mv;
  dr.Mb = (Mv * g.q) / (1 - g.q);
  if (!(Mc > 0) || !(dr.Mb > 0)) return dr;
  dr.media = S1 / Mc;
  dr.sd = Math.max(0.01, Math.sqrt(Math.max(0, S2 / Mc - dr.media * dr.media)));
  // frequenza di bluff = min(maxBluff, λ · preferenza(blocker)): λ tale che la massa sia Mb
  const pref = new Float64Array(n);
  for (let i = 0; i < n; i++) pref[i] = preferenzaBluff(dr, score[i]);
  const massa = (l) => { let t = 0; for (let i = 0; i < n; i++) if (cand[i] > 0) t += Lh.w[i] * cand[i] * Math.min(RIVER.maxBluff, l * pref[i]); return t; };
  let lo = 0, hi = 1;
  while (massa(hi) < dr.Mb && hi < 1e6) hi *= 4;
  for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (massa(m) < dr.Mb) lo = m; else hi = m; }
  dr.lambda = hi;
  return dr;
}

const preferenzaBluff = (dr, score) => Math.exp(RIVER.forzaBlocker * lim((score - dr.media) / dr.sd, -2.5, 2.5));

/**
 * Quota del range (pesata) con una mano più forte del punteggio r, e un quinto dei pari: quando
 * buona parte del range ha la stessa mano (es. la stessa scala) si difende tutta insieme, come fa
 * il solver.
 */
function sopraDi(dr, r) {
  const n = dr.rOrd.length;
  let lo = 0, hi = n; // primo indice con rOrd <= r (l'ordine è decrescente)
  while (lo < hi) { const m = (lo + hi) >> 1; if (dr.rOrd[m] > r) lo = m + 1; else hi = m; }
  let lo2 = lo, hi2 = n; // primo indice con rOrd < r
  while (lo2 < hi2) { const m = (lo2 + hi2) >> 1; if (dr.rOrd[m] >= r) lo2 = m + 1; else hi2 = m; }
  return dr.W > 0 ? (dr.cum[lo] + (dr.cum[lo2] - dr.cum[lo]) / 5) / dr.W : 0;
}

// ~1 con valore di showdown (una coppia), ~0 con l'aria pura (v < 0.1), poco con l'asso alto
const senzaShowdown = (h) => sig((h.v - 0.19) / 0.01);

function politicaRispostaRiver(h, ctx, azioni) {
  const sit = ctx.sit;
  const board = sit.board;
  const rilanci = ctx.rilanci || 0;
  const r = ctx.daPagare / Math.max(ctx.pot, 1e-9);
  const Rv = rangeDiChiPunta(sit, ctx);
  const Lv = listaRiver(Rv, board);
  if (!Lv.n) return null;
  const Rh = rilanci >= 1 ? rangeMioDopoLaPuntata(sit, ctx) : sit.rangeHero;
  const Lh = listaRiver(Rh, board);
  if (!Lh.n) return null;
  const g = geometriaRiver(ctx, azioni);
  const dr = inCache(Rh, Rv, 'r|' + board.join('') + '|' + chiaveSit(ctx, ''), () => datiRiver(Lh, Lv, g));
  const a = codice(h.mie[0]), b = codice(h.mie[1]);
  const iMappa = dr.mappa.get(Math.min(a, b) * 52 + Math.max(a, b));
  const i = iMappa === undefined ? -1 : iMappa;
  let s, score, rr;
  if (i >= 0) { s = dr.s[i]; score = dr.score[i]; rr = dr.r[i]; } else {
    // combo fuori dal range dell'eroe: equity e blocker si calcolano qui
    rr = punteggio(h.mie, board);
    let W = 0, V = 0, bf = 0, bd = 0;
    for (let j = 0; j < Lv.n; j++) {
      const x = Lv.k1[j], y = Lv.k2[j], w = Lv.w[j];
      if (x === a || x === b || y === a || y === b) { if (Lv.r[j] >= dr.rTop) bf += w; else bd += w; continue; }
      W += w;
      if (rr > Lv.r[j]) V += w; else if (rr === Lv.r[j]) V += w / 2;
    }
    s = W > 0 ? V / W : 0.5;
    score = (dr.Wf > 0 ? bf / dr.Wf : 0) - (dr.Wd > 0 ? bd / dr.Wd : 0);
  }
  const sopra = sopraDi(dr, rr);
  // l'aria pura (niente coppia, niente asso alto) non chiama mai: al massimo bluffa col rilancio
  let pCont = continuaRiver(s, sopra, g) * senzaShowdown(h);
  // le mani al top (full, colore nut...) contro un rilancio non foldano mai
  if (rilanci >= 1) pCont = Math.max(pCont, sig((h.v - RIVER.pavimento) / 0.005));
  // contro una 3bet set, tris e meglio pagano quasi sempre (nel range del solver la 3bet ha bluff)
  if (rilanci >= 2) pCont = Math.max(pCont, sig((h.v - 0.8) / 0.012));
  let pRv = 0, pRb = 0;
  if (g.puoRilanciare) {
    pRv = g.maxValore * sig((s - g.soglia) / g.larghezza);
    if (dr.lambda > 0) {
      const cand = i >= 0 ? dr.cand[i]
        : (1 - continuaRiver(s, sopra, g)) * (1 - sig((s - Math.max(RIVER.sogliaAria, g.serve)) / 0.03)) * (1 - pRv);
      pRb = cand * Math.min(RIVER.maxBluff, dr.lambda * preferenzaBluff(dr, score));
    }
  }
  const pR = 1 - (1 - pRv) * (1 - pRb);
  const freq = { fold: (1 - pR) * (1 - pCont), call: (1 - pR) * pCont, ...(pR > 0 ? dividiRilancio(pR, ctx, azioni) : {}) };
  const tipo = pR > 0.35 ? (pRv >= pRb ? 'rilancioValore' : 'rilancioBluff') : pCont >= 0.5 ? 'call' : 'fold';
  return {
    freq,
    info: {
      serve: g.serve, eqVs: s, r, tipo, pCont,
      river: { difesa: g.difesa, sopra, quotaBluff: g.q || null, blocco: pRb > 0.05 ? bloccoDi(h.mie, board) : null, aria: senzaShowdown(h) < 0.5 },
    },
  };
}

// ---------------------------------------------------------------------------
// Spiegazione in italiano

function pct(x) { return Math.round(x * 100) + '%'; }

// La spiegazione nasce dalle frequenze FINALI: si racconta l'azione più frequente (e la sua
// taglia), e se lo spot è misto lo si dice nominando la seconda azione.

export const NOME_AZIONE = {
  check: 'il check', bet33: 'la puntata piccola', bet50: 'la puntata media', bet75: 'la puntata grande',
  bet125: 'l\'overbet', allin: 'l\'all-in', fold: 'il fold', call: 'il call', raise: 'il rilancio',
};

/** Le azioni ordinate per frequenza (dalla più giocata). */
export function azioniOrdinate(freq) {
  return Object.entries(freq).filter(([, f]) => f > 0).sort((a, b) => b[1] - a[1]);
}

function fraseMisto(freq) {
  const [primo, secondo] = azioniOrdinate(freq);
  if (!secondo || secondo[1] < 0.2) return '';
  const nome = (id) => NOME_AZIONE[id] || (ePuntata(id) ? 'la puntata ' + Math.round(frazioneDi(id) * 100) + '%' : id);
  return ' È uno spot misto: ' + nome(primo[0]) + ' ' + pct(primo[1]) + ', ma anche ' +
    nome(secondo[0]) + ' ' + pct(secondo[1]) + '.';
}

// Che misura è l'azione più frequente: 'check', 'piccola' (33%), 'media' (50%), 'grande' (75%),
// 'over' (overbet) o 'allin'.
function classeMisura(id) {
  if (id === 'check' || id === 'allin') return id;
  const f = frazioneDi(id);
  if (f === null) return id;
  return f < 0.4 ? 'piccola' : f < 0.6 ? 'media' : f <= 1 ? 'grande' : 'over';
}

const MOTIVO_BLOCCO = {
  colore: 'hai una carta del colore e togli all\'avversario una parte dei colori che pagherebbero',
  scala: 'blocchi alcune delle scale che pagherebbero',
  coppie: 'blocchi la coppia più alta, una delle mani che pagherebbero',
};

/** Spiegazione di un'apertura del river calcolata coi range (r = info.river di politicaPuntataRiver). */
function spiegaAperturaRiver(r, top, classe) {
  if (top === 'check') {
    if (r.pv >= 0.2) return 'la mano è al limite fra valore e check: a volte punti, più spesso fai check.';
    if (r.s >= 0.6) return 'sei avanti sul range intero (' + pct(r.s) + ' di equity), ma le mani che pagherebbero una puntata ti battono troppo spesso: check, e allo showdown vinci contro le peggiori.';
    if (r.s >= 0.35) return 'hai valore da showdown (' + pct(r.s) + ' di equity): check. Al river si punta con un range polarizzato, mani forti e bluff; puntando ti pagherebbero solo mani migliori e le peggiori folderebbero.';
    if (r.s >= 0.2) return 'vinci ancora allo showdown il ' + pct(r.s) + ' delle volte: check. I bluff migliori sono le mani che non vincono mai, con i blocker giusti.';
    return 'non vinci quasi mai allo showdown e non hai i blocker dei bluff migliori: arrenditi con check.';
  }
  const grande = classe === 'grande' || classe === 'over' || classe === 'allin';
  const azione = top === 'allin' ? 'vai all-in' : classe === 'over' ? 'fai un overbet (più del piatto)'
    : grande ? 'punti grande' : classe === 'media' ? 'punti metà piatto' : 'punti piccolo';
  if (!r.bluff) {
    return grande
      ? 'sei avanti anche contro le mani che pagano: ' + azione + ' per valore. Al river punti grande per valore e come bluff: range polarizzato, le mani medie fanno check.'
      : azione + ' per valore sottile: batti buona parte delle mani che pagano questa misura, mentre puntando di più le peggiori folderebbero.';
  }
  const motivo = MOTIVO_BLOCCO[r.blocco];
  return azione + ' come bluff: non vinci allo showdown' + (motivo ? ', e ' + motivo + '.' : '.') +
    (grande ? ' Al river punti grande per valore e come bluff: range polarizzato, le mani medie fanno check.' : (classe === 'media' ? ' Costa meno di una puntata piena, quindi deve funzionare meno spesso.' : ' Un bluff piccolo deve funzionare solo poche volte.'));
}

function spiegaPuntata(h, ctx, info, freq) {
  const { tex, adv, strada, ruolo, inPos } = ctx;
  const nome = nomeManoFatta(h);
  const top = azioniOrdinate(freq)[0][0];
  const donk = strada === 'flop' && ruolo === 'difensore' && !inPos;

  let s1 = 'Board ' + tex.descrizione + ': ';
  if (donk) s1 += 'di solito il difensore fa check e lascia puntare chi ha rilanciato preflop.';
  else if (adv >= 0.25) s1 += 'hai vantaggio di range.';
  else if (adv <= -0.2) s1 += 'questo board aiuta di più il range avversario, quindi punti meno spesso.';
  else s1 += 'i range sono vicini.';

  let s2 = 'Con ' + nome + ' ';
  const tipo = info.tipo;
  const classe = classeMisura(top);
  // al river coi range (politicaPuntataRiver): la spiegazione viene dai conti esatti
  if (info.river) return s1 + ' ' + s2 + spiegaAperturaRiver(info.river, top, classe) + fraseMisto(freq);
  if (top === 'check') {
    if (strada === 'turn' && !inPos && tipo === 'valore' && info.slow >= 0.25) s2 += 'sei forte, ma al turn, fuori posizione e col range che non ti favorisce, conviene spesso check: così i tuoi check non sono solo mani deboli e puoi rispondere con un check-raise.';
    else if (tipo === 'valore' && h.v >= 0.84) s2 += 'sei forte, ma qui conviene spesso check per nascondere la forza (slowplay) e lasciar puntare l\'avversario.';
    else if (tipo === 'valore') s2 += 'hai una mano buona ma non abbastanza per puntare per valore: check, ti pagherebbero soprattutto mani migliori.';
    else if (tipo === 'progetto') s2 += 'puoi fare check e vedere la prossima carta gratis.';
    else if (tipo === 'media') s2 += 'hai valore da showdown: check per controllare il piatto, puntando ti pagherebbero solo mani migliori.';
    else s2 += strada === 'river' ? 'non vinci quasi mai allo showdown e non è un buon bluff: arrenditi con check.' : 'meglio check: bluffi solo ogni tanto.';
  } else if (classe === 'media') {
    if (tipo === 'valore') {
      s2 += 'sei avanti: punta metà piatto per valore, ' +
        (ctx.tipoPiatto === '3bet' ? 'col piatto già gonfio la misura media prepara l\'all-in sulla strada dopo.'
          : 'su un board bagnato fa pagare i progetti senza far foldare le mani peggiori.');
    } else if (tipo === 'progetto') s2 += 'punta metà piatto come semi-bluff: fai foldare mani con equity e se ti chiamano puoi ancora migliorare.';
    else if (tipo === 'media') s2 += 'una puntata media (metà piatto) fa valore sottile e protegge la mano.';
    else s2 += 'bluffa con metà piatto: basta che l\'avversario foldi un terzo delle volte' + (h.blocker ? ', e hai il blocker al colore.' : '.');
  } else if (classe === 'over') {
    if (tipo === 'valore') s2 += 'sei molto avanti: fai un overbet (più del piatto) per valore, il tuo range ha più mani nut di quello avversario e le sue mani buone non possono pagare comodo.';
    else if (tipo === 'progetto') s2 += 'fai un overbet come semi-bluff: metti sotto pressione le mani medie dell\'avversario e se ti chiamano puoi ancora migliorare.';
    else if (tipo === 'media') s2 += 'overbet: qui la mano va giocata in modo polarizzato.';
    else s2 += 'overbet come bluff: puntando più del piatto fai foldare anche mani discrete' + (h.blocker ? ', e hai il blocker al colore.' : '.');
  } else if (classe === 'piccola') {
    if (tipo === 'valore') {
      s2 += 'sei avanti: punta per valore, e piccolo perché ' +
        (tex.secco ? 'su un board secco le mani peggiori ti pagano solo una puntata piccola.'
          : adv >= 0.25 ? 'col vantaggio di range si punta piccolo con molte mani.'
          : 'così ti pagano anche mani più deboli.');
    } else if (tipo === 'progetto') s2 += 'punta piccolo come semi-bluff: costa poco, puoi vincere subito o migliorare.';
    else if (tipo === 'media') s2 += 'una puntata piccola fa valore sottile e protegge la mano, senza gonfiare il piatto.';
    else s2 += 'un bluff piccolo basta: deve funzionare solo poche volte' + (h.blocker ? ', e hai il blocker al colore.' : '.');
  } else {
    const allin = top === 'allin';
    const azione = allin ? 'vai all-in' : 'punta grande';
    if (tipo === 'valore') {
      s2 += 'sei avanti: ' + azione + ' per valore' +
        (tex.bagnato && strada !== 'river' ? ' e per protezione, perché il board è pericoloso.' : ', così costruisci il piatto con la mano forte.');
    } else if (tipo === 'progetto') s2 += azione + ' come semi-bluff: fai foldare mani con equity e se ti chiamano puoi ancora migliorare.';
    else if (tipo === 'media') s2 += azione + ': qui la mano va giocata in modo polarizzato.';
    else s2 += azione + ' come bluff: la puntata grande fa foldare di più' + (h.blocker ? ', e hai il blocker al colore.' : '.');
  }
  return s1 + ' ' + s2 + fraseMisto(freq);
}

// River testa a testa (politicaRispostaRiver): rilanci bilanciati, difesa vicina alla MDF
function spiegaRispostaRiver(h, ctx, info, precisa, freq) {
  const nome = nomeManoFatta(h);
  const rv = info.river;
  const allinVillain = ctx.daPagare >= ctx.stack - 1e-9;
  const M = ctx.pot + ctx.daPagare, Tv = ctx.puntataVillain, hb = ctx.heroBet;
  let s1;
  if (ctx.rilanci >= 2) s1 = 'Ti hanno fatto 3bet (rilancio sul tuo rilancio) a ' + formattaBB(Tv) + ': al river è un range quasi solo di mani al top, con pochi bluff';
  else if (ctx.rilanci === 1) {
    const qv = lim((Tv - hb) / Math.max(M + Tv - hb, 1e-9), 0, 1);
    s1 = 'Ti hanno rilanciato a ' + formattaBB(Tv) + ': al river chi rilancia ha soprattutto mani forti, ma un range bilanciato ha anche circa il ' + pct(qv) + ' di bluff';
  } else if (allinVillain) s1 = 'Ti mettono all-in (' + pct(info.r) + ' del piatto)';
  else s1 = 'Ti puntano il ' + pct(info.r) + ' del piatto';
  s1 += '. Per chiamare ti serve circa il ' + pct(info.serve) + ' di equity.';
  if (ctx.rilanci >= 1) s1 += ' Contro un rilancio al river si difende circa il ' + pct(rv.difesa) + ' del range con cui hai puntato, con le mani migliori.';
  const eqTxt = precisa ? ' (circa ' + pct(info.eqVs) + ' contro il suo range)' : '';
  const top = azioniOrdinate(freq)[0][0];
  let s2 = 'Con ' + nome + ' ';
  if (top === 'raise' || top === 'allin') {
    const azione = top === 'allin' ? 'vai all-in' : ctx.rilanci >= 1 ? 'rilancia ancora (3bet)' : 'rilancia';
    if (info.tipo === 'rilancioBluff' || (h.v < 0.5 && info.eqVs < 0.4)) {
      const blocco = rv.blocco === 'colore' ? ': blocchi il colore' : rv.blocco === 'scala' ? ': blocchi la scala'
        : rv.blocco === 'coppie' ? ': blocchi le coppie alte' : ': non vinci quasi mai allo showdown';
      s2 += azione + ' come bluff' + blocco + ', quindi all\'avversario restano meno mani per chiamare.' +
        (rv.quotaBluff ? ' Al river i rilanci vanno bilanciati: circa il ' + pct(rv.quotaBluff) + ' di bluff, scelti fra le mani senza showdown con i blocker migliori.' : '');
    } else if (ctx.rilanci >= 1) s2 += 'sei in cima al range: ' + azione + ' per valore, anche contro un range così forte sei quasi sempre avanti.';
    else s2 += 'batti gran parte del range che ha puntato' + eqTxt + ': ' + azione + ' per valore.';
    if (top === 'allin' && ctx.stack <= 2 * (ctx.pot + ctx.daPagare)) s2 += ' Con lo stack corto rispetto al piatto il rilancio è già un all-in.';
  } else if (top === 'call') {
    if (h.v >= 0.84) s2 += 'sei molto forte: chiamare tiene dentro i bluff dell\'avversario.';
    else if (ctx.rilanci >= 1) s2 += 'sei fra le mani che difendono' + eqTxt + ': chiama, batti i suoi bluff.';
    else s2 += 'hai equity sufficiente' + eqTxt + ': chiama.';
  } else if (rv.aria && (freq.call || 0) < 0.1) {
    s2 += 'non hai valore di showdown e non batti nemmeno i bluff: lascia.';
  } else if (ctx.rilanci >= 1) {
    s2 += 'sei sotto la soglia della difesa' + eqTxt + ': lascia, bastano le mani migliori del tuo range a difendere.';
  } else s2 += 'non hai abbastanza equity' + eqTxt + ': lascia.';
  return s1 + ' ' + s2 + fraseMisto(freq);
}

function spiegaRisposta(h, ctx, info, precisa, freq) {
  if (info.river) return spiegaRispostaRiver(h, ctx, info, precisa, freq);
  const nome = nomeManoFatta(h);
  const allinVillain = ctx.daPagare >= ctx.stack - 1e-9;
  let s1;
  if (ctx.rilanci >= 2) s1 = 'Ti hanno fatto 3bet (rilancio sul tuo rilancio) a ' + formattaBB(ctx.puntataVillain) + ', un range quasi solo di mani al top';
  else if (ctx.rilanci === 1) s1 = 'Ti hanno rilanciato a ' + formattaBB(ctx.puntataVillain) + ': chi rilancia ha un range molto più forte di chi punta';
  else if (allinVillain) s1 = 'Ti mettono all-in (' + pct(info.r) + ' del piatto)';
  else s1 = 'Ti puntano il ' + pct(info.r) + ' del piatto';
  s1 += '. Per chiamare ti serve circa il ' + pct(info.serve) + ' di equity.';
  const eqTxt = precisa ? ' (circa ' + pct(info.eqVs) + ')' : '';
  const top = azioniOrdinate(freq)[0][0];
  let s2 = 'Con ' + nome + ' ';
  if (top === 'raise' || top === 'allin') {
    const azione = top === 'allin' ? 'vai all-in' : ctx.rilanci >= 1 ? 'rilancia ancora (3bet)' : 'rilancia';
    if (h.v >= 0.8) {
      s2 += ctx.rilanci >= 1 ? 'sei in cima al range: ' + azione + ' per valore, anche contro un range così forte sei quasi sempre avanti.'
        : 'sei molto avanti: ' + azione + ' per valore.';
    } else s2 += 'hai tanta equity' + eqTxt + ': ' + azione + ' come semi-bluff, puoi far foldare subito l\'avversario.';
    // al turn si rilancia per valore anche con top pair buona e overpair (soprattutto contro le puntate piccole)
    if (ctx.strada === 'turn' && h.v < 0.8 && outsTurno(h) / 46 < 0.12) {
      s2 = 'Con ' + nome + ' sei avanti a buona parte delle mani con cui ti puntano' + eqTxt + ': ' + azione + ' per valore e per protezione, prima che il river ti tolga il vantaggio.';
    }
    if (top === 'allin' && ctx.stack <= 2 * (ctx.pot + ctx.daPagare)) s2 += ' Con lo stack corto rispetto al piatto il rilancio è già un all-in.';
  } else if (top === 'call') {
    s2 += h.v >= 0.84 ? 'sei molto forte: chiamare tiene dentro i bluff dell\'avversario.'
      : 'hai equity sufficiente' + eqTxt + ': chiama.';
    // al turn un progetto vero chiama anche senza le pot odds: quando entra, al river l'avversario paga ancora
    if (ctx.strada === 'turn' && h.v < 0.84 && outsTurno(h) / 46 >= 0.15 && info.eqVs < info.serve) {
      s2 = 'Con ' + nome + ' hai un progetto vero: l\'equity' + eqTxt + ' da sola non basta, ma quando entri al river l\'avversario paga ancora (implied odds): chiama.';
    }
  } else {
    s2 += 'non hai abbastanza equity' + eqTxt + ': lascia.';
  }
  return s1 + ' ' + s2 + fraseMisto(freq);
}

// ---------------------------------------------------------------------------
// API principale

function normalizza(freq) {
  let t = 0;
  for (const k in freq) { if (!(freq[k] > 0)) freq[k] = 0; t += freq[k]; }
  if (t <= 0) { const k = Object.keys(freq)[0]; freq[k] = 1; return freq; }
  for (const k in freq) freq[k] = Math.round((freq[k] / t) * 1e4) / 1e4;
  // l'arrotondamento può lasciare uno scarto minuscolo: lo assorbe l'azione più frequente
  let somma = 0, top = null;
  for (const k in freq) { somma += freq[k]; if (top === null || freq[k] > freq[top]) top = k; }
  freq[top] = Math.round((freq[top] + 1 - somma) * 1e4) / 1e4;
  return freq;
}

/**
 * La situazione vista dall'avversario appena prima della sua ultima puntata o del suo ultimo
 * rilancio, e l'id di quell'azione: { sit, id }. Serve a restringere il suo range.
 *  - nessuna puntata dell'eroe sulla strada: l'avversario ha puntato in un piatto senza puntate;
 *  - l'eroe aveva già messo heroBet: l'avversario ha rilanciato sopra heroBet (il suo totale di
 *    prima si legge da sit.azioniStrada, altrimenti 0, o un terzo di heroBet dopo due rilanci).
 */
function sitAvversario(sit, ctx) {
  const comune = {
    mie: null,
    board: sit.board,
    strada: sit.strada,
    ruolo: sit.ruolo === 'aggressore' ? 'difensore' : 'aggressore',
    inPosizione: !sit.inPosizione,
    rangeHero: sit.rangeVillain,
    rangeVillain: sit.rangeHero,
    tipoPiatto: sit.tipoPiatto,
  };
  const pv = ctx.puntataVillain;
  let s;
  if (!(ctx.heroBet > 0)) {
    s = { ...comune, pot: sit.pot, stack: sit.stack + pv, daPagare: 0, puntataVillain: 0, rilanci: 0 };
  } else {
    let prima = 0;
    const storia = Array.isArray(sit.azioniStrada) ? sit.azioniStrada : null;
    if (storia && sit.heroPos) {
      const sue = storia.filter((a) => (sit.villainPos ? a.pos === sit.villainPos : a.pos && a.pos !== sit.heroPos));
      if (sue.length >= 2) prima = sue[sue.length - 2].importo || 0;
    } else if (ctx.rilanci >= 2) prima = ctx.heroBet / 3;
    const potInizio = sit.pot - 2 * ctx.heroBet;
    s = {
      ...comune,
      pot: potInizio + 2 * prima,
      stack: sit.stack + ctx.heroBet - prima,
      daPagare: ctx.heroBet - prima,
      puntataVillain: ctx.heroBet,
      rilanci: Math.max(0, ctx.rilanci - 1),
    };
  }
  const azioni = azioniPossibili({ ...s, tex: ctx.tex, strada: ctx.strada });
  const id = aggressivaPiuVicina(azioni, pv) || (ctx.heroBet > 0 ? 'raise' : 'bet75');
  return { sit: s, id };
}

/** Cuore della strategia: dato contesto e analisi della mano, le frequenze. */
function decidi(h, ctx, azioni, eqVs) {
  if (ctx.daPagare > 0) return politicaRisposta(h, ctx, azioni, eqVs);
  return politicaPuntata(h, ctx, azioni);
}

export function strategiaPostflop(sit, opzioni = { veloce: false, rng: undefined }) {
  const veloce = !!(opzioni && opzioni.veloce);
  const rng = (opzioni && opzioni.rng) || Math.random;
  const ctx = contesto(sit);
  const azioni = azioniDisponibili(ctx);
  let h = analizzaMano(sit.mie, sit.board, ctx.tex);
  let eqVs = null;
  let precisa = false;

  // al river, di fronte a una puntata, i conti fra i range sono esatti (politicaRispostaRiver)
  const riverEsatto = ctx.strada === 'river' && ctx.daPagare > 0 && !!sit.rangeHero && !!sit.rangeVillain && sit.board.length === 5;
  if (!veloce && sit.rangeVillain && riverEsatto) precisa = true;
  else if (!veloce && sit.rangeVillain) {
    precisa = true;
    const morte = sit.mie.concat(sit.board);
    if (ctx.daPagare > 0) {
      // equity contro il range che punta così
      const { sit: sv, id } = sitAvversario(sit, ctx);
      let ristretto = restringiRange(sit.rangeVillain, sit.board, sv, id);
      if (!haCombo(ristretto, morte)) ristretto = sit.rangeVillain;
      const eqMC = equity(sit.mie, ristretto, sit.board, 1500, rng);
      // un po' di stima veloce dentro: smorza il rumore del Monte Carlo e le stranezze del range
      eqVs = 0.85 * eqMC + 0.15 * equityStimata(h, ctx);
    } else {
      // equity contro il range intero: corregge un po' la forza stimata
      const eqMC = equity(sit.mie, sit.rangeVillain, sit.board, 1200, rng);
      const delta = lim(eqMC - h.eq, -0.12, 0.12) * 0.5;
      h = { ...h, v: lim(h.v + delta, 0.01, 1), eq: lim(h.eq + delta, 0, 1), eqMC };
    }
  }
  if (ctx.daPagare > 0 && eqVs === null && !riverEsatto) eqVs = equityStimata(h, ctx);

  const { freq, info } = decidi(h, ctx, azioni, eqVs);
  for (const a of azioni) if (!(a.id in freq)) freq[a.id] = 0;
  for (const k of Object.keys(freq)) if (!azioni.some(a => a.id === k)) delete freq[k];
  normalizza(freq);

  const spiegazione = ctx.daPagare > 0 ? spiegaRisposta(h, ctx, info, precisa, freq) : spiegaPuntata(h, ctx, info, freq);
  return { azioni, freq, spiegazione };
}

function haCombo(range, morte) {
  for (const m in range) {
    if (range[m] > 0 && comboDi(m, morte).length) return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Restringere un range dopo un'azione

// Pesi per combo dei range ristretti. Il range resta {mano: peso} (169 mani, peso medio sulle combo),
// ma accanto, fuori dall'oggetto, restringiRange tiene il peso di ogni combo: al river i semi contano
// (col colore sul board AdKd rilancia per valore e AsKh no), e la media sulle combo mescolerebbe il
// valore coi bluff. Lo usano i conti esatti del river (listaRiver) e restringiRange al river; chi
// copia il range ({ ...range }) perde i pesi per combo e torna ai pesi per mano, senza errori.
const PESI_COMBO = new WeakMap();
const chiaveCombo = (c) => c[0] + c[1];

/**
 * Il range per combo ({'AdKd': peso, ...}, il formato che accetta anche il solver del river) se
 * restringiRange ha tenuto i pesi per combo, altrimenti null. Le combo bloccate dal board di
 * quando il range è stato ristretto non ci sono.
 */
export function rangePerCombo(range) {
  const m = range && PESI_COMBO.get(range);
  if (!m) return null;
  const out = {};
  for (const [k, w] of m) out[k] = w;
  return out;
}

/**
 * Il contrario di rangePerCombo: da {'AdKd': peso, ...} (es. le combo di un nodo del solver) un range
 * {mano: peso medio} con i pesi per combo tenuti accanto.
 */
export function rangeDaCombo(pesi) {
  const somme = {}, mappa = new Map();
  for (const k in pesi) {
    const w = pesi[k];
    if (!(w > 0) || k.length !== 4) continue;
    const a = k.slice(0, 2), b = k.slice(2);
    const ra = R_IDX[a[0]], rb = R_IDX[b[0]];
    const [hi, lo] = ra >= rb ? [a, b] : [b, a];
    const mano = ra === rb ? hi[0] + lo[0] : hi[0] + lo[0] + (hi[1] === lo[1] ? 's' : 'o');
    const c = comboDi(mano).find((x) => (x[0] === a && x[1] === b) || (x[0] === b && x[1] === a));
    if (!c) continue;
    mappa.set(chiaveCombo(c), w);
    somme[mano] = (somme[mano] || 0) + w;
  }
  const out = {};
  for (const m in somme) out[m] = somme[m] / comboDi(m).length;
  PESI_COMBO.set(out, mappa);
  return out;
}

/** Peso di una combo nel range: quello per combo se c'è, altrimenti quello della mano. */
function pesoCombo(range, mano, c, mappa = PESI_COMBO.get(range)) {
  return mappa ? mappa.get(chiaveCombo(c)) || 0 : range[mano];
}

/**
 * Nuovo range {mano: peso} = peso * frequenza (media sulle combo non bloccate dal board) con
 * cui quella mano farebbe `idAzione` nella situazione `sitDiChiAgisce` (strategia veloce).
 * Il peso resta "per combo": le combo bloccate dal board non vengono contate qui.
 * Al river si parte dai pesi per combo del range (se ci sono) e si tengono quelli nuovi.
 */
export function restringiRange(range, board, sitDiChiAgisce, idAzione) {
  const sit = { ...sitDiChiAgisce, board, rangeHero: range };
  if (!sit.strada) sit.strada = board.length === 3 ? 'flop' : board.length === 4 ? 'turn' : 'river';
  const ctx = contesto(sit);
  const azioni = azioniDisponibili(ctx);
  // l'id può non esistere con questo stack (es. bet125 diventato all-in): prendi il più simile
  const id = idEquivalente(idAzione, azioni);
  const riverEsatto = ctx.strada === 'river' && ctx.daPagare > 0 && !!sit.rangeVillain && board.length === 5;
  const mappaIn = ctx.strada === 'river' ? PESI_COMBO.get(range) : null;
  const out = {};
  const mappa = new Map();
  // le combo da guardare, raggruppate per mano: [mano, [[combo, peso], ...]]
  let gruppi;
  if (mappaIn) {
    // dai pesi per combo (ci sono anche le combo di mani sparite dal range per mano)
    const g = new Map();
    for (const [k, wc] of mappaIn) {
      if (!(wc > 0)) continue;
      const c = [k.slice(0, 2), k.slice(2)];
      if (board.includes(c[0]) || board.includes(c[1])) continue;
      const mano = manoDiCombo(c);
      if (!g.has(mano)) g.set(mano, []);
      g.get(mano).push([c, wc]);
    }
    gruppi = g;
  } else {
    gruppi = [];
    for (const mano in range) {
      const w = range[mano];
      if (!(w > 0)) continue;
      const combo = comboDi(mano, board);
      if (combo.length) gruppi.push([mano, combo.map((c) => [c, w])]);
    }
  }
  for (const [mano, lista] of gruppi) {
    let somma = 0;
    for (const [c, wc] of lista) {
      const h = analizzaMano(c, board, ctx.tex);
      const eqVs = ctx.daPagare > 0 && !riverEsatto ? equityStimata(h, ctx) : null;
      const { freq } = decidi(h, ctx, azioni, eqVs);
      let t = 0;
      for (const k in freq) t += freq[k] > 0 ? freq[k] : 0;
      const f = t > 0 ? (freq[id] || 0) / t : 0;
      somma += wc * f;
      if (wc * f > 1e-6) mappa.set(chiaveCombo(c), wc * f);
    }
    const nw = somma / (comboDi(mano, board).length || 1);
    if (nw > 1e-4) out[mano] = Math.round(nw * 1e5) / 1e5;
  }
  PESI_COMBO.set(out, mappa);
  return out;
}

/** Il nome a 169 di una combo ([c1, c2] → 'AKs', 'QJo', '77'). */
function manoDiCombo(c) {
  const ra = R_IDX[c[0][0]], rb = R_IDX[c[1][0]];
  const [hi, lo] = ra >= rb ? [c[0], c[1]] : [c[1], c[0]];
  return ra === rb ? hi[0] + lo[0] : hi[0] + lo[0] + (hi[1] === lo[1] ? 's' : 'o');
}

// per i test e l'interfaccia
export { cartaBella, valoreRango };
