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
import { classificaMano, equity } from '../motore/valuta.js';
import { texture, valoreRango, cartaBella } from './texture.js';
import {
  azioniPossibili, misurePuntata, frazioneDi, ePuntata, idEquivalente, aggressivaPiuVicina, formattaBB,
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

  return { cl, v, d, eq, outs, blocker, strada, alta };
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
// Politica senza puntata da pagare: check / puntata piccola (33-50%) / grande (75%) / overbet / allin

function politicaPuntata(h, ctx, azioni) {
  const { tex, strada, adv, nutAdv, inPos, ruolo } = ctx;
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
  turn: {
    p: [[0, 0.12], [0.45, 0.11], [0.7, 0.14], [0.85, 0.04], [0.95, 0]],
    g: [[0, 0.075], [0.45, 0.035], [0.7, 0.085], [0.85, 0.05], [0.95, 0]],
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
  turn: [[0, 0.05], [0.45, 0.12], [0.7, 0.22], [0.85, 0.15], [0.95, 0.04]],
  river: [[0, 0.05], [0.45, 0.1], [0.7, 0.25], [0.85, 0.2], [0.95, 0.06]],
};

/** Stima veloce dell'equity contro il range che punta (senza Monte Carlo). */
export function equityStimata(h, ctx) {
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
    R = lim(R, 0.6, 1.05);
    // con poco stack dietro dopo il call (SPR basso, o all-in) non ci sono più puntate che possano
    // far foldare l'eroe: l'equity si realizza quasi tutta (tutta, se il call è all-in)
    const potDopo = pot + puntata + daPagare - ctx.heroBet;
    const sprDopo = Math.max(0, stack - daPagare) / Math.max(1e-9, potDopo);
    R = 1 - (1 - R) * lim(sprDopo / 1.5, 0, 1);
  }
  const margine = eqVs * R - serve;
  const pCont = sig(margine / 0.035);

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
  if (top === 'check') {
    if (tipo === 'valore' && h.v >= 0.84) s2 += 'sei forte, ma qui conviene spesso check per nascondere la forza (slowplay) e lasciar puntare l\'avversario.';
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

function spiegaRisposta(h, ctx, info, precisa, freq) {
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
    if (top === 'allin' && ctx.stack <= 2 * (ctx.pot + ctx.daPagare)) s2 += ' Con lo stack corto rispetto al piatto il rilancio è già un all-in.';
  } else if (top === 'call') {
    s2 += h.v >= 0.84 ? 'sei molto forte: chiamare tiene dentro i bluff dell\'avversario.'
      : 'hai equity sufficiente' + eqTxt + ': chiama.';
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

  if (!veloce && sit.rangeVillain) {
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
  if (ctx.daPagare > 0 && eqVs === null) eqVs = equityStimata(h, ctx);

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

/**
 * Nuovo range {mano: peso} = peso * frequenza (media sulle combo non bloccate dal board) con
 * cui quella mano farebbe `idAzione` nella situazione `sitDiChiAgisce` (strategia veloce).
 * Il peso resta "per combo": le combo bloccate dal board non vengono contate qui.
 */
export function restringiRange(range, board, sitDiChiAgisce, idAzione) {
  const sit = { ...sitDiChiAgisce, board, rangeHero: range };
  if (!sit.strada) sit.strada = board.length === 3 ? 'flop' : board.length === 4 ? 'turn' : 'river';
  const ctx = contesto(sit);
  const azioni = azioniDisponibili(ctx);
  // l'id può non esistere con questo stack (es. bet125 diventato all-in): prendi il più simile
  const id = idEquivalente(idAzione, azioni);
  const out = {};
  for (const mano in range) {
    const w = range[mano];
    if (!(w > 0)) continue;
    const combo = comboDi(mano, board);
    if (!combo.length) continue;
    let somma = 0;
    for (const c of combo) {
      const h = analizzaMano(c, board, ctx.tex);
      const eqVs = ctx.daPagare > 0 ? equityStimata(h, ctx) : null;
      const { freq } = decidi(h, ctx, azioni, eqVs);
      let t = 0;
      for (const k in freq) t += freq[k] > 0 ? freq[k] : 0;
      somma += t > 0 ? (freq[id] || 0) / t : 0;
    }
    const nw = w * (somma / combo.length);
    if (nw > 1e-4) out[mano] = Math.round(nw * 1e5) / 1e5;
  }
  return out;
}

// per i test e l'interfaccia
export { cartaBella, valoreRango };
