// Solver vero per il RIVER testa a testa (OOP contro IP), con Discounted CFR
// (Brown & Sandholm 2019, alfa = 1.5, beta = 0, gamma = 2) in forma vettoriale:
// ogni nodo tiene regret e strategia per TUTTE le combo del giocatore che agisce,
// e una visita dell'albero aggiorna tutte le combo insieme.
//
// Niente DOM: gira in Node, nel browser e in un Web Worker.
//
// Convenzione dei valori: u = fiches a fine mano meno fiches a inizio river
// (chi vince il piatto P senza puntate prende +P). La somma dei due u è sempre P.
// Gli importi (pot, stack, puntate) sono in bb.
//
// Uso:
//   const sol = risolviRiver({ board, rangeOOP, rangeIP, pot, stack });
//   strategiaPerMano({ soluzione: sol, percorso: ['check'], mie: ['Ah', 'Kd'] })
//   → { giocatore: 'IP', azioni: [{ id, etichetta, importo }], freq: { check: 0.4, bet33: 0.6, ... },
//       ev: { check: 7.1, bet33: 7.3, ... } }

import { codice, valutaCodici } from '../motore/valuta.js';
import { comboDi } from '../motore/carte.js';

export const AZIONE = 0;
export const FOLD = 1;
export const SHOWDOWN = 2;

const ALFA = 1.5;
const GAMMA = 2;

const ora = () => (globalThis.performance && globalThis.performance.now ? globalThis.performance.now() : Date.now());

// 8.25 → '8.3', 25 → '25'
export function formattaBB(x) {
  return String(Math.round(x * 10) / 10);
}

// ---------------------------------------------------------------------------
// Range → combo

const RE_MANO = /^[2-9TJQKA]{2}[so]?$/;
const RE_COMBO = /^[2-9TJQKA][shdc][2-9TJQKA][shdc]$/;

// Restituisce { n, carte: [[c1,c2]], c1: Uint8Array, c2: Uint8Array, peso: Float64Array }
// con c1 < c2 (codici 0..51). Le combo bloccate dal board vengono tolte.
export function espandiRange(range, board, boardCod, assicura) {
  const indice = new Map();
  const carte = [], k1 = [], k2 = [], pesi = [];
  const bloccate = new Set(boardCod);
  function aggiungi(a, b, w) {
    let x = codice(a), y = codice(b);
    if (x === y || bloccate.has(x) || bloccate.has(y)) return;
    if (x > y) { const t = x; x = y; y = t; const s = a; a = b; b = s; }
    const chiave = x * 52 + y;
    const i = indice.get(chiave);
    if (i !== undefined) { if (w > pesi[i]) pesi[i] = w; return; }
    indice.set(chiave, carte.length);
    carte.push([a, b]); k1.push(x); k2.push(y); pesi.push(w);
  }
  for (const [mano, w] of Object.entries(range || {})) {
    if (!(w > 0)) continue;
    if (RE_COMBO.test(mano)) aggiungi(mano.slice(0, 2), mano.slice(2), w);
    else if (RE_MANO.test(mano) && (mano.length === 2) === (mano[0] === mano[1])) {
      for (const [a, b] of comboDi(mano, board)) aggiungi(a, b, w);
    } else throw new Error('Mano non valida nel range: ' + mano);
  }
  // Combo da avere comunque (es. la mano del giocatore umano), con peso trascurabile.
  if (assicura && assicura.length) {
    let max = 0;
    for (const w of pesi) if (w > max) max = w;
    const minimo = (max || 1) * 1e-6;
    for (const [a, b] of assicura) aggiungi(a, b, minimo);
  }
  const n = carte.length;
  return {
    n, carte,
    c1: Uint8Array.from(k1), c2: Uint8Array.from(k2),
    peso: Float64Array.from(pesi),
  };
}

// ---------------------------------------------------------------------------
// Albero delle azioni

