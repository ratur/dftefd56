// Solver preflop 6-max (NLHE cash) con CFR scontato (DCFR) su tutto l'albero.
//
// Uso:
//   node tools/preflop/solver.mjs --stack 100 [--iterazioni 3000] [--nuovo] [--rapporto]
// Opzioni:
//   --stack S          40, 60, 100 o 150 (default 100)
//   --iterazioni N     iterazioni totali da raggiungere (default 3000)
//   --nuovo            ignora lo stato salvato e riparte da zero
//   --rapporto         stampa solo il rapporto dei risultati salvati, senza calcolare
//   --modello k=v,...  cambia parametri del modello di realizzazione (per tararli)
//   --uscita dir       dove scrivere stato e risultati (default tools/preflop)
//
// Riprendibile: ogni ~60 s salva regret e somme delle strategie in
// <uscita>/stato/stack-S.bin (con un'impronta della configurazione: se cambi taglie
// o modello riparte da zero). Alla fine (e a ogni salvataggio) scrive le strategie
// medie degli spot dell'app in <uscita>/risultati/stack-S.json; da lì
// tools/preflop/esporta.mjs genera src/motore/range-S.js.
//
// MODELLO DEL GIOCO (lo stesso della mano completa dell'app, src/mano/simula.js):
//  - si apre (rfi) o si folda; niente limp, nemmeno dallo SB;
//  - dopo l'apertura ognuno, in ordine, folda, chiama o rilancia (3bet se nessuno
//    ha chiamato, squeeze se qualcuno ha chiamato); al massimo 4 al flop;
//  - dopo una 3bet o uno squeeze chi deve ancora parlare folda o va all-in (cold
//    4bet semplificata: niente cold call della 3bet né cold 4bet piccole); se uno va
//    all-in gli altri, in ordine di posto, foldano o chiamano; altrimenti rispondono
//    l'apritore e poi chi aveva chiamato (la mano completa dell'app fa foldare
//    sempre chi sta dietro: le cold 4bet all-in lì non ci sono);
//  - dopo una 4bet tutti gli altri foldano; chi aveva fatto 3bet/squeeze folda,
//    chiama o va all-in (5bet); contro il 5bet chi aveva fatto la 4bet folda o chiama;
//  - al flop il piatto si divide col modello di realizzazione (config.mjs), al
//    netto del rake; un all-in chiamato si divide con l'equity nuda.
// Le mani sono le 169 classi; l'effetto carte (blocker) fra l'eroe e ciascun
// avversario c'è (tabella w delle combo compatibili), fra due avversari no.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TUTTE_LE_MANI, numeroCombo } from '../../src/motore/carte.js';
import { TAGLIE_STACK, RAKE, MODELLO, fattoreMano, gSpr } from './config.mjs';

const QUI = path.dirname(fileURLToPath(import.meta.url));
const N = 169;
const POS = ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'];
const ORD_POST = [2, 3, 4, 5, 0, 1]; // indice di parola postflop (più alto = in posizione)
const NC = Float64Array.from(TUTTE_LE_MANI, numeroCombo);

// ------------------------------------------------------------------- equity
let EQ = null, M = null;
export function caricaEquity() {
  if (EQ) return;
  const d = JSON.parse(fs.readFileSync(path.join(QUI, 'equity-169.json'), 'utf8'));
  if (d.mani.join() !== TUTTE_LE_MANI.join()) throw new Error('equity-169.json: ordine delle mani diverso');
  EQ = Float64Array.from(d.eq);
  // M[h][j] = P(avversario ha la classe j | io ho la classe h), per combo dell'avversario
  M = new Float64Array(N * N);
  for (let h = 0; h < N; h++) for (let j = 0; j < N; j++) M[h * N + j] = d.w[h * N + j] / (NC[h] * 1225);
}

