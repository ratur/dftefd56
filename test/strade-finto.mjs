// Sostituto FINTO di src/solver/strade.js, solo per provare la pipeline della libreria
// (tools/presolvi.mjs --motore test/strade-finto.mjs e test/libreria.test.mjs) senza aspettare
// il solver vero. Stesse API, frequenze inventate ma deterministiche.

import { comboDi } from '../src/motore/carte.js';

function combo(range, board) {
  const out = [];
  for (const m in range) {
    if (!(range[m] > 0)) continue;
    for (const [a, b] of comboDi(m, board)) out.push(a + b);
  }
  return out;
}

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967296;
}

function freqFinte(lista, azioni, sale) {
  const out = {};
  for (const c of lista) {
    const f = azioni.map((a, i) => hash(c + sale + i) ** 2);
    const t = f.reduce((x, y) => x + y, 0);
    out[c] = f.map((x) => x / t);
  }
  return out;
}

export function risolviStrade({ board, rangeOOP, rangeIP, pot, stack, tempoMax = 0 }) {
  const t0 = Date.now();
  while (Date.now() - t0 < Math.min(tempoMax, 50)) { /* finge di lavorare */ }
  return { board, pot, stack, oop: combo(rangeOOP, board), ip: combo(rangeIP, board), sfruttabilita: 0.4, iterazioniFatte: 10, ms: Date.now() - t0 };
}

export function estraiPrimaStrada(sol) {
  const nodi = {};
  const metti = (percorso, g, azioni) => {
    const k = percorso.join(',');
    nodi[k] = { giocatore: g, azioni, etichette: azioni.map((a) => a), freq: freqFinte(g === 'OOP' ? sol.oop : sol.ip, azioni, k) };
  };
  const punta = ['check', 'bet33', 'bet75', 'allin'];
  const risposta = ['fold', 'call', 'raise', 'allin'];
  metti([], 'OOP', punta);
  metti(['check'], 'IP', punta);
  for (const b of ['bet33', 'bet75']) {
    metti([b], 'IP', risposta);
    metti(['check', b], 'OOP', risposta);
    metti([b, 'raise'], 'OOP', ['fold', 'call', 'allin']);
  }
  metti(['allin'], 'IP', ['fold', 'call']);
  metti(['check', 'allin'], 'OOP', ['fold', 'call']);
  return { board: sol.board, nodi, sfruttabilita: sol.sfruttabilita, meta: { pot: sol.pot, stack: sol.stack } };
}

export function strategiaDaEstratto(estratto, percorso, mie) {
  const nodo = estratto.nodi[percorso.join(',')];
  if (!nodo) throw new Error('nodo mancante');
  const f = nodo.freq[mie[0] + mie[1]] || nodo.freq[mie[1] + mie[0]];
  if (!f) return { azioni: nodo.azioni.map((id) => ({ id, etichetta: id, importo: 0 })), freq: null, fuoriRange: true };
  const freq = {};
  nodo.azioni.forEach((id, i) => { freq[id] = f[i]; });
  return { azioni: nodo.azioni.map((id) => ({ id, etichetta: id, importo: 0 })), freq };
}