function costruisciAlbero(P, S, taglie, maxRilanci) {
  const nodi = [];
  const nuovo = (n) => { n.indice = nodi.length; nodi.push(n); return n; };

  function puntateDisponibili() {
    const out = [];
    if (S <= 1e-9) return out;
    let allin = !!taglie.allin;
    for (const f of taglie.bet) {
      const importo = f * P;
      if (!(importo > 0)) continue;
      if (importo >= S - 1e-9) { allin = true; continue; }
      const perc = Math.round(f * 100);
      const id = 'bet' + perc;
      if (out.some((a) => a.id === id)) continue;
      out.push({ id, etichetta: `Punta ${perc}% (${formattaBB(importo)}bb)`, importo });
    }
    if (allin) out.push({ id: 'allin', etichetta: `All-in ${formattaBB(S)}bb`, importo: S });
    return out;
  }

  function rilanciDisponibili(b) {
    const out = [];
    let allin = !!taglie.allin;
    for (const k of taglie.raise) {
      const a = k * b;
      if (!(a > b)) continue;
      if (a >= S - 1e-9) { allin = true; continue; }
      const id = out.length === 0 ? 'raise' : 'raise' + formattaBB(k).replace('.', '_');
      if (out.some((x) => Math.abs(x.importo - a) < 1e-9)) continue;
      out.push({ id, etichetta: `Rilancia a ${formattaBB(a)}bb`, importo: a });
    }
    if (allin) out.push({ id: 'allin', etichetta: `All-in ${formattaBB(S)}bb`, importo: S });
    return out;
  }

  function terminale(tipo, inv, percorso, chiFolda = -1) {
    return nuovo({ tipo, inv: inv.slice(), percorso, chiFolda, giocatore: -1, azioni: [], figli: [] });
  }

  function nodoAzione(g, inv, rilanci, percorso) {
    const nodo = nuovo({ tipo: AZIONE, giocatore: g, inv: inv.slice(), percorso, chiFolda: -1, azioni: [], figli: [] });
    const avv = 1 - g;
    const daPagare = inv[avv] - inv[g];
    const figlio = (az, costruisci) => {
      nodo.azioni.push(az);
      nodo.figli.push(costruisci([...percorso, az.id]));
    };
    if (daPagare <= 1e-9) {
      figlio({ id: 'check', etichetta: 'Check', importo: 0 }, (p) =>
        g === 0 ? nodoAzione(1, inv, rilanci, p) : terminale(SHOWDOWN, inv, p));
      for (const az of puntateDisponibili()) {
        figlio(az, (p) => {
          const ni = inv.slice(); ni[g] = az.importo;
          return nodoAzione(avv, ni, rilanci, p);
        });
      }
    } else {
      figlio({ id: 'fold', etichetta: 'Fold', importo: 0 }, (p) => terminale(FOLD, inv, p, g));
      figlio({ id: 'call', etichetta: `Call ${formattaBB(daPagare)}bb`, importo: daPagare }, (p) => {
        const ni = inv.slice(); ni[g] = inv[avv];
        return terminale(SHOWDOWN, ni, p);
      });
      if (rilanci < maxRilanci && inv[avv] < S - 1e-9) {
        for (const az of rilanciDisponibili(inv[avv])) {
          figlio(az, (p) => {
            const ni = inv.slice(); ni[g] = az.importo;
            return nodoAzione(avv, ni, rilanci + 1, p);
          });
        }
      }
    }
    return nodo;
  }

  const radice = nodoAzione(0, [0, 0], 0, []);
  return { radice, nodi };
}

// ---------------------------------------------------------------------------
// Solver