// --------------------------------------------------------- matrici di quota
// quota[h][j] per p (mano h) contro q (mano j), già moltiplicata per M
const CACHE_MS = new Map();
function matriceQuota(ipP, iniP, iniQ, g, mod) {
  const k = `${ipP}|${iniP}|${iniQ}|${g.toFixed(3)}`;
  let m = CACHE_MS.get(k);
  if (m) return m;
  m = new Float64Array(N * N);
  const posP = ipP ? mod.POS_IP : mod.POS_OOP, posQ = ipP ? mod.POS_OOP : mod.POS_IP;
  const fm = TUTTE_LE_MANI.map((x) => fattoreMano(x, mod));
  for (let h = 0; h < N; h++) for (let j = 0; j < N; j++) {
    const e = EQ[h * N + j];
    let q;
    if (g <= 0) q = e;
    else {
      const rp = 1 + (posP * fm[h] + mod.LAMBDA * (e - 0.5) + (iniP ? mod.INIZIATIVA : 0) - 1) * g;
      const rq = 1 + (posQ * fm[j] + mod.LAMBDA * (0.5 - e) + (iniQ ? mod.INIZIATIVA : 0) - 1) * g;
      const gam = 1 + (mod.GAMMA - 1) * g;
      const a = Math.pow(e, gam) * Math.max(0.05, rp), b = Math.pow(1 - e, gam) * Math.max(0.05, rq);
      q = a + b > 0 ? a / (a + b) : 0.5;
    }
    m[h * N + j] = M[h * N + j] * q;
  }
  CACHE_MS.set(k, m);
  return m;
}

function matvec(A, v, out) {
  for (let h = 0; h < N; h++) {
    let s = 0;
    const o = h * N;
    for (let j = 0; j < N; j++) s += A[o + j] * v[j];
    out[h] = s;
  }
  return out;
}

// ------------------------------------------------------------------ albero
function r2(x) { return Math.round(x * 100) / 100; }

