// Solver a più strade testa a testa (OOP contro IP): parte dal FLOP (3 carte) o dal
// TURN (4 carte) e gioca fino al river, con le carte di turn e river come nodi di caso.
// Discounted CFR (alfa 1.5, beta 0, gamma 2) in forma vettoriale come river.js: ogni
// nodo tiene regret e somme delle strategie per TUTTE le combo di chi agisce.
//
// Niente DOM: gira in Node, nel browser e in un Web Worker.
//
// Convenzione dei valori: u = fiches a fine mano meno fiches a inizio solve (chi
// vince il piatto P senza puntate prende +P). La somma dei due u è sempre P.
// Importi in bb. `stack` = stack effettivo che resta dietro all'inizio del solve.
//
// Albero, per ogni strada: OOP parla per primo, check o puntata (frazioni del piatto
// a inizio strada, accorpate in un all-in quando lo superano; con `allin` si aggiunge
// sempre l'all-in se lo stack rimasto è ≤ 2× il piatto); di fronte a una puntata
// fold, call o rilancio (rilancio "a k volte" la puntata, fino a maxRilanci per
// strada). Due check o un call chiudono la strada; un all-in chiamato prima del river
// va a showdown sull'intero runout (equity media sulle carte che restano).
//
// Come si tiene giù il costo:
//  - showdown al river con le combo ordinate per forza e somme per carta (come river.js);
//  - carte del river RAGGRUPPATE per rango quando non cambiano i colori possibili
//    (seme con ≤ 1 carta sul board del turn): dentro un gruppo la forza di ogni mano
//    dipende solo dal rango, cambiano solo i blocchi (carte in comune). Il gruppo
//    condivide la strategia del river, ma i valori sono calcolati ESATTI sommando su
//    ogni carta del gruppo (con le correzioni per le combo che contengono le carte del
//    gruppo). La sfruttabilità invece si misura nel gioco vero, carta per carta (la
//    differenza misurata col gioco a gruppi è dell'ordine di 0.001% del piatto).
//    Si spegne con `raggruppa: false` (3-4 volte più lento al turn).
//  - sul flop, campionamento del turn (public chance sampling): a ogni iterazione si
//    aggiornano solo k carte del turn (default 7), prese a giro da una permutazione;
//    ogni sottoalbero del turn tiene il suo contatore per gli sconti del DCFR. Le misure
//    intermedie usano i gruppi, l'ultima è ESATTA (best response su tutto l'albero,
//    tutte le carte di turn e river una per una).
//  - regret e somme in Float32Array, buffer di lavoro riusati (nessuna allocazione
//    durante le iterazioni), rami a raggiungibilità zero saltati.
//  - tempoMax comprende anche la misura finale (e l'EV): il ciclo si ferma prima, in base
//    al costo misurato.
//
// Prestazioni misurate (PC, Ryzen 7 2700, Node 24, un solo thread):
//  - TURN, ~300×400 combo, turn 75% + river 75% + raise 3x: sfruttabilità ≤ 1% in ~1.5-2 s
//    sui board arcobaleno (13 gruppi di river); sui board a due colori/a coppia (fino a
//    24 gruppi) e con ~450 combo per parte servono ~40 iterazioni, ~2.5-3 s. 3-8 MB.
//  - FLOP: molto più pesante. Range pieni (716×571) con l'albero di default: 3.7 GB e
//    ~11% dopo 15 minuti; range ristretti (~520×455): 2.8 GB. Con il river senza rilanci
//    (maxRilanci: { flop: 1, turn: 1, river: 0 }) memoria e tempo calano di ~1/3 e la
//    convergenza migliora molto (21% contro 61% dopo 5 minuti). Per la notte servono
//    decine di minuti per flop, non 90 secondi.
//
// Opzioni oltre a quelle del river: maxRilanci per strada, campionamento { turn: k } o
// 'esatto', raggruppa, esatta (true | 'fine'), calcolaEV, memoriaMax (MB), log(progresso),
// dcfr { alfa, beta, gamma }, potatura (salta i rami avversari quasi irraggiungibili).
//
// Uso:
//   const sol = risolviStrade({ board: ['Ks','7d','2c','9h'], rangeOOP, rangeIP, pot: 13.75, stack: 93 });
//   strategiaPerManoStrade({ soluzione: sol, percorso: ['check'], mie: ['Ah','Kd'] })
//   → { giocatore: 'IP', azioni: [{ id, etichetta, importo }], freq: { check, bet75, ... }, ev: { ... } }
//   const estratto = estraiPrimaStrada(sol);          // JSON compatto della prima strada
//   strategiaDaEstratto(estratto, ['bet33'], ['Ah','Kd']) → { giocatore, azioni, freq }

import { codice, valutaCodici } from '../motore/valuta.js';
import { espandiRange, formattaBB, AZIONE, FOLD, SHOWDOWN, strategiaPerMano } from './river.js';

export { AZIONE, FOLD, SHOWDOWN };
export const ALLIN = 3; // all-in chiamato prima del river: showdown su tutto il runout
export const CONTINUA = 4; // la strada si chiude: si gira la carta successiva

const ALFA = 1.5;
const GAMMA = 2;
const EPS = 1e-9;

const ora = () => (globalThis.performance && globalThis.performance.now ? globalThis.performance.now() : Date.now());

const TAGLIE_DEFAULT = {
  flop: { bet: [0.33, 0.75], raise: [3] },
  turn: { bet: [0.75], raise: [3] },
  river: { bet: [0.75], raise: [3] },
  allin: true,
};

// Accetta { flop, turn, river, allin } oppure il formato del river { bet, raise, allin }
// (che allora vale per tutte le strade). Restituisce le taglie per numero di carte (3, 4, 5).
function normalizzaTaglie(taglie) {
  const t = taglie || TAGLIE_DEFAULT;
  const allinGlobale = t.allin !== undefined ? !!t.allin : true;
  const piatta = Array.isArray(t.bet) || Array.isArray(t.raise);
  const out = {};
  for (const [s, nome] of [[3, 'flop'], [4, 'turn'], [5, 'river']]) {
    const src = piatta ? t : (t[nome] || TAGLIE_DEFAULT[nome]);
    out[s] = {
      bet: (src.bet || TAGLIE_DEFAULT[nome].bet).slice(),
      raise: (src.raise || TAGLIE_DEFAULT[nome].raise).slice(),
      allin: src.allin !== undefined ? !!src.allin : allinGlobale,
    };
  }
  return out;
}