export function risolviRiver({
  board, rangeOOP, rangeIP, pot, stack,
  taglie = { bet: [0.33, 0.75], raise: [3], allin: true },
  iterazioni = 400, maxRilanci = 1, tempoMax = 2500,
  obiettivo = 0.5, // sfruttabilità (in % del piatto) sotto cui fermarsi
  ogni = 10, // ogni quante iterazioni misurare la sfruttabilità
  assicura, // { oop: [[c1,c2]], ip: [[c1,c2]] } combo da includere comunque
  rng, // non serve: il solver è deterministico; accettato per compatibilità
} = {}) {
  const t0 = ora();
  if (!Array.isArray(board) || board.length !== 5) throw new Error('Il river vuole un board di 5 carte');
  const P = +pot, S = +stack;
  if (!(P > 0)) throw new Error('Piatto non valido');
  const tg = {
    bet: (taglie && taglie.bet) || [0.33, 0.75],
    raise: (taglie && taglie.raise) || [3],
    allin: taglie && taglie.allin !== undefined ? !!taglie.allin : true,
  };
  const boardCod = board.map(codice);
  const G = [
    espandiRange(rangeOOP, board, boardCod, assicura && assicura.oop),
    espandiRange(rangeIP, board, boardCod, assicura && assicura.ip),
  ];
  if (!G[0].n || !G[1].n) throw new Error('Un range è vuoto dopo aver tolto le carte del board');

  // Forza di showdown, ordine per forza, combo identica nell'altro range.
  const sette = new Int32Array(7);
  for (let i = 0; i < 5; i++) sette[i] = boardCod[i];
  for (const g of G) {
    g.forza = new Int32Array(g.n);
    for (let i = 0; i < g.n; i++) {
      sette[5] = g.c1[i]; sette[6] = g.c2[i];
      g.forza[i] = valutaCodici(sette, 7);
    }
    const ord = Array.from({ length: g.n }, (_, i) => i).sort((a, b) => g.forza[a] - g.forza[b]);
    g.ordine = Int32Array.from(ord);
    g.vinte = new Float64Array(g.n);
    g.perse = new Float64Array(g.n);
    g.massa = new Float64Array(g.n);
  }
  for (let p = 0; p < 2; p++) {
    const a = G[p], b = G[1 - p];
    const mappa = new Map();
    for (let j = 0; j < b.n; j++) mappa.set(b.c1[j] * 52 + b.c2[j], j);
    a.uguale = new Int32Array(a.n);
    for (let i = 0; i < a.n; i++) {
      const j = mappa.get(a.c1[i] * 52 + a.c2[i]);
      a.uguale[i] = j === undefined ? -1 : j;
    }
  }

  const { radice, nodi } = costruisciAlbero(P, S, tg, maxRilanci);
  for (const nodo of nodi) {
    nodo.val = [new Float64Array(G[0].n), new Float64Array(G[1].n)];
    nodo.raggiungi = [new Float64Array(G[0].n), new Float64Array(G[1].n)];
    if (nodo.tipo === AZIONE) {
      const k = nodo.figli.length * G[nodo.giocatore].n;
      nodo.regret = new Float64Array(k);
      nodo.somma = new Float64Array(k);
      nodo.strat = new Float64Array(k);
      nodo.media = new Float64Array(k);
    }
  }

  const SC = new Float64Array(52); // somme per carta
  const SC2 = new Float64Array(52);

  // out[i] = somma dei reach avversari compatibili con la combo i del giocatore p.
  function massaCompatibile(p, r, out) {
    const a = G[p], b = G[1 - p];
    SC.fill(0);
    let tot = 0;
    const b1 = b.c1, b2 = b.c2;
    for (let j = 0; j < b.n; j++) {
      const x = r[j];
      tot += x; SC[b1[j]] += x; SC[b2[j]] += x;
    }
    const a1 = a.c1, a2 = a.c2, ug = a.uguale;
    for (let i = 0; i < a.n; i++) {
      let v = tot - SC[a1[i]] - SC[a2[i]];
      const u = ug[i];
      if (u >= 0) v += r[u];
      out[i] = v;
    }
  }

  function valoreFold(nodo, p, r, out) {
    massaCompatibile(p, r, out);
    const f = nodo.chiFolda;
    const pay = f === p ? -nodo.inv[p] : P + nodo.inv[f];
    for (let i = 0; i < out.length; i++) out[i] *= pay;
  }

  function valoreShowdown(nodo, p, r, out) {
    const a = G[p], b = G[1 - p];
    const x = nodo.inv[0];
    massaCompatibile(p, r, out);
    const fa = a.forza, fb = b.forza, oa = a.ordine, ob = b.ordine;
    const a1 = a.c1, a2 = a.c2, b1 = b.c1, b2 = b.c2;
    const vinte = a.vinte, perse = a.perse;
    // Combo avversarie strettamente più deboli (ordine crescente)
    SC2.fill(0);
    let somma = 0, k = 0;
    for (let q = 0; q < a.n; q++) {
      const i = oa[q], s = fa[i];
      while (k < b.n) {
        const j = ob[k];
        if (fb[j] >= s) break;
        const y = r[j];
        somma += y; SC2[b1[j]] += y; SC2[b2[j]] += y;
        k++;
      }
      vinte[i] = somma - SC2[a1[i]] - SC2[a2[i]];
    }
    // Combo avversarie strettamente più forti (ordine decrescente)
    SC2.fill(0);
    somma = 0; k = b.n - 1;
    for (let q = a.n - 1; q >= 0; q--) {
      const i = oa[q], s = fa[i];
      while (k >= 0) {
        const j = ob[k];
        if (fb[j] <= s) break;
        const y = r[j];
        somma += y; SC2[b1[j]] += y; SC2[b2[j]] += y;
        k--;
      }
      perse[i] = somma - SC2[a1[i]] - SC2[a2[i]];
    }
    for (let i = 0; i < a.n; i++) {
      const w = vinte[i], l = perse[i];
      const pari = out[i] - w - l;
      out[i] = x * (w - l) + P * (w + 0.5 * pari);
    }
  }

  // Strategia corrente per regret matching.
  function regretMatching(nodo) {
    const n = G[nodo.giocatore].n, nA = nodo.figli.length;
    const R = nodo.regret, st = nodo.strat;
    for (let i = 0; i < n; i++) {
      let tot = 0;
      for (let a = 0; a < nA; a++) { const v = R[a * n + i]; if (v > 0) tot += v; }
      if (tot > 0) {
        for (let a = 0; a < nA; a++) { const v = R[a * n + i]; st[a * n + i] = v > 0 ? v / tot : 0; }
      } else {
        for (let a = 0; a < nA; a++) st[a * n + i] = 1 / nA;
      }
    }
  }

  let scontoPos = 0, scontoNeg = 0, scontoMedia = 0;

  // Una visita CFR per il giocatore p; r = reach dell'avversario. Restituisce i
  // valori controfattuali delle combo di p.
  function cfr(nodo, p, r) {
    const out = nodo.val[p];
    if (nodo.tipo === FOLD) { valoreFold(nodo, p, r, out); return out; }
    if (nodo.tipo === SHOWDOWN) { valoreShowdown(nodo, p, r, out); return out; }
    const g = nodo.giocatore, figli = nodo.figli, nA = figli.length;
    regretMatching(nodo);
    const st = nodo.strat;
    out.fill(0);
    if (g === p) {
      const n = G[p].n;
      for (let a = 0; a < nA; a++) {
        const va = cfr(figli[a], p, r);
        const base = a * n;
        for (let i = 0; i < n; i++) out[i] += st[base + i] * va[i];
      }
      const R = nodo.regret;
      for (let a = 0; a < nA; a++) {
        const va = figli[a].val[p];
        const base = a * n;
        for (let i = 0; i < n; i++) {
          let x = R[base + i];
          x = x > 0 ? x * scontoPos : x * scontoNeg;
          R[base + i] = x + va[i] - out[i];
        }
      }
    } else {
      const m = G[g].n, Sm = nodo.somma;
      for (let a = 0; a < nA; a++) {
        const fr = figli[a].raggiungi[g];
        const base = a * m;
        for (let j = 0; j < m; j++) {
          const s = r[j] * st[base + j];
          fr[j] = s;
          Sm[base + j] = Sm[base + j] * scontoMedia + s;
        }
        const va = cfr(figli[a], p, fr);
        for (let i = 0; i < out.length; i++) out[i] += va[i];
      }
    }
    return out;
  }

  // Strategia media normalizzata (se una combo non arriva mai al nodo, si usa la corrente).
  function calcolaMedie() {
    for (const nodo of nodi) {
      if (nodo.tipo !== AZIONE) continue;
      regretMatching(nodo);
      const n = G[nodo.giocatore].n, nA = nodo.figli.length;
      const Sm = nodo.somma, md = nodo.media, st = nodo.strat;
      for (let i = 0; i < n; i++) {
        let tot = 0;
        for (let a = 0; a < nA; a++) tot += Sm[a * n + i];
        if (tot > 0) for (let a = 0; a < nA; a++) md[a * n + i] = Sm[a * n + i] / tot;
        else for (let a = 0; a < nA; a++) md[a * n + i] = st[a * n + i];
      }
    }
  }

  // Valori con strategie medie. modo 'br': p gioca la risposta migliore; modo 'ev':
  // entrambi la media, e si salvano i valori per azione (in bb) nei nodi di p.
  function valuta(nodo, p, r, br) {
    const out = nodo.val[p];
    if (nodo.tipo === FOLD) { valoreFold(nodo, p, r, out); return out; }
    if (nodo.tipo === SHOWDOWN) { valoreShowdown(nodo, p, r, out); return out; }
    const g = nodo.giocatore, figli = nodo.figli, nA = figli.length, md = nodo.media;
    if (g === p) {
      const n = G[p].n;
      if (br) out.fill(-Infinity); else out.fill(0);
      for (let a = 0; a < nA; a++) {
        const va = valuta(figli[a], p, r, br);
        const base = a * n;
        if (br) { for (let i = 0; i < n; i++) if (va[i] > out[i]) out[i] = va[i]; }
        else for (let i = 0; i < n; i++) out[i] += md[base + i] * va[i];
      }
      if (!br) {
        const massa = G[p].massa;
        massaCompatibile(p, r, massa);
        const ev = new Float32Array(nA * n);
        for (let a = 0; a < nA; a++) {
          const va = figli[a].val[p];
          for (let i = 0; i < n; i++) ev[a * n + i] = massa[i] > 1e-12 ? va[i] / massa[i] : NaN;
        }
        nodo.ev = ev;
      }
    } else {
      const m = G[g].n;
      out.fill(0);
      for (let a = 0; a < nA; a++) {
        const fr = figli[a].raggiungi[g];
        const base = a * m;
        for (let j = 0; j < m; j++) fr[j] = r[j] * md[base + j];
        const va = valuta(figli[a], p, fr, br);
        for (let i = 0; i < out.length; i++) out[i] += va[i];
      }
    }
    return out;
  }

  // Massa totale delle coppie di combo compatibili (per normalizzare i valori).
  const massa0 = new Float64Array(G[0].n);
  massaCompatibile(0, G[1].peso, massa0);
  let W = 0;
  for (let i = 0; i < G[0].n; i++) W += G[0].peso[i] * massa0[i];
  if (!(W > 0)) throw new Error('Nessuna coppia di mani compatibile fra i due range');

  function valoreAtteso(p, v) {
    let s = 0;
    const w = G[p].peso;
    for (let i = 0; i < w.length; i++) s += w[i] * v[i];
    return s / W;
  }

  function misuraSfruttabilita() {
    calcolaMedie();
    const br0 = valoreAtteso(0, valuta(radice, 0, G[1].peso, true));
    const br1 = valoreAtteso(1, valuta(radice, 1, G[0].peso, true));
    return { sfr: Math.max(0, (br0 + br1 - P) / 2 / P * 100), br0, br1 };
  }

  let t = 0, misura = null, misuratoA = -1;
  while (t < iterazioni) {
    t++;
    const tp = Math.pow(t - 1, ALFA);
    scontoPos = tp / (tp + 1);
    scontoNeg = t > 1 ? 0.5 : 0;
    scontoMedia = Math.pow((t - 1) / t, GAMMA);
    cfr(radice, 0, G[1].peso);
    cfr(radice, 1, G[0].peso);
    if (t % ogni === 0) {
      misura = misuraSfruttabilita(); misuratoA = t;
      if (misura.sfr < obiettivo) break;
    }
    if (ora() - t0 > tempoMax) break;
  }
  if (misuratoA !== t) misura = misuraSfruttabilita();

  // Valori attesi con le strategie medie (e valori per azione nei nodi).
  const ev0 = valoreAtteso(0, valuta(radice, 0, G[1].peso, false));
  const ev1 = valoreAtteso(1, valuta(radice, 1, G[0].peso, false));

  // Dati serializzabili (structured clone): bastano a strategiaPerMano.
  const dati = {
    board: board.slice(), pot: P, stack: S,
    combo: [G[0].carte, G[1].carte],
    pesi: [Array.from(G[0].peso), Array.from(G[1].peso)],
    nodi: nodi.map((n) => ({
      tipo: n.tipo, giocatore: n.giocatore, percorso: n.percorso,
      azioni: n.azioni.map((a) => ({ ...a })),
      figli: n.figli.map((f) => f.indice), inv: n.inv, chiFolda: n.chiFolda,
      media: n.tipo === AZIONE ? Float32Array.from(n.media) : null,
      ev: n.tipo === AZIONE && n.ev ? n.ev : null,
    })),
    sfruttabilita: misura.sfr,
    valori: { OOP: ev0, IP: ev1 },
    iterazioniFatte: t,
  };

  const ms = ora() - t0;
  dati.ms = ms;
  const soluzione = {
    dati,
    albero: dati.nodi,
    radice: dati.nodi[0],
    sfruttabilita: misura.sfr,
    valori: { OOP: ev0, IP: ev1 },
    iterazioniFatte: t,
    ms,
    combo: { OOP: G[0].carte, IP: G[1].carte },
    // strategia(nodo o percorso, combo [c1,c2] | indice | mano a 169 'AKs')
    strategia(nodo, comboOMano) {
      const percorso = Array.isArray(nodo) ? nodo : (nodo && nodo.percorso) || [];
      return strategiaPerMano({ soluzione: dati, percorso, mie: comboOMano });
    },
  };
  return soluzione;
}