export function costruisciAlbero(S, mod = MODELLO) {
  const T = TAGLIE_STACK[S];
  const COLD_JAM = mod.COLD_JAM !== 0;
  if (!T) throw new Error('Stack non previsto: ' + S);
  const nodi = []; // nodi decisionali, in ordine fisso (serve per salvare lo stato)
  const terminali = [];
  const ip = (a, b) => ORD_POST[a] > ORD_POST[b];
  const tagliaOpen = (p) => (p === 4 ? T.openSB : T.open);
  const taglia3bet = (t, o) => {
    if (t === 5 && o === 4) return T.treBetBBvsSB;
    if (t >= 4) return T.treBetOOP;
    return ip(t, o) ? T.treBetIP : T.treBetOOP;
  };
  const taglia4bet = (q, a) => Math.min(S, ip(q, a) ? T.quattroBetIP : T.quattroBetOOP);
  const tagliaSqueeze = (q) => (q === 4 ? T.squeezeSB : q === 5 ? T.squeezeBB : T.squeezeIP);
  const taglia4vsSq = (r, q) => Math.min(S, ip(r, q) ? T.quattroBetVsSqueezeIP : T.quattroBetVsSqueezeOOP);

  const dec = (p, azioni, spot, figli) => {
    const n = { tipo: 'dec', p, azioni, spot, figli, id: nodi.length };
    nodi.push(n);
    return n;
  };
  const foldTerm = (vincitore, inv) => {
    const t = { tipo: 'fold', vincitore, inv: inv.slice(), pot: r2(inv.reduce((a, b) => a + b, 0)) };
    terminali.push(t);
    return t;
  };
  const flopTerm = (attivi, inv, aggressore) => {
    const pot = r2(inv.reduce((a, b) => a + b, 0));
    const x = inv[attivi[0]];
    const allin = x >= S - 1e-9;
    const spr = allin ? 0 : (S - x) / pot;
    const g = allin ? 0 : Math.round(gSpr(spr, mod) * 50) / 50;
    const rake = Math.min(mod.RAKE_TETTO ?? RAKE.tetto, (mod.RAKE_QUOTA ?? RAKE.quota) * pot);
    const t = { tipo: 'flop', attivi: attivi.slice().sort((a, b) => a - b), inv: inv.slice(), pot, potNetto: pot - rake, spr, g, aggressore, allin };
    // matrici di quota per ogni coppia ordinata di attivi
    t.ms = {};
    for (const p of t.attivi) for (const q of t.attivi) if (p !== q) {
      t.ms[p * 6 + q] = matriceQuota(ip(p, q), p === aggressore, q === aggressore, g, mod);
    }
    terminali.push(t);
    return t;
  };

  // --- 5bet all-in e risposte
  function contro5bet(chi4, chi5, inv) {
    // chi4 (aveva fatto la 4bet) affronta l'all-in di chi5
    const f = [];
    const a = inv.slice();
    f.push(foldTerm(chi5, a));
    const b = inv.slice(); b[chi4] = S;
    f.push(flopTerm([chi4, chi5], b, chi5));
    return dec(chi4, ['fold', 'call'], null, f);
  }

  // chi3 (3bet/squeeze) affronta la 4bet di chi4; spot = etichetta (o null)
  function contro4bet(chi3, chi4, inv, spot) {
    const allin4 = inv[chi4] >= S - 1e-9;
    const figli = [foldTerm(chi4, inv)];
    const c = inv.slice(); c[chi3] = inv[chi4];
    figli.push(flopTerm([chi3, chi4], c, chi4));
    if (allin4) return dec(chi3, ['fold', 'call'], spot, figli);
    const r = inv.slice(); r[chi3] = S;
    figli.push(contro5bet(chi4, chi3, r));
    return dec(chi3, ['fold', 'call', 'raise'], spot, figli);
  }

  // dopo una 3bet o uno squeeze chi deve ancora parlare può andare all-in (una
  // cold 4bet semplificata: niente cold call); chi ha già soldi nel piatto poi
  // folda o chiama, in ordine di posto
  function controJam(b, rispondenti, i, dentro, inv) {
    if (i >= rispondenti.length) {
      if (!dentro.length) return foldTerm(b, inv);
      return flopTerm([...dentro, b], inv, b);
    }
    const r = rispondenti[i];
    const f = controJam(b, rispondenti, i + 1, dentro, inv);
    const c = inv.slice(); c[r] = S;
    const k = controJam(b, rispondenti, i + 1, [...dentro, r], c);
    return dec(r, ['fold', 'call'], null, [f, k]);
  }
  function dietro(lista, i, rispondenti, inv, poi) {
    if (i >= lista.length) return poi(inv);
    const b = lista[i];
    const f = dietro(lista, i + 1, rispondenti, inv, poi);
    const j = inv.slice(); j[b] = S;
    const k = controJam(b, rispondenti, 0, [], j);
    return dec(b, ['fold', 'raise'], null, [f, k]);
  }
  const dopo = (k) => [0, 1, 2, 3, 4, 5].filter((x) => x > k);

  function vs3bet(o, t, inv) {
    const figli = [foldTerm(t, inv)];
    const c = inv.slice(); c[o] = inv[t];
    figli.push(flopTerm([o, t], c, t));
    const r = inv.slice(); r[o] = taglia4bet(o, t);
    figli.push(contro4bet(t, o, r, { tipo: 'vs4bet', hero: POS[t], villain: POS[o] }));
    return dec(o, ['fold', 'call', 'raise'], { tipo: 'vs3bet', hero: POS[o], villain: POS[t] }, figli);
  }

  // risposte allo squeeze: rispondenti in ordine [apritore, ...caller]
  function vsSqueeze(o, callers, q, rispondenti, i, dentro, inv, apritoreFolda) {
    if (i >= rispondenti.length) {
      if (!dentro.length) return foldTerm(q, inv);
      return flopTerm([...dentro, q], inv, q);
    }
    const r = rispondenti[i];
    let spot = null;
    if (callers.length === 1) {
      if (r === o) spot = { tipo: 'vsSqueeze', hero: POS[o], villain: POS[q], altro: POS[callers[0]], ruolo: 'apritore' };
      else if (apritoreFolda) spot = { tipo: 'vsSqueeze', hero: POS[r], villain: POS[q], altro: POS[o], ruolo: 'caller' };
    }
    const figli = [];
    figli.push(vsSqueeze(o, callers, q, rispondenti, i + 1, dentro, inv, apritoreFolda || r === o));
    const c = inv.slice(); c[r] = inv[q];
    figli.push(vsSqueeze(o, callers, q, rispondenti, i + 1, [...dentro, r], c, apritoreFolda));
    const z = inv.slice(); z[r] = taglia4vsSq(r, q);
    figli.push(contro4bet(q, r, z, null));
    return dec(r, ['fold', 'call', 'raise'], spot, figli);
  }

  function aperto(o, callers, k, inv) {
    while (k <= 5 && 1 + callers.length >= 4) k = 6; // al massimo 4 al flop
    if (k > 5) {
      if (!callers.length) return foldTerm(o, inv);
      return flopTerm([o, ...callers], inv, o);
    }
    let spot;
    if (callers.length === 0) spot = { tipo: 'vsOpen', hero: POS[k], villain: POS[o] };
    else if (callers.length === 1) spot = { tipo: 'squeeze', hero: POS[k], villain: POS[o], caller: POS[callers[0]] };
    else spot = null;
    const figli = [];
    figli.push(aperto(o, callers, k + 1, inv));
    const c = inv.slice(); c[k] = inv[o];
    figli.push(aperto(o, [...callers, k], k + 1, c));
    const r = inv.slice();
    if (!callers.length) {
      r[k] = taglia3bet(k, o);
      figli.push(COLD_JAM ? dietro(dopo(k), 0, [o, k], r, (x) => vs3bet(o, k, x)) : vs3bet(o, k, r));
    } else {
      r[k] = tagliaSqueeze(k);
      const poi = (x) => vsSqueeze(o, callers, k, [o, ...callers], 0, [], x, false);
      figli.push(COLD_JAM ? dietro(dopo(k), 0, [o, ...callers, k], r, poi) : poi(r));
    }
    return dec(k, ['fold', 'call', 'raise'], spot, figli);
  }

  function rfi(i, inv) {
    if (i === 5) return foldTerm(5, inv);
    const figli = [rfi(i + 1, inv)];
    const r = inv.slice(); r[i] = tagliaOpen(i);
    figli.push(aperto(i, [], i + 1, r));
    return dec(i, ['fold', 'raise'], { tipo: 'rfi', hero: POS[i] }, figli);
  }

  const inv0 = [0, 0, 0, 0, 0.5, 1];
  const radice = rfi(0, inv0);
  return { radice, nodi, terminali, S };
}