// Generatore pseudo-casuale con seme (mulberry32): il solver resta deterministico.
function generatore(seme) {
  let a = seme >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Albero di una strada
//
// strada = carte sul board (3, 4, 5); x0 = quanto ha messo ciascuno nei giri precedenti
// del solve. Nodi: { tipo, g, nA, azioni, figli, percorso, chiFolda, inv, x, off, foglia }
//  - x: per FOLD il contributo totale di chi folda; per SHOWDOWN/ALLIN/CONTINUA il
//    contributo totale (uguale) dei due giocatori.

function costruisciStrada(strada, x0, P0, stack, tg, maxRilanci) {
  const Ps = P0 + 2 * x0;
  const rimasto = stack - x0;
  const nodi = [];
  const nuovo = (n) => { nodi.push(n); return nodi.length - 1; };
  const allinAz = () => ({ id: 'allin', etichetta: `All-in ${formattaBB(rimasto)}bb`, importo: rimasto });

  function puntate() {
    const out = [];
    if (rimasto <= EPS) return out;
    let allin = tg.allin && rimasto <= 2 * Ps + EPS;
    for (const f of tg.bet) {
      const imp = f * Ps;
      if (!(imp > 0)) continue;
      if (imp >= rimasto - EPS) { allin = true; continue; }
      const perc = Math.round(f * 100);
      const id = 'bet' + perc;
      if (out.some((a) => a.id === id)) continue;
      out.push({ id, etichetta: `Punta ${perc}% (${formattaBB(imp)}bb)`, importo: imp });
    }
    if (allin) out.push(allinAz());
    return out;
  }

  function rilanci(inv) {
    const b = Math.max(inv[0], inv[1]);
    const out = [];
    let allin = tg.allin && rimasto <= 2 * (Ps + inv[0] + inv[1]) + EPS;
    for (const k of tg.raise) {
      const a = k * b;
      if (!(a > b)) continue;
      if (a >= rimasto - EPS) { allin = true; continue; }
      const id = out.length === 0 ? 'raise' : 'raise' + formattaBB(k).replace('.', '_');
      if (out.some((x) => Math.abs(x.importo - a) < 1e-9)) continue;
      out.push({ id, etichetta: `Rilancia a ${formattaBB(a)}bb`, importo: a });
    }
    if (allin) out.push(allinAz());
    return out;
  }

  function foglia(tipo, inv, percorso, chiFolda = -1) {
    return nuovo({
      tipo, g: -1, nA: 0, azioni: [], figli: [], percorso, chiFolda, inv: inv.slice(),
      x: x0 + (tipo === FOLD ? inv[chiFolda] : inv[0]), off: -1, foglia: -1,
    });
  }

  function chiudi(inv, percorso) {
    if (strada === 5) return foglia(SHOWDOWN, inv, percorso);
    return foglia(inv[0] >= rimasto - EPS ? ALLIN : CONTINUA, inv, percorso);
  }

  function nodoAzione(g, inv, ril, percorso) {
    const nodo = { tipo: AZIONE, g, nA: 0, azioni: [], figli: [], percorso, chiFolda: -1, inv: inv.slice(), x: 0, off: -1, foglia: -1 };
    const k = nuovo(nodo);
    const avv = 1 - g;
    const daPagare = inv[avv] - inv[g];
    const figlio = (az, costruisci) => {
      nodo.azioni.push(az);
      nodo.figli.push(costruisci([...percorso, az.id]));
    };
    if (daPagare <= EPS) {
      figlio({ id: 'check', etichetta: 'Check', importo: 0 }, (p) => (g === 0 ? nodoAzione(1, inv, ril, p) : chiudi(inv, p)));
      for (const az of puntate()) {
        figlio(az, (p) => { const ni = inv.slice(); ni[g] = az.importo; return nodoAzione(avv, ni, ril, p); });
      }
    } else {
      figlio({ id: 'fold', etichetta: 'Fold', importo: 0 }, (p) => foglia(FOLD, inv, p, g));
      figlio({ id: 'call', etichetta: `Call ${formattaBB(daPagare)}bb`, importo: daPagare }, (p) => {
        const ni = inv.slice(); ni[g] = inv[avv];
        return chiudi(ni, p);
      });
      if (ril < maxRilanci && inv[avv] < rimasto - EPS) {
        for (const az of rilanci(inv)) {
          figlio(az, (p) => { const ni = inv.slice(); ni[g] = az.importo; return nodoAzione(avv, ni, ril + 1, p); });
        }
      }
    }
    nodo.nA = nodo.azioni.length;
    return k;
  }

  nodoAzione(0, [0, 0], 0, []);
  return { strada, x0, Ps, rimasto, nodi, continua: [], dim: 0 };
}

// ---------------------------------------------------------------------------
// Solver

export function risolviStrade({
  board, rangeOOP, rangeIP, pot, stack,
  taglie = TAGLIE_DEFAULT,
  maxRilanci = 1, // numero, oppure per strada: { flop: 1, turn: 1, river: 0 }
  iterazioni = 300, tempoMax = 2500,
  obiettivo = 0.5, // sfruttabilità (in % del piatto) sotto cui fermarsi
  assicura, // { oop: [[c1,c2]], ip: [[c1,c2]] } combo da includere comunque
  campionamento, // { turn: k } carte del turn per iterazione (solo flop); 'esatto' = tutte
  raggruppa = true, // gruppi di carte del river equivalenti (vedi in cima)
  ogni = 10, // ogni quante iterazioni (almeno) misurare la sfruttabilità
  calcolaEV, // valori per azione nei nodi della prima strada (default: sì al turn, no al flop)
  esatta, // misure carta per carta: true sempre (default al turn), 'fine' solo l'ultima (default al flop)
  seme = 12345,
  memoriaMax = 6000, // MB: oltre si rifiuta di allocare
  dcfr, // { alfa, beta, gamma } del Discounted CFR (default 1.5, 0, 2)
  potatura = 0, // salta i rami dell'avversario con reach < potatura × reach alla radice (0 = solo quelli a zero)
  log, // funzione opzionale per i progressi: log({ iterazione, sfruttabilita, ms })
} = {}) {
  const t0 = ora();
  if (!Array.isArray(board) || (board.length !== 3 && board.length !== 4)) {
    throw new Error('risolviStrade vuole un board di 3 (flop) o 4 (turn) carte');
  }
  const P0 = +pot, S = +stack;
  if (!(P0 > 0)) throw new Error('Piatto non valido');
  if (!(S >= 0)) throw new Error('Stack non valido');
  const boardCod = board.map(codice);
  if (new Set(boardCod).size !== boardCod.length) throw new Error('Carte ripetute sul board');
  const strada0 = board.length;
  const tg = normalizzaTaglie(taglie);
  if (calcolaEV === undefined) calcolaEV = strada0 === 4;
  if (esatta === undefined) esatta = strada0 === 4 ? true : 'fine';
  let perCarta = true; // best response carta per carta (vedi misuraCon)

  const G = [
    espandiRange(rangeOOP, board, boardCod, assicura && assicura.oop),
    espandiRange(rangeIP, board, boardCod, assicura && assicura.ip),
  ];
  if (!G[0].n || !G[1].n) throw new Error('Un range è vuoto dopo aver tolto le carte del board');
  for (let p = 0; p < 2; p++) {
    const a = G[p], b = G[1 - p];
    const mappa = new Map();
    for (let j = 0; j < b.n; j++) mappa.set(b.c1[j] * 52 + b.c2[j], j);
    a.uguale = new Int32Array(a.n);
    for (let i = 0; i < a.n; i++) {
      const j = mappa.get(a.c1[i] * 52 + a.c2[i]);
      a.uguale[i] = j === undefined ? -1 : j;
    }
    // combo che contengono ciascuna carta
    const liste = Array.from({ length: 52 }, () => []);
    for (let i = 0; i < a.n; i++) { liste[a.c1[i]].push(i); liste[a.c2[i]].push(i); }
    a.perCarta = liste.map((l) => Int32Array.from(l));
  }
  const n0 = G[0].n, n1 = G[1].n, N = Math.max(n0, n1);
  const sogliaPotatura = G.map((g) => potatura * g.peso.reduce((s, w) => s + w, 0));
  let byteDescrittori = 0;

  // --- Template delle strade (uno per strada e per contributo a inizio strada)
  const templates = new Map();
  let maxA = 1;
  function template(strada, x0) {
    const chiave = strada + '|' + x0.toFixed(6);
    let t = templates.get(chiave);
    if (t) return t;
    const nomeStrada = strada === 3 ? 'flop' : strada === 4 ? 'turn' : 'river';
    const mr = typeof maxRilanci === 'object' && maxRilanci
      ? (maxRilanci[nomeStrada] !== undefined ? maxRilanci[nomeStrada] : 1) : maxRilanci;
    t = costruisciStrada(strada, x0, P0, S, tg[strada], mr);
    for (const nodo of t.nodi) {
      if (nodo.tipo === AZIONE) {
        nodo.off = t.dim;
        t.dim += nodo.nA * G[nodo.g].n;
        if (nodo.nA > maxA) maxA = nodo.nA;
      } else if (nodo.tipo === CONTINUA) {
        nodo.foglia = t.continua.length;
        t.continua.push(nodo);
      }
    }
    templates.set(chiave, t);
    return t;
  }

  // --- Memoria: si creano prima tutte le istanze, poi si alloca a blocchi (al massimo
  // 32M float = 128 MB l'uno) e si danno a ciascuna le sue viste R e Sm.
  const tutteIstanze = [];
  let byteIstanze = 0, nIstanze = 0;
  function allocaTutto() {
    const MAX = 1 << 25;
    let totale = 0;
    for (const ist of tutteIstanze) totale += 2 * ist.tpl.dim;
    const mb = (4 * totale) / 1048576;
    if (mb > memoriaMax) {
      throw new Error(`Albero troppo grande: servirebbero ${mb.toFixed(0)} MB (limite memoriaMax ${memoriaMax} MB)`);
    }
    let blocco = null, usato = 0, restano = totale;
    const vista = (k) => {
      if (!blocco || usato + k > blocco.length) {
        const dim = Math.max(k, Math.min(MAX, restano));
        blocco = new Float32Array(dim); usato = 0;
        byteIstanze += 4 * dim;
      }
      const v = blocco.subarray(usato, usato + k);
      usato += k; restano -= k;
      return v;
    };
    for (const ist of tutteIstanze) { ist.R = vista(ist.tpl.dim); ist.Sm = vista(ist.tpl.dim); }
  }

  // --- Contesto di un board di 4 carte: gruppi di carte del river con i descrittori
  // D = { carte, k, A: [Uint8Array], cnt: [Uint8Array], forza: [Int32Array], ordine: [Int32Array], sp: [Int32Array] }
  //   A[i]   = carte del gruppo non contenute nella combo i (0 se la combo è morta)
  //   cnt[j] = carte del gruppo contenute nella combo j
  //   sp     = combo con cnt > 0, in ordine di forza
  const sette = new Int32Array(7);
  function descrittore(b4, morte, carte) {
    const k = carte.length;
    const D = { carte, k, A: [], cnt: [], forza: [], ordine: [], sp: [] };
    for (let i = 0; i < 4; i++) sette[i] = b4[i];
    for (let p = 0; p < 2; p++) {
      const g = G[p], n = g.n;
      const A = new Uint8Array(n), cnt = new Uint8Array(n), forza = new Int32Array(n);
      for (let i = 0; i < n; i++) {
        const c1 = g.c1[i], c2 = g.c2[i];
        if (morte[c1] || morte[c2]) { forza[i] = -1; continue; }
        let dentro = 0, rep = -1;
        for (const c of carte) { if (c === c1 || c === c2) dentro++; else if (rep < 0) rep = c; }
        A[i] = k - dentro; cnt[i] = dentro;
        if (rep < 0) { forza[i] = -1; continue; }
        sette[4] = rep; sette[5] = c1; sette[6] = c2;
        forza[i] = valutaCodici(sette, 7);
      }
      const ordine = Int32Array.from({ length: n }, (_, i) => i).sort((a, b) => forza[a] - forza[b]);
      const sp = [];
      for (let q = 0; q < n; q++) if (cnt[ordine[q]] > 0) sp.push(ordine[q]);
      D.A.push(A); D.cnt.push(cnt); D.forza.push(forza); D.ordine.push(ordine); D.sp.push(Int32Array.from(sp));
      byteDescrittori += n * 10 + sp.length * 4;
    }
    return D;
  }
  // Descrittore di una sola carta c di un gruppo D (stessa forza e stesso ordine).
  function singolo(D, c) {
    if (D.k === 1) return D;
    const S1 = { carte: [c], k: 1, A: [], cnt: [], forza: D.forza, ordine: D.ordine, sp: [] };
    for (let p = 0; p < 2; p++) {
      const g = G[p], n = g.n, A0 = D.A[p];
      const A = new Uint8Array(n), cnt = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        const dentro = g.c1[i] === c || g.c2[i] === c ? 1 : 0;
        cnt[i] = dentro;
        // combo morta (A0 = 0 e cnt 0 nel gruppo) resta morta
        A[i] = (A0[i] === 0 && D.cnt[p][i] === 0) ? 0 : 1 - dentro;
      }
      const ord = D.ordine[p], sp = [];
      for (let q = 0; q < n; q++) if (cnt[ord[q]]) sp.push(ord[q]);
      S1.A.push(A); S1.cnt.push(cnt); S1.sp.push(Int32Array.from(sp));
      byteDescrittori += n * 2 + sp.length * 4;
    }
    return S1;
  }

  function contestoTurn(b4, sconti, cartaTurn) {
    const morte = new Uint8Array(52);
    for (const c of b4) morte[c] = 1;
    const semi = [0, 0, 0, 0];
    for (const c of b4) semi[c & 3]++;
    const gruppiCarte = [];
    for (let r = 0; r < 13; r++) {
      const comuni = [];
      for (let s = 0; s < 4; s++) {
        const c = r * 4 + s;
        if (morte[c]) continue;
        if (raggruppa && semi[s] <= 1) comuni.push(c);
        else gruppiCarte.push([c]);
      }
      if (comuni.length) gruppiCarte.push(comuni);
    }
    const ctx = { b4, morte, sconti, cartaTurn, gruppi: [], liv: [], singoli: null };
    for (const carte of gruppiCarte) {
      const D = descrittore(b4, morte, carte);
      ctx.gruppi.push(D);
      ctx.liv.push({ strada: 5, D, sconti, gi: ctx.gruppi.length - 1 });
    }
    return ctx;
  }
  // Livelli carta per carta (per la best response esatta): costruiti la prima volta che servono.
  function singoliDi(ctx) {
    if (ctx.singoli) return ctx.singoli;
    const out = [];
    ctx.gruppi.forEach((D, gi) => {
      for (const c of D.carte) out.push({ strada: 5, D: singolo(D, c), sconti: ctx.sconti, gi });
    });
    ctx.singoli = out;
    return out;
  }

  // --- Sconti del DCFR (per contatore di visite)
  const nuoviSconti = () => ({ pos: 0, neg: 0, media: 0, visite: 0 });
  const alfa = dcfr && dcfr.alfa !== undefined ? dcfr.alfa : ALFA;
  const beta = dcfr && dcfr.beta !== undefined ? dcfr.beta : 0;
  const gamma = dcfr && dcfr.gamma !== undefined ? dcfr.gamma : GAMMA;
  function aggiornaSconti(sc) {
    const t = ++sc.visite;
    const tp = Math.pow(t - 1, alfa);
    sc.pos = tp / (tp + 1);
    const tn = Math.pow(t - 1, beta);
    sc.neg = t > 1 ? tn / (tn + 1) : 0;
    sc.media = Math.pow((t - 1) / t, gamma);
  }
  const scontiGlobali = nuoviSconti();

  // --- Istanze: un template con la sua memoria e i figli per ogni esito del caso
  function istanza(strada, x0, ctx4) {
    const tpl = template(strada, x0);
    const ist = { tpl, R: null, Sm: null, figli: null };
    tutteIstanze.push(ist);
    nIstanze++;
    if (strada === 4) {
      ist.figli = tpl.continua.map((nodo) => ctx4.gruppi.map(() => istanza(5, nodo.x, null)));
    } else if (strada === 3) {
      ist.figli = tpl.continua.map((nodo) => {
        const arr = new Array(52).fill(null);
        for (const t of turni) arr[t] = istanza(4, nodo.x, contesti4[t].ctx4);
        return arr;
      });
    }
    return ist;
  }

  let livRadice, turni = [], contesti4 = null;
  if (strada0 === 4) {
    const ctx4 = contestoTurn(boardCod, scontiGlobali, -1);
    livRadice = { strada: 4, ctx4, sconti: scontiGlobali, prima: true };
  } else {
    const morte3 = new Uint8Array(52);
    for (const c of boardCod) morte3[c] = 1;
    contesti4 = new Array(52).fill(null);
    for (let c = 0; c < 52; c++) {
      if (morte3[c]) continue;
      turni.push(c);
      const sc = nuoviSconti();
      contesti4[c] = { strada: 4, ctx4: contestoTurn([...boardCod, c], sc, c), sconti: sc, prima: false };
    }
    livRadice = { strada: 3, sconti: scontiGlobali, prima: true };
  }
  const radice = istanza(strada0, 0, livRadice.ctx4);
  const tplRadice = radice.tpl;
  allocaTutto();
  tutteIstanze.length = 0;

  // Campionamento del turn (solo flop)
  let kTurn = turni.length;
  if (strada0 === 3 && campionamento !== 'esatto') {
    const k = campionamento == null ? 7 : typeof campionamento === 'number' ? campionamento : campionamento.turn;
    if (k > 0) kTurn = Math.min(turni.length, Math.round(k));
  }
  const rng = generatore(seme);
  const giro = turni.slice();
  let posGiro = giro.length;
  let campione = turni;
  function scegliCampione() {
    if (kTurn >= turni.length) return turni;
    const out = [];
    while (out.length < kTurn) {
      if (posGiro >= giro.length) {
        for (let i = giro.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = giro[i]; giro[i] = giro[j]; giro[j] = t; }
        posGiro = 0;
      }
      out.push(giro[posGiro++]);
    }
    return out;
  }

  // --- Buffer di lavoro
  const pila = [];
  let cima = 0;
  const prendi = () => { if (cima === pila.length) pila.push(new Float64Array(N)); return pila[cima++]; };
  const pilaS = [];
  let cimaS = 0;
  const prendiS = () => { if (cimaS === pilaS.length) pilaS.push(new Float64Array(N * maxA)); return pilaS[cimaS++]; };
  const TOT = new Float64Array(N), TOT2 = new Float64Array(N);
  const SC = new Float64Array(52), SCc = new Float64Array(52);
  const SL = new Float64Array(52), SLE = new Float64Array(52), SLc = new Float64Array(52), SLEc = new Float64Array(52);

  function regretMatching(R, off, n, nA, st) {
    for (let i = 0; i < n; i++) TOT[i] = 0;
    for (let a = 0; a < nA; a++) {
      const b = off + a * n;
      for (let i = 0; i < n; i++) { const v = R[b + i]; if (v > 0) TOT[i] += v; }
    }
    const u = 1 / nA;
    for (let a = 0; a < nA; a++) {
      const b = off + a * n, s = a * n;
      for (let i = 0; i < n; i++) {
        const t = TOT[i];
        if (t > 0) { const v = R[b + i]; st[s + i] = v > 0 ? v / t : 0; } else st[s + i] = u;
      }
    }
  }

  // Strategia media normalizzata (se una combo non ha somme, la corrente).
  function strategiaMedia(ist, nodo, st) {
    const n = G[nodo.g].n, nA = nodo.nA, off = nodo.off, Sm = ist.Sm;
    regretMatching(ist.R, off, n, nA, st);
    for (let i = 0; i < n; i++) TOT2[i] = 0;
    for (let a = 0; a < nA; a++) { const b = off + a * n; for (let i = 0; i < n; i++) TOT2[i] += Sm[b + i]; }
    for (let a = 0; a < nA; a++) {
      const b = off + a * n, s = a * n;
      for (let i = 0; i < n; i++) { const t = TOT2[i]; if (t > 0) st[s + i] = Sm[b + i] / t; }
    }
  }

  // out[i] = somma dei reach avversari compatibili con la combo i di p (board di partenza).
  function massaCompatibile(p, r, out) {
    const a = G[p], b = G[1 - p];
    SC.fill(0);
    let tot = 0;
    const b1 = b.c1, b2 = b.c2;
    for (let j = 0; j < b.n; j++) { const x = r[j]; tot += x; SC[b1[j]] += x; SC[b2[j]] += x; }
    const a1 = a.c1, a2 = a.c2, ug = a.uguale;
    for (let i = 0; i < a.n; i++) {
      let v = tot - SC[a1[i]] - SC[a2[i]];
      const u = ug[i];
      if (u >= 0) v += r[u];
      out[i] = v;
    }
  }

  // Fold al river su un gruppo: out[i] = pay * Σ_{carte del gruppo} massa compatibile.
  function foldGruppo(D, p, r, out, pay) {
    const q = 1 - p, a = G[p], b = G[q];
    const b1 = b.c1, b2 = b.c2, cq = D.cnt[q], sp = D.sp[q], A = D.A[p];
    SC.fill(0); SCc.fill(0);
    let tot = 0, totc = 0;
    for (let j = 0; j < b.n; j++) { const x = r[j]; tot += x; SC[b1[j]] += x; SC[b2[j]] += x; }
    for (let s = 0; s < sp.length; s++) { const j = sp[s], y = r[j] * cq[j]; totc += y; SCc[b1[j]] += y; SCc[b2[j]] += y; }
    const a1 = a.c1, a2 = a.c2, ug = a.uguale;
    for (let i = 0; i < a.n; i++) {
      const c1 = a1[i], c2 = a2[i], u = ug[i];
      let M = tot - SC[c1] - SC[c2], Mc = totc - SCc[c1] - SCc[c2];
      if (u >= 0) { M += r[u]; Mc += r[u] * cq[u]; }
      out[i] = pay * (A[i] * M - Mc);
    }
  }

  // Showdown al river su un gruppo con contributo x di ciascuno. Se somma, aggiunge a out.
  // Le combo avversarie a reach zero si saltano: prima si filtrano (in ordine di forza)
  // in IDX/FQ/RQ, poi le somme scorrono solo su quelle.
  const IDX = new Int32Array(N), FQ = new Int32Array(N), RQ = new Float64Array(N);
  const IDXc = new Int32Array(N), FQc = new Int32Array(N), RQc = new Float64Array(N);
  function showdownGruppo(D, p, r, out, x, somma) {
    const q = 1 - p, a = G[p], b = G[q];
    const np = a.n, nq = b.n;
    const a1 = a.c1, a2 = a.c2, ug = a.uguale, b1 = b.c1, b2 = b.c2;
    const A = D.A[p], cq = D.cnt[q], fp = D.forza[p], fq = D.forza[q], op = D.ordine[p], oq = D.ordine[q];
    const sp = D.sp[q];
    const h = x + P0 / 2, m2 = P0 / 2;
    // avversari con reach > 0, in ordine di forza
    let nz = 0, tot = 0;
    SC.fill(0);
    for (let k = 0; k < nq; k++) {
      const j = oq[k], y = r[j];
      if (y === 0) continue;
      IDX[nz] = j; FQ[nz] = fq[j]; RQ[nz] = y; nz++;
      tot += y; SC[b1[j]] += y; SC[b2[j]] += y;
    }
    let nc = 0, totc = 0;
    for (let k = 0; k < sp.length; k++) {
      const j = sp[k], y = r[j] * cq[j];
      if (y === 0) continue;
      if (nc === 0) SCc.fill(0);
      IDXc[nc] = j; FQc[nc] = fq[j]; RQc[nc] = y; nc++;
      totc += y; SCc[b1[j]] += y; SCc[b2[j]] += y;
    }
    if (nz === 0) {
      if (!somma) for (let i = 0; i < np; i++) out[i] = 0;
      return;
    }
    SL.fill(0); SLE.fill(0);
    let sL = 0, sLE = 0, k1 = 0, k2 = 0;
    if (nc === 0) {
      for (let t = 0; t < np; t++) {
        const i = op[t], Ai = A[i];
        if (Ai === 0) { if (!somma) out[i] = 0; continue; }
        const s = fp[i];
        while (k1 < nz && FQ[k1] < s) { const j = IDX[k1], y = RQ[k1]; sL += y; SL[b1[j]] += y; SL[b2[j]] += y; k1++; }
        while (k2 < nz && FQ[k2] <= s) { const j = IDX[k2], y = RQ[k2]; sLE += y; SLE[b1[j]] += y; SLE[b2[j]] += y; k2++; }
        const c1 = a1[i], c2 = a2[i], u = ug[i];
        const ru = u >= 0 ? r[u] : 0;
        const M = tot - SC[c1] - SC[c2] + ru;
        const D1 = sL - SL[c1] - SL[c2] + sLE - SLE[c1] - SLE[c2] + ru - M;
        const v = Ai * (h * D1 + m2 * M);
        if (somma) out[i] += v; else out[i] = v;
      }
      return;
    }
    SLc.fill(0); SLEc.fill(0);
    let cL = 0, cLE = 0, h1 = 0, h2 = 0;
    for (let t = 0; t < np; t++) {
      const i = op[t], s = fp[i];
      while (k1 < nz && FQ[k1] < s) { const j = IDX[k1], y = RQ[k1]; sL += y; SL[b1[j]] += y; SL[b2[j]] += y; k1++; }
      while (k2 < nz && FQ[k2] <= s) { const j = IDX[k2], y = RQ[k2]; sLE += y; SLE[b1[j]] += y; SLE[b2[j]] += y; k2++; }
      while (h1 < nc && FQc[h1] < s) { const j = IDXc[h1], y = RQc[h1]; cL += y; SLc[b1[j]] += y; SLc[b2[j]] += y; h1++; }
      while (h2 < nc && FQc[h2] <= s) { const j = IDXc[h2], y = RQc[h2]; cLE += y; SLEc[b1[j]] += y; SLEc[b2[j]] += y; h2++; }
      const c1 = a1[i], c2 = a2[i], u = ug[i];
      let ru = 0, ruc = 0;
      if (u >= 0) { ru = r[u]; ruc = ru * cq[u]; }
      const M = tot - SC[c1] - SC[c2] + ru;
      const L = sL - SL[c1] - SL[c2];
      const LE = sLE - SLE[c1] - SLE[c2] + ru;
      const Mc = totc - SCc[c1] - SCc[c2] + ruc;
      const Lc = cL - SLc[c1] - SLc[c2];
      const LEc = cLE - SLEc[c1] - SLEc[c2] + ruc;
      const v = A[i] * (h * (L + LE - M) + m2 * M) - (h * (Lc + LEc - Mc) + m2 * Mc);
      if (somma) out[i] += v; else out[i] = v;
    }
  }

  // All-in chiamato su un board di 4 carte: media su tutte le carte del river.
  function allinTurn(ctx4, p, r, out, x) {
    const np = G[p].n;
    for (let i = 0; i < np; i++) out[i] = 0;
    for (const D of ctx4.gruppi) showdownGruppo(D, p, r, out, x, true);
    for (let i = 0; i < np; i++) out[i] *= 1 / 44;
  }

  function maschera(v, lista) { for (let k = 0; k < lista.length; k++) v[lista[k]] = 0; }

  // Copia r in rt azzerando le combo di q che contengono la carta t; restituisce la massa.
  function reachSenza(r, rt, q, t) {
    const nq = G[q].n;
    for (let j = 0; j < nq; j++) rt[j] = r[j];
    maschera(rt, G[q].perCarta[t]);
    let s = 0;
    for (let j = 0; j < nq; j++) s += rt[j];
    return s;
  }

  // modo: 0 = CFR, 1 = best response di p, 2 = valori con le strategie medie
  function terminale(ist, nodo, p, r, out, liv, modo) {
    const np = G[p].n, q = 1 - p;
    switch (nodo.tipo) {
      case FOLD: {
        const pay = nodo.chiFolda === p ? -nodo.x : P0 + nodo.x;
        if (liv.strada === 5) foldGruppo(liv.D, p, r, out, pay);
        else { massaCompatibile(p, r, out); for (let i = 0; i < np; i++) out[i] *= pay; }
        return;
      }
      case SHOWDOWN:
        showdownGruppo(liv.D, p, r, out, nodo.x, false);
        return;
      case ALLIN: {
        if (liv.strada === 4) { allinTurn(liv.ctx4, p, r, out, nodo.x); return; }
        // all-in sul flop: tutti i turn, tutti i river
        for (let i = 0; i < np; i++) out[i] = 0;
        const rt = prendi(), vb = prendi();
        for (const t of turni) {
          if (reachSenza(r, rt, q, t) <= 0) continue;
          allinTurn(contesti4[t].ctx4, p, rt, vb, nodo.x);
          maschera(vb, G[p].perCarta[t]);
          for (let i = 0; i < np; i++) out[i] += vb[i];
        }
        for (let i = 0; i < np; i++) out[i] *= 1 / 45;
        cima -= 2;
        return;
      }
      case CONTINUA: {
        const figli = ist.figli[nodo.foglia];
        for (let i = 0; i < np; i++) out[i] = 0;
        if (liv.strada === 4) {
          const vb = prendi();
          const lista = modo === 1 && perCarta ? singoliDi(liv.ctx4) : liv.ctx4.liv;
          for (let e = 0; e < lista.length; e++) {
            const l5 = lista[e];
            if (modo === 0) cfr(figli[l5.gi], 0, p, r, vb, l5);
            else valuta(figli[l5.gi], 0, p, r, vb, l5, modo);
            for (let i = 0; i < np; i++) out[i] += vb[i];
          }
          for (let i = 0; i < np; i++) out[i] *= 1 / 44;
          cima--;
        } else {
          const rt = prendi(), vb = prendi();
          const lista = modo === 0 ? campione : turni;
          const scala = (turni.length / lista.length) / 45;
          for (const t of lista) {
            if (reachSenza(r, rt, q, t) <= 0) continue;
            if (modo === 0) cfr(figli[t], 0, p, rt, vb, contesti4[t]);
            else valuta(figli[t], 0, p, rt, vb, contesti4[t], modo);
            maschera(vb, G[p].perCarta[t]);
            for (let i = 0; i < np; i++) out[i] += vb[i];
          }
          for (let i = 0; i < np; i++) out[i] *= scala;
          cima -= 2;
        }
        return;
      }
    }
  }

  // Una visita CFR per il giocatore p; r = reach dell'avversario; out = valori
  // controfattuali delle combo di p.
  function cfr(ist, k, p, r, out, liv) {
    const nodo = ist.tpl.nodi[k];
    if (nodo.tipo !== AZIONE) { terminale(ist, nodo, p, r, out, liv, 0); return; }
    const g = nodo.g, nA = nodo.nA, figli = nodo.figli, off = nodo.off;
    const R = ist.R, ng = G[g].n, np = G[p].n;
    const st = prendiS();
    regretMatching(R, off, ng, nA, st);
    if (g === p) {
      const base = cima;
      for (let a = 0; a < nA; a++) cfr(ist, figli[a], p, r, prendi(), liv);
      for (let i = 0; i < np; i++) out[i] = 0;
      for (let a = 0; a < nA; a++) {
        const va = pila[base + a], s = a * np;
        for (let i = 0; i < np; i++) out[i] += st[s + i] * va[i];
      }
      const sp = liv.sconti.pos, sn = liv.sconti.neg;
      for (let a = 0; a < nA; a++) {
        const va = pila[base + a], b = off + a * np;
        for (let i = 0; i < np; i++) {
          let x = R[b + i];
          x = x > 0 ? x * sp : x * sn;
          R[b + i] = x + va[i] - out[i];
        }
      }
      cima = base;
    } else {
      const Sm = ist.Sm, sm = liv.sconti.media;
      for (let i = 0; i < np; i++) out[i] = 0;
      const fr = prendi(), vb = prendi();
      for (let a = 0; a < nA; a++) {
        const s = a * ng, b = off + s;
        let tot = 0;
        for (let j = 0; j < ng; j++) {
          const y = r[j] * st[s + j];
          fr[j] = y; tot += y;
          Sm[b + j] = Sm[b + j] * sm + y;
        }
        if (tot <= sogliaPotatura[g]) continue;
        cfr(ist, figli[a], p, fr, vb, liv);
        for (let i = 0; i < np; i++) out[i] += vb[i];
      }
      cima -= 2;
    }
    cimaS--;
  }

  // Valori con le strategie medie: modo 1 = p gioca la best response, modo 2 = tutti la
  // media (e nei nodi di p della prima strada si salvano i valori per azione in bb).
  function valuta(ist, k, p, r, out, liv, modo) {
    const nodo = ist.tpl.nodi[k];
    if (nodo.tipo !== AZIONE) { terminale(ist, nodo, p, r, out, liv, modo); return; }
    const g = nodo.g, nA = nodo.nA, figli = nodo.figli;
    const ng = G[g].n, np = G[p].n;
    if (g === p) {
      const base = cima;
      for (let a = 0; a < nA; a++) valuta(ist, figli[a], p, r, prendi(), liv, modo);
      if (modo === 1) {
        const v0 = pila[base];
        for (let i = 0; i < np; i++) out[i] = v0[i];
        for (let a = 1; a < nA; a++) {
          const va = pila[base + a];
          for (let i = 0; i < np; i++) if (va[i] > out[i]) out[i] = va[i];
        }
      } else {
        const st = prendiS();
        strategiaMedia(ist, nodo, st);
        for (let i = 0; i < np; i++) out[i] = 0;
        for (let a = 0; a < nA; a++) {
          const va = pila[base + a], s = a * np;
          for (let i = 0; i < np; i++) out[i] += st[s + i] * va[i];
        }
        cimaS--;
        if (liv.prima) {
          const massa = prendi();
          massaCompatibile(p, r, massa);
          const ev = new Float32Array(nA * np);
          for (let a = 0; a < nA; a++) {
            const va = pila[base + a];
            for (let i = 0; i < np; i++) ev[a * np + i] = massa[i] > 1e-12 ? va[i] / massa[i] : NaN;
          }
          nodo.ev = ev;
        }
      }
      cima = base;
    } else {
      const st = prendiS();
      strategiaMedia(ist, nodo, st);
      for (let i = 0; i < np; i++) out[i] = 0;
      const fr = prendi(), vb = prendi();
      for (let a = 0; a < nA; a++) {
        const s = a * ng;
        let tot = 0;
        for (let j = 0; j < ng; j++) { const y = r[j] * st[s + j]; fr[j] = y; tot += y; }
        if (tot <= 0) continue;
        valuta(ist, figli[a], p, fr, vb, liv, modo);
        for (let i = 0; i < np; i++) out[i] += vb[i];
      }
      cima -= 2;
      cimaS--;
    }
  }

  // Normalizzazione dei valori: massa totale delle coppie di combo compatibili.
  const massa0 = new Float64Array(n0);
  massaCompatibile(0, G[1].peso, massa0);
  let W = 0;
  for (let i = 0; i < n0; i++) W += G[0].peso[i] * massa0[i];
  if (!(W > 0)) throw new Error('Nessuna coppia di mani compatibile fra i due range');
  function valoreAtteso(p, v) {
    let s = 0;
    const w = G[p].peso;
    for (let i = 0; i < w.length; i++) s += w[i] * v[i];
    return s / W;
  }

  const out0 = new Float64Array(N), out1 = new Float64Array(N);
  function misuraSfruttabilita() {
    valuta(radice, 0, 0, G[1].peso, out0, livRadice, 1);
    const br0 = valoreAtteso(0, out0);
    valuta(radice, 0, 1, G[0].peso, out1, livRadice, 1);
    const br1 = valoreAtteso(1, out1);
    return { sfr: Math.max(0, (br0 + br1 - P0) / 2 / P0 * 100), br0, br1 };
  }

  // Misura "veloce" (gruppi di carte del river, cioè nel gioco astratto) o esatta (carta per carta).
  function misuraCon(esattaOra) {
    perCarta = esattaOra;
    const tm = ora();
    const m = misuraSfruttabilita();
    m.ms = ora() - tm;
    m.esatta = esattaOra || !raggruppa;
    return m;
  }
  const esattaSempre = esatta === true || !raggruppa;

  const tPronto = ora();
  // la prima misura dopo 2×ogni iterazioni: prima la sfruttabilità è sempre alta
  let t = 0, misura = null, misuratoA = -1, prossima = Math.min(2 * ogni, iterazioni);
  let msMisure = 0, msIter = 0;
  // Stima del costo di ciò che resta da fare dopo l'ultima iterazione (misura finale
  // esatta ed EV), per stare dentro tempoMax. Prima di ogni misura: dal costo di
  // un'iterazione riportato a un giro completo sulle carte del turn.
  let costoMisura = -1, costoMisuraEsatta = -1;
  function stimaFine() {
    const perIter = msIter / Math.max(1, t);
    const giro = perIter * (turni.length && kTurn < turni.length ? turni.length / kTurn : 1);
    const esattaFinale = costoMisuraEsatta >= 0 ? costoMisuraEsatta
      : costoMisura >= 0 ? costoMisura * (esattaSempre ? 1 : 2.2) : giro * (raggruppa ? 2.5 : 1.2);
    const evStima = calcolaEV ? (costoMisura >= 0 && !esattaSempre ? costoMisura * 1.2 : giro * 1.2) : 0;
    return esattaFinale + evStima;
  }
  while (t < iterazioni) {
    t++;
    const ti = ora();
    aggiornaSconti(scontiGlobali);
    if (strada0 === 3) {
      campione = scegliCampione();
      for (const c of campione) aggiornaSconti(contesti4[c].sconti);
    }
    cfr(radice, 0, 0, G[1].peso, out0, livRadice);
    cfr(radice, 0, 1, G[0].peso, out1, livRadice);
    msIter += ora() - ti;
    // se un'altra iterazione non ci starebbe più, niente misura intermedia: si va alla finale
    if (ora() - t0 + stimaFine() + msIter / t > tempoMax) break;
    // sul flop la prima misura aspetta almeno un quarto del tempo (costa quanto molte iterazioni)
    const presto = strada0 === 3 && misuratoA < 0 && msIter < 0.25 * tempoMax;
    // e niente misura intermedia se poi non resterebbe tempo per iterare ancora
    const giro = (msIter / t) * (turni.length && kTurn < turni.length ? turni.length / kTurn : 1);
    const costoIntermedia = costoMisura >= 0 ? costoMisura : giro * (esattaSempre ? 2.5 : 1.1);
    const sta = ora() - t0 + costoIntermedia + stimaFine() + 2 * (msIter / t) <= tempoMax;
    if ((t >= prossima && !presto && sta) || t === iterazioni) {
      misura = misuraCon(esattaSempre); misuratoA = t;
      const costo = misura.ms;
      msMisure += costo;
      costoMisura = costo;
      if (misura.esatta) costoMisuraEsatta = costo;
      if (log) log({ iterazione: t, sfruttabilita: misura.sfr, esatta: misura.esatta, ms: ora() - t0 });
      if (misura.sfr < obiettivo) break;
      // la prossima misura quando le iterazioni hanno speso almeno 4 volte il costo della misura
      const perIter = msIter / t;
      prossima = t + Math.max(ogni, Math.ceil((4 * costo) / Math.max(perIter, 1e-3)));
    }
    if (ora() - t0 + stimaFine() > tempoMax) break;
  }
  if (misuratoA !== t || !misura.esatta) {
    misura = misuraCon(true);
    msMisure += misura.ms;
    if (log) log({ iterazione: t, sfruttabilita: misura.sfr, esatta: true, ms: ora() - t0 });
  }

  // Valori attesi con le strategie medie (e valori per azione nei nodi della prima strada).
  let ev0 = null, ev1 = null;
  if (calcolaEV) {
    valuta(radice, 0, 0, G[1].peso, out0, livRadice, 2);
    ev0 = valoreAtteso(0, out0);
    valuta(radice, 0, 1, G[0].peso, out1, livRadice, 2);
    ev1 = valoreAtteso(1, out1);
  }

  // Dati serializzabili della prima strada (stesso formato di river.js: strategiaPerMano li legge).
  const stTmp = new Float64Array(N * maxA);
  const nodiDati = tplRadice.nodi.map((n) => {
    let media = null;
    if (n.tipo === AZIONE) {
      strategiaMedia(radice, n, stTmp);
      media = Float32Array.from(stTmp.subarray(0, n.nA * G[n.g].n));
    }
    return {
      tipo: n.tipo, giocatore: n.g, percorso: n.percorso,
      azioni: n.azioni.map((a) => ({ ...a })),
      figli: n.figli.slice(), inv: n.inv, chiFolda: n.chiFolda,
      media, ev: n.tipo === AZIONE && n.ev ? n.ev : null,
    };
  });

  const ms = ora() - t0;
  const memoria = {
    MB: (byteIstanze + byteDescrittori + pila.length * N * 8 + pilaS.length * N * maxA * 8) / 1048576,
    istanze: nIstanze,
    template: templates.size,
  };
  const dati = {
    board: board.slice(), pot: P0, stack: S, strada: strada0 === 3 ? 'flop' : 'turn',
    combo: [G[0].carte, G[1].carte],
    pesi: [Array.from(G[0].peso), Array.from(G[1].peso)],
    nodi: nodiDati,
    sfruttabilita: misura.sfr,
    valori: { OOP: ev0, IP: ev1 },
    iterazioniFatte: t,
    ms,
    taglie: tg, maxRilanci,
  };
  return {
    dati,
    albero: dati.nodi,
    radice: dati.nodi[0],
    sfruttabilita: misura.sfr,
    valori: { OOP: ev0, IP: ev1 },
    iterazioniFatte: t,
    ms,
    tempi: { preparazione: tPronto - t0, iterazioni: msIter, misure: msMisure },
    memoria,
    campionamento: { turn: kTurn, raggruppa },
    combo: { OOP: G[0].carte, IP: G[1].carte },
    strategia(nodo, comboOMano) {
      const percorso = Array.isArray(nodo) ? nodo : (nodo && nodo.percorso) || [];
      return strategiaPerMano({ soluzione: dati, percorso, mie: comboOMano });
    },
  };
}