// ---------------------------------------------------------------------------
// Lettura della soluzione

export function trovaNodo(dati, percorso = []) {
  let nodo = dati.nodi[0];
  for (const id of percorso) {
    if (nodo.tipo !== AZIONE) throw new Error('Percorso oltre la fine della mano: ' + percorso.join(' → '));
    const k = nodo.azioni.findIndex((a) => a.id === id);
    if (k < 0) {
      throw new Error(`Azione "${id}" non disponibile (ci sono: ${nodo.azioni.map((a) => a.id).join(', ')})`);
    }
    nodo = dati.nodi[nodo.figli[k]];
  }
  return nodo;
}

function indiceCombo(lista, c1, c2) {
  for (let i = 0; i < lista.length; i++) {
    const [a, b] = lista[i];
    if ((a === c1 && b === c2) || (a === c2 && b === c1)) return i;
  }
  return -1;
}

function nomeMano169(a, b) {
  const R = '23456789TJQKA';
  const r1 = R.indexOf(a[0]), r2 = R.indexOf(b[0]);
  if (r1 === r2) return a[0] + b[0];
  const [hi, lo] = r1 > r2 ? [a, b] : [b, a];
  return hi[0] + lo[0] + (a[1] === b[1] ? 's' : 'o');
}

// mie: [c1, c2] | indice di combo | mano a 169 ('AKs': media pesata delle sue combo nel range).
export function strategiaPerMano({ soluzione, percorso = [], mie }) {
  const dati = soluzione.dati || soluzione;
  const nodo = trovaNodo(dati, percorso);
  if (nodo.tipo !== AZIONE) throw new Error('Il percorso finisce su un nodo terminale');
  const g = nodo.giocatore;
  const lista = dati.combo[g];
  const n = lista.length, nA = nodo.azioni.length;
  const azioni = nodo.azioni.map((a) => ({ ...a }));
  const giocatore = g === 0 ? 'OOP' : 'IP';

  let indici, pesi;
  if (typeof mie === 'number') { indici = [mie]; pesi = [1]; }
  else if (Array.isArray(mie)) { const i = indiceCombo(lista, mie[0], mie[1]); indici = i >= 0 ? [i] : []; pesi = [1]; }
  else if (typeof mie === 'string') {
    indici = []; pesi = [];
    for (let i = 0; i < n; i++) {
      if (nomeMano169(lista[i][0], lista[i][1]) === mie) { indici.push(i); pesi.push(dati.pesi[g][i]); }
    }
  } else throw new Error('mie deve essere [c1,c2], un indice o una mano a 169');
  if (!indici.length || indici[0] < 0 || indici[0] >= n) {
    return { giocatore, azioni, freq: null, ev: null, fuoriRange: true };
  }

  const freq = {}, ev = {};
  let totPeso = 0;
  for (const w of pesi) totPeso += w;
  for (let a = 0; a < nA; a++) {
    let f = 0, e = 0, pe = 0;
    for (let k = 0; k < indici.length; k++) {
      const i = indici[k], w = pesi[k] / totPeso;
      f += w * nodo.media[a * n + i];
      if (nodo.ev && Number.isFinite(nodo.ev[a * n + i])) { e += w * nodo.ev[a * n + i]; pe += w; }
    }
    freq[azioni[a].id] = f;
    ev[azioni[a].id] = pe > 0 ? e / pe : null;
  }
  return { giocatore, azioni, freq, ev };
}