// -------------------------------------------------------------- valutazione
// cm[q] = massa condizionata: cm_q(h) = sum_j P(j|h) r_q(j)
const CACHE_CM = new WeakMap();
export function massa(r) {
  let v = CACHE_CM.get(r);
  if (!v) { v = matvec(M, r, new Float64Array(N)); CACHE_CM.set(r, v); }
  return v;
}

export function valutaTerminale(t, reach) {
  const cm = reach.map(massa);
  const out = [];
  if (t.tipo === 'fold') {
    for (let p = 0; p < 6; p++) {
      const u = new Float64Array(N);
      const vinto = p === t.vincitore ? t.pot - t.inv[p] : -t.inv[p];
      if (vinto !== 0) {
        for (let h = 0; h < N; h++) {
          let pr = vinto;
          for (let q = 0; q < 6; q++) if (q !== p) pr *= cm[q][h];
          u[h] = pr;
        }
      }
      out.push(u);
    }
    return out;
  }
  const att = t.attivi;
  const attivo = [false, false, false, false, false, false];
  for (const p of att) attivo[p] = true;
  // A[p][q](h) = sum_j MS_pq[h][j] r_q(j)
  const A = {};
  for (const p of att) for (const q of att) if (p !== q) A[p * 6 + q] = matvec(t.ms[p * 6 + q], reach[q], new Float64Array(N));
  let prodotti = null, Z = 1;
  if (att.length > 2) {
    prodotti = {};
    Z = 0;
    for (const p of att) {
      const pr = new Float64Array(N);
      let num = 0, den = 0;
      for (let h = 0; h < N; h++) {
        let x = 1;
        for (const q of att) if (q !== p) x *= cm[q][h] > 1e-12 ? A[p * 6 + q][h] / cm[q][h] : 0.5;
        pr[h] = x;
        const w = NC[h] * reach[p][h];
        num += w * x; den += w;
      }
      prodotti[p] = pr;
      Z += den > 0 ? num / den : 1 / att.length;
    }
    if (!(Z > 0)) Z = 1;
  }
  for (let p = 0; p < 6; p++) {
    const u = new Float64Array(N);
    if (!attivo[p]) {
      const perso = -t.inv[p];
      if (perso !== 0) for (let h = 0; h < N; h++) {
        let pr = perso;
        for (let q = 0; q < 6; q++) if (q !== p) pr *= cm[q][h];
        u[h] = pr;
      }
      out.push(u);
      continue;
    }
    for (let h = 0; h < N; h++) {
      let fuori = 1;
      for (let q = 0; q < 6; q++) if (q !== p && !attivo[q]) fuori *= cm[q][h];
      if (att.length === 2) {
        const q = att[0] === p ? att[1] : att[0];
        u[h] = fuori * (t.potNetto * A[p * 6 + q][h] - t.inv[p] * cm[q][h]);
      } else {
        let massaAtt = 1;
        for (const q of att) if (q !== p) massaAtt *= cm[q][h];
        u[h] = fuori * massaAtt * (t.potNetto * prodotti[p][h] / Z - t.inv[p]);
      }
    }
    out.push(u);
  }
  return out;
}