// ---------------------------------------------------------------------------
// Lettura della soluzione

// Come strategiaPerMano del river, solo per i nodi della prima strada.
export function strategiaPerManoStrade({ soluzione, percorso = [], mie }) {
  return strategiaPerMano({ soluzione: soluzione.dati || soluzione, percorso, mie });
}

const ORDINE_RANGHI = '23456789TJQKA', ORDINE_SEMI = 'shdc';
const codiceCarta = (c) => ORDINE_RANGHI.indexOf(c[0]) * 4 + ORDINE_SEMI.indexOf(c[1]);
// Chiave di una combo: carta più alta per prima ('AhKh').
function chiaveCombo(a, b) {
  return codiceCarta(a) > codiceCarta(b) ? a + b : b + a;
}
const arrotonda3 = (x) => Math.round(x * 1000) / 1000;

// Strategia media di tutti i nodi decisionali della prima strada, per ogni combo che
// arriva al nodo con peso non trascurabile. Oggetto piccolo e serializzabile in JSON.
export function estraiPrimaStrada(soluzione, { sogliaPeso = 1e-3 } = {}) {
  const d = soluzione.dati || soluzione;
  const nodi = {};
  // peso con cui ogni combo di ciascun giocatore arriva al nodo
  function visita(k, reach) {
    const nodo = d.nodi[k];
    if (nodo.tipo !== AZIONE) return;
    const g = nodo.giocatore, lista = d.combo[g], n = lista.length, nA = nodo.azioni.length;
    const freq = {};
    for (let i = 0; i < n; i++) {
      if (!(reach[g][i] > sogliaPeso)) continue;
      const f = new Array(nA);
      for (let a = 0; a < nA; a++) f[a] = arrotonda3(nodo.media[a * n + i]);
      freq[chiaveCombo(lista[i][0], lista[i][1])] = f;
    }
    nodi[nodo.percorso.join(',')] = {
      giocatore: g === 0 ? 'OOP' : 'IP',
      azioni: nodo.azioni.map((a) => a.id),
      etichette: nodo.azioni.map((a) => a.etichetta),
      importi: nodo.azioni.map((a) => Math.round(a.importo * 100) / 100),
      freq,
    };
    for (let a = 0; a < nA; a++) {
      const nr = [reach[0], reach[1]];
      nr[g] = new Float64Array(n);
      for (let i = 0; i < n; i++) nr[g][i] = reach[g][i] * nodo.media[a * n + i];
      visita(nodo.figli[a], nr);
    }
  }
  visita(0, [Float64Array.from(d.pesi[0]), Float64Array.from(d.pesi[1])]);
  return {
    board: d.board.slice(),
    nodi,
    sfruttabilita: Math.round(d.sfruttabilita * 1000) / 1000,
    meta: {
      versione: 1,
      strada: d.strada,
      pot: d.pot, stack: d.stack,
      taglie: d.taglie, maxRilanci: d.maxRilanci,
      iterazioni: d.iterazioniFatte, ms: Math.round(d.ms),
      combo: { OOP: d.combo[0].length, IP: d.combo[1].length },
      valori: d.valori,
    },
  };
}