// --------------------------------------------------------------------- CFR
export function preparaStato(albero) {
  for (const n of albero.nodi) {
    const k = n.azioni.length;
    n.reg = new Float64Array(k * N);
    n.somma = new Float64Array(k * N);   // somma pesata con la reach (strategia media)
    n.sommaC = new Float64Array(k * N);  // somma senza reach (per le mani che non arrivano)
  }
}

function strategiaCorrente(n) {
  const k = n.azioni.length;
  const s = new Float64Array(k * N);
  for (let h = 0; h < N; h++) {
    let tot = 0;
    for (let a = 0; a < k; a++) { const x = n.reg[a * N + h]; if (x > 0) tot += x; }
    for (let a = 0; a < k; a++) {
      const x = n.reg[a * N + h];
      s[a * N + h] = tot > 0 ? (x > 0 ? x / tot : 0) : 1 / k;
    }
  }
  return s;
}

function cfr(nodo, reach, it, pesi) {
  if (nodo.tipo !== 'dec') return valutaTerminale(nodo, reach);
  const p = nodo.p, k = nodo.azioni.length;
  const sig = strategiaCorrente(nodo);
  const valori = [];
  for (let a = 0; a < k; a++) {
    const r = new Float64Array(N);
    const rp = reach[p];
    for (let h = 0; h < N; h++) r[h] = rp[h] * sig[a * N + h];
    const nr = reach.slice(); nr[p] = r;
    valori.push(cfr(nodo.figli[a], nr, it, pesi));
  }
  const out = [];
  for (let q = 0; q < 6; q++) {
    const v = new Float64Array(N);
    if (q === p) {
      for (let a = 0; a < k; a++) { const va = valori[a][q]; for (let h = 0; h < N; h++) v[h] += sig[a * N + h] * va[h]; }
    } else {
      for (let a = 0; a < k; a++) { const va = valori[a][q]; for (let h = 0; h < N; h++) v[h] += va[h]; }
    }
    out.push(v);
  }
  // DCFR: regret positivi scontati di pesi.pos, negativi di pesi.neg
  const vp = out[p], rp = reach[p];
  for (let a = 0; a < k; a++) {
    const va = valori[a][p];
    for (let h = 0; h < N; h++) {
      const i = a * N + h;
      let x = nodo.reg[i];
      x *= x > 0 ? pesi.pos : pesi.neg;
      nodo.reg[i] = x + (va[h] - vp[h]);
      nodo.somma[i] = nodo.somma[i] * pesi.str + rp[h] * sig[i];
      nodo.sommaC[i] = nodo.sommaC[i] * pesi.str + sig[i];
    }
  }
  return out;
}

export function iterazione(albero, it) {
  // DCFR (Brown & Sandholm): alpha 1.5, beta 0, gamma 2
  const t = it;
  const pesi = {
    pos: t > 1 ? Math.pow(t - 1, 1.5) / (Math.pow(t - 1, 1.5) + 1) : 0,
    neg: 0.5,
    str: t > 1 ? Math.pow((t - 1) / t, 2) : 0,
  };
  const reach = [];
  for (let p = 0; p < 6; p++) reach.push(new Float64Array(N).fill(1));
  return cfr(albero.radice, reach, it, pesi);
}

// strategia media di un nodo: per ogni mano le frequenze delle azioni
export function strategiaMedia(n) {
  const k = n.azioni.length;
  const out = [];
  for (let h = 0; h < N; h++) {
    let tot = 0, totC = 0;
    for (let a = 0; a < k; a++) { tot += n.somma[a * N + h]; totC += n.sommaC[a * N + h]; }
    const f = [];
    for (let a = 0; a < k; a++) {
      // le mani che arrivano qui di rado (reach media sotto il 2%) hanno una media
      // pesata rumorosa: per loro si usa la media delle strategie senza reach
      f.push(tot > 0.02 * totC && tot > 1e-12 ? n.somma[a * N + h] / tot : totC > 0 ? n.sommaC[a * N + h] / totC : 1 / k);
    }
    out.push(f);
  }
  return out;
}

// reach media (probabilità di arrivare al nodo con ogni mano, col giocatore che agisce)
export function reachMedie(albero) {
  const reach = new Map();
  function giu(n, r) {
    if (n.tipo !== 'dec') return;
    reach.set(n.id, r[n.p]);
    const s = strategiaMedia(n);
    n.figli.forEach((f, a) => {
      const nr = r.slice();
      nr[n.p] = Float64Array.from(r[n.p], (x, h) => x * s[h][a]);
      giu(f, nr);
    });
  }
  const r0 = [];
  for (let p = 0; p < 6; p++) r0.push(new Float64Array(N).fill(1));
  giu(albero.radice, r0);
  return reach;
}

// valori (EV in bb, per mano) delle azioni di ogni nodo con le strategie medie:
// cfv diviso la massa degli avversari che arrivano al nodo
export function valoriMedi(albero) {
  const medie = new Map();
  for (const n of albero.nodi) medie.set(n.id, strategiaMedia(n));
  const ev = new Map();
  function giu(n, reach) {
    if (n.tipo !== 'dec') return valutaTerminale(n, reach);
    const s = medie.get(n.id), p = n.p;
    const val = n.figli.map((f, a) => {
      const nr = reach.slice();
      nr[p] = Float64Array.from(reach[p], (x, h) => x * s[h][a]);
      return giu(f, nr);
    });
    const cm = reach.map((r, q) => (q === p ? null : massa(r)));
    const norm = new Float64Array(N).fill(1);
    for (let q = 0; q < 6; q++) if (q !== p) for (let h = 0; h < N; h++) norm[h] *= cm[q][h];
    ev.set(n.id, val.map((v) => Array.from(v[p], (x, h) => (norm[h] > 1e-12 ? x / norm[h] : 0))));
    const out = [];
    for (let q = 0; q < 6; q++) {
      const v = new Float64Array(N);
      for (let a = 0; a < val.length; a++) for (let h = 0; h < N; h++) v[h] += q === p ? s[h][a] * val[a][q][h] : val[a][q][h];
      out.push(v);
    }
    return out;
  }
  const r0 = [];
  for (let p = 0; p < 6; p++) r0.push(new Float64Array(N).fill(1));
  giu(albero.radice, r0);
  return ev;
}

// ----------------------------------------------------------- salva / carica
function impronta(S, mod) {
  return JSON.stringify({ S, T: TAGLIE_STACK[S], RAKE, mod, v: 3 });
}