// mie: [c1, c2] | 'AhKh' | mano a 169 ('AKs': media semplice delle sue combo presenti).
export function strategiaDaEstratto(estratto, percorso = [], mie) {
  const chiave = (percorso || []).join(',');
  const nodo = estratto.nodi[chiave];
  if (!nodo) {
    // messaggio chiaro: quali azioni c'erano nel nodo genitore
    const padre = estratto.nodi[(percorso || []).slice(0, -1).join(',')];
    const extra = padre ? ` (ci sono: ${padre.azioni.join(', ')})` : '';
    throw new Error(`Nodo "${chiave}" non presente nell'estratto${extra}`);
  }
  const azioni = nodo.azioni.map((id, a) => ({ id, etichetta: nodo.etichette[a], importo: nodo.importi ? nodo.importi[a] : undefined }));
  let righe = [];
  if (Array.isArray(mie)) {
    const r = nodo.freq[chiaveCombo(mie[0], mie[1])];
    if (r) righe = [r];
  } else if (typeof mie === 'string' && mie.length === 4) {
    const r = nodo.freq[chiaveCombo(mie.slice(0, 2), mie.slice(2))];
    if (r) righe = [r];
  } else if (typeof mie === 'string') {
    for (const [k, r] of Object.entries(nodo.freq)) if (nome169(k.slice(0, 2), k.slice(2)) === mie) righe.push(r);
  } else throw new Error('mie deve essere [c1,c2], "AhKh" o una mano a 169');
  if (!righe.length) return { giocatore: nodo.giocatore, azioni, freq: null, fuoriRange: true };
  const freq = {};
  nodo.azioni.forEach((id, a) => {
    let s = 0;
    for (const r of righe) s += r[a];
    freq[id] = s / righe.length;
  });
  return { giocatore: nodo.giocatore, azioni, freq };
}

function nome169(a, b) {
  const r1 = ORDINE_RANGHI.indexOf(a[0]), r2 = ORDINE_RANGHI.indexOf(b[0]);
  if (r1 === r2) return a[0] + b[0];
  const [hi, lo] = r1 > r2 ? [a, b] : [b, a];
  return hi[0] + lo[0] + (a[1] === b[1] ? 's' : 'o');
}