function salvaStato(albero, it, file, mod) {
  const imp = Buffer.from(impronta(albero.S, mod));
  const parti = [];
  const testa = Buffer.alloc(8);
  testa.writeUInt32LE(it, 0);
  testa.writeUInt32LE(imp.length, 4);
  parti.push(testa, imp);
  for (const n of albero.nodi) {
    parti.push(Buffer.from(n.reg.buffer), Buffer.from(n.somma.buffer), Buffer.from(n.sommaC.buffer));
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + '.tmp', Buffer.concat(parti));
  fs.renameSync(file + '.tmp', file);
}

export function caricaStato(albero, file, mod) {
  if (!fs.existsSync(file)) return 0;
  const b = fs.readFileSync(file);
  const it = b.readUInt32LE(0), lung = b.readUInt32LE(4);
  const imp = b.subarray(8, 8 + lung).toString();
  if (imp !== impronta(albero.S, mod)) { console.log('stato salvato con un\'altra configurazione: riparto da zero'); return 0; }
  let o = 8 + lung;
  for (const n of albero.nodi) {
    for (const campo of ['reg', 'somma', 'sommaC']) {
      const len = n[campo].length * 8;
      const copia = new Float64Array(b.buffer.slice(b.byteOffset + o, b.byteOffset + o + len));
      n[campo].set(copia);
      o += len;
    }
  }
  return it;
}

// --------------------------------------------------------------- risultati
function chiaveSpot(s) {
  return [s.tipo, s.hero, s.villain || '', s.caller || '', s.altro || '', s.ruolo || ''].join('|');
}

export function risultati(albero) {
  const reach = reachMedie(albero);
  const spot = {};
  for (const n of albero.nodi) {
    if (!n.spot) continue;
    const s = strategiaMedia(n);
    const r = reach.get(n.id);
    spot[chiaveSpot(n.spot)] = {
      spot: n.spot,
      azioni: n.azioni,
      freq: s.map((f) => f.map((x) => Math.round(x * 10000) / 10000)),
      reach: Array.from(r, (x) => Math.round(x * 10000) / 10000),
    };
  }
  return spot;
}

function pct(freq, a, reach = null) {
  let c = 0;
  for (let h = 0; h < N; h++) c += freq[h][a] * NC[h] * (reach ? reach[h] : 1);
  return (c / 1326) * 100;
}

export function rapporto(ris) {
  const g = (k) => ris[k];
  const riga = (k, nome) => {
    const x = g(k);
    if (!x) return;
    const ia = x.azioni;
    const parti = ia.slice(1).map((a, i) => a + ' ' + pct(x.freq, i + 1).toFixed(1) + '%');
    console.log('  ' + nome.padEnd(26) + parti.join('  '));
  };
  console.log('RFI:');
  for (const p of ['UTG', 'HJ', 'CO', 'BTN', 'SB']) riga(`rfi|${p}||||`, p);
  console.log('vsOpen (call / 3bet):');
  for (const v of ['UTG', 'HJ', 'CO', 'BTN', 'SB']) for (const h of POS) riga(`vsOpen|${h}|${v}|||`, `${h} vs ${v}`);
  console.log('vs3bet (call / 4bet), sul proprio range:');
  for (const [h, v] of [['UTG', 'CO'], ['UTG', 'BB'], ['CO', 'BTN'], ['BTN', 'SB'], ['BTN', 'BB'], ['SB', 'BB']]) {
    const x = g(`vs3bet|${h}|${v}|||`);
    if (!x) continue;
    const tot = x.reach.reduce((s, r, i) => s + r * NC[i], 0) / 13.26;
    console.log('  ' + `${h} vs ${v}`.padEnd(26) + `call ${(pct(x.freq, 1, x.reach) / tot * 100).toFixed(0)}%  4bet ${(pct(x.freq, 2, x.reach) / tot * 100).toFixed(0)}%  (range ${tot.toFixed(1)}%)`);
  }
  console.log('squeeze (overcall / squeeze):');
  for (const [h, v, c] of [['CO', 'UTG', 'HJ'], ['BTN', 'HJ', 'CO'], ['SB', 'CO', 'BTN'], ['BB', 'UTG', 'HJ'], ['BB', 'CO', 'BTN'], ['BB', 'BTN', 'SB']]) {
    riga(`squeeze|${h}|${v}|${c}||`, `${h} vs ${v}+${c}`);
  }
}

// --------------------------------------------------------------------- main
function argomenti() {
  const a = process.argv.slice(2);
  const o = { stack: 100, iterazioni: 3000, nuovo: false, rapporto: false, modello: {}, uscita: QUI, ogni: 0 };
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '--stack') o.stack = Number(a[++i]);
    else if (a[i] === '--iterazioni') o.iterazioni = Number(a[++i]);
    else if (a[i] === '--nuovo') o.nuovo = true;
    else if (a[i] === '--rapporto') o.rapporto = true;
    else if (a[i] === '--ev') { o.ev = a[++i]; o.mani = a[++i].split(','); }
    else if (a[i] === '--uscita') o.uscita = path.resolve(a[++i]);
    else if (a[i] === '--ogni') o.ogni = Number(a[++i]);
    else if (a[i] === '--modello') {
      for (const kv of a[++i].split(',')) {
        const [k, v] = kv.split('=');
        o.modello[k] = v.includes('/') ? v.split('/').map(Number) : Number(v);
      }
    }
  }
  return o;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const o = argomenti();
  const mod = { ...MODELLO, ...o.modello };
  const fileStato = path.join(o.uscita, 'stato', `stack-${o.stack}.bin`);
  const fileRis = path.join(o.uscita, 'risultati', `stack-${o.stack}.json`);
  if (o.ev) {
    caricaEquity();
    const albero = costruisciAlbero(o.stack, mod);
    preparaStato(albero);
    caricaStato(albero, fileStato, mod);
    const ev = valoriMedi(albero);
    for (const n of albero.nodi) {
      if (!n.spot || chiaveSpot(n.spot) !== o.ev) continue;
      const s = strategiaMedia(n);
      for (const m of o.mani) {
        const h = TUTTE_LE_MANI.indexOf(m);
        console.log(m.padEnd(4) + n.azioni.map((a, i) => `${a} ${ev.get(n.id)[i][h].toFixed(3)} (${(s[h][i] * 100).toFixed(0)}%)`).join('  '));
      }
    }
    process.exit(0);
  }
  if (o.rapporto) {
    rapporto(JSON.parse(fs.readFileSync(fileRis, 'utf8')).spot);
    process.exit(0);
  }
  caricaEquity();
  const albero = costruisciAlbero(o.stack, mod);
  preparaStato(albero);
  const flop = albero.terminali.filter((t) => t.tipo === 'flop');
  console.log(`stack ${o.stack}bb: ${albero.nodi.length} nodi decisionali, ${albero.terminali.length} terminali ` +
    `(${flop.length} al flop, di cui ${flop.filter((t) => t.attivi.length > 2).length} multiway), ${CACHE_MS.size} matrici di quota`);
  let it = o.nuovo ? 0 : caricaStato(albero, fileStato, mod);
  if (it) console.log(`riprendo dall'iterazione ${it}`);
  const scrivi = () => {
    salvaStato(albero, it, fileStato, mod);
    fs.mkdirSync(path.dirname(fileRis), { recursive: true });
    fs.writeFileSync(fileRis, JSON.stringify({ stack: o.stack, iterazioni: it, modello: mod, taglie: TAGLIE_STACK[o.stack], rake: RAKE, spot: risultati(albero) }));
  };
  const t0 = Date.now();
  let ultimo = Date.now();
  while (it < o.iterazioni) {
    it++;
    iterazione(albero, it);
    if (it === 1 || it % 50 === 0) {
      const s = (Date.now() - t0) / 1000;
      console.log(`  iterazione ${it} (${s.toFixed(0)} s)`);
    }
    if (Date.now() - ultimo > 60000 || (o.ogni && it % o.ogni === 0)) { scrivi(); ultimo = Date.now(); }
  }
  scrivi();
  console.log(`fatto: ${it} iterazioni, salvato ${fileRis}`);
  rapporto(risultati(albero));
}
