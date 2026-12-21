// Flop e configurazioni della libreria pre-risolta (lo usa tools/presolvi.mjs).
//
// ---------------------------------------------------------------------------
// QUALI FLOP
//
// I 22100 flop possibili diventano 1755 flop strategicamente diversi se si ignora il nome dei
// semi (isomorfismo: Kd7d2c è lo stesso spot di Ks7s2h). Risolverli tutti per 10 configurazioni
// è troppo per un PC normale, quindi se ne sceglie un sottoinsieme rappresentativo, come i
// "subset" dei siti di solver.
//
// Metodo (scegliSottoinsieme): medoidi pesati. Ogni flop canonico pesa quanti flop veri
// rappresenta (4, 12 o 24 combinazioni di semi...). Si scelgono K flop che rendono minima la
// distanza media (pesata per frequenza) fra un flop qualsiasi e il flop scelto più vicino, con
// la STESSA distanza che usa l'app (distanzaFlop di src/solver/libreria.js: classe di semi
// monotone/bicolore/arcobaleno e accoppiamento obbligatori, ranghi con più peso sulle carte alte,
// asso sì/no, connessione = finestre di scala, posizione delle due carte dello stesso seme).
// Algoritmo: greedy (si aggiunge ogni volta il flop che riduce di più la distanza media) e poi
// qualche giro di scambi (PAM). Ogni classe di semi x accoppiamento ha almeno un flop, e la
// ripartizione fra classi viene da sé, in proporzione a frequenza e varietà interna.
// Il risultato è deterministico; il sottoinsieme usato è congelato in SOTTOINSIEME qui sotto
// (rigeneralo con: node tools/flop.mjs --rigenera 120) così i file già risolti non cambiano nome.
//
// ---------------------------------------------------------------------------
// QUALI CONFIGURAZIONI
//
// Le stesse di CONFIGURAZIONI in src/postflop/spot.js, con piatto e stack calcolati allo stesso
// modo (preparaPreflop), in ordine di frequenza nell'app. Solo stack da 100bb: con stack diversi
// (filtro stack dell'app) la libreria non trova il piatto giusto e l'app usa l'approssimazione.
//
// ---------------------------------------------------------------------------
// QUALI MISURE
//
// Le stesse che l'app propone al flop (src/postflop/misure.js: 33% e 75%, all-in solo con SPR ≤ 2,
// rilancio 3x), così ogni bottone del flop ha il suo nodo. L'albero resta piccolo per stare nei
// ~20 minuti a flop: un rilancio al flop e al turn, nessuno al river, e al turn e al river solo la
// puntata 75% (vedi taglieLibreria). Nell'app al flop si possono fare fino a 2 rilanci: di fronte
// a una 3bet sul flop la libreria non ha il nodo e si usa l'approssimazione.

import { RANGHI, SEMI } from '../src/motore/carte.js';
import { rangeDopo, tagliaRilancio } from '../src/motore/range.js';
import { formaCanonica, struttura, distanzaFlop, ORDINE_POSTFLOP, nomeConfigurazione } from '../src/solver/libreria.js';
import { TAGLIE_LIBRERIA, MAX_RILANCI_LIBRERIA } from '../src/postflop/misure.js';

/** Taglie e rilanci con cui si risolvono i flop della libreria (le passa tools/presolvi.mjs). */
export function taglieLibreria() {
  return { taglie: TAGLIE_LIBRERIA, maxRilanci: MAX_RILANCI_LIBRERIA };
}

// ---------------------------------------------------------------------------
// Flop

/** Tutti i flop canonici con il numero di flop veri che rappresentano (somma 22100). */
export function flopCanonici() {
  const mazzo = [];
  for (const r of RANGHI) for (const s of SEMI) mazzo.push(r + s);
  const pesi = new Map();
  for (let i = 0; i < 52; i++) for (let j = i + 1; j < 52; j++) for (let k = j + 1; k < 52; k++) {
    const f = formaCanonica([mazzo[i], mazzo[j], mazzo[k]]).flop;
    pesi.set(f, (pesi.get(f) || 0) + 1);
  }
  return [...pesi.entries()].map(([flop, peso]) => ({ flop, peso }));
}

/** Medoidi pesati: K flop rappresentativi (vedi il commento in cima). */
export function scegliSottoinsieme(K = 120, { giriScambi = 3, log = () => {} } = {}) {
  const tutti = flopCanonici();
  const n = tutti.length;
  const st = tutti.map((x) => struttura(x.flop));
  const w = Float64Array.from(tutti.map((x) => x.peso));
  const D = new Float32Array(n * n);
  for (let i = 0; i < n; i++) for (let j = i; j < n; j++) {
    const d = distanzaFlop(st[i], st[j]);
    D[i * n + j] = d; D[j * n + i] = d;
  }
  const costo = (scelti) => {
    let s = 0;
    for (let i = 0; i < n; i++) {
      let m = Infinity;
      for (const j of scelti) if (D[i * n + j] < m) m = D[i * n + j];
      s += w[i] * m;
    }
    return s;
  };
  // greedy
  const scelti = [];
  const minD = new Float64Array(n).fill(2000);
  for (let k = 0; k < K; k++) {
    let best = -1, guadagno = -1;
    for (let j = 0; j < n; j++) {
      if (scelti.includes(j)) continue;
      let g = 0;
      for (let i = 0; i < n; i++) { const d = D[i * n + j]; if (d < minD[i]) g += w[i] * (minD[i] - d); }
      if (g > guadagno) { guadagno = g; best = j; }
    }
    scelti.push(best);
    for (let i = 0; i < n; i++) if (D[i * n + best] < minD[i]) minD[i] = D[i * n + best];
  }
  log('greedy: distanza media ' + (costo(scelti) / 22100).toFixed(3));
  // scambi (PAM): per ogni medoide prova a sostituirlo con ogni altro flop
  for (let giro = 0; giro < giriScambi; giro++) {
    let migliorato = false;
    for (let m = 0; m < K; m++) {
      // distanza più vicina senza il medoide m
      const senza = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        let d1 = Infinity;
        for (let t = 0; t < K; t++) if (t !== m) { const d = D[i * n + scelti[t]]; if (d < d1) d1 = d; }
        senza[i] = d1;
      }
      let base = 0;
      for (let i = 0; i < n; i++) base += w[i] * Math.min(senza[i], D[i * n + scelti[m]]);
      let best = scelti[m], bestC = base;
      for (let j = 0; j < n; j++) {
        if (scelti.includes(j)) continue;
        let c = 0;
        for (let i = 0; i < n && c < bestC; i++) c += w[i] * Math.min(senza[i], D[i * n + j]);
        if (c < bestC - 1e-9) { bestC = c; best = j; }
      }
      if (best !== scelti[m]) { scelti[m] = best; migliorato = true; }
    }
    log('scambi giro ' + (giro + 1) + ': distanza media ' + (costo(scelti) / 22100).toFixed(3));
    if (!migliorato) break;
  }
  // ordine: dal flop che rappresenta più flop veri (per peso del suo "bacino") al meno
  const bacino = new Map(scelti.map((j) => [j, 0]));
  for (let i = 0; i < n; i++) {
    let jb = scelti[0];
    for (const j of scelti) if (D[i * n + j] < D[i * n + jb]) jb = j;
    bacino.set(jb, bacino.get(jb) + w[i]);
  }
  return scelti
    .map((j) => ({ flop: tutti[j].flop, peso: tutti[j].peso, bacino: bacino.get(j), classe: st[j].classe }))
    .sort((a, b) => b.bacino - a.bacino || (a.flop < b.flop ? -1 : 1));
}

// Sottoinsieme congelato: 120 flop canonici, in ordine di bacino (quanti flop veri rappresenta
// ciascuno). Generato con scegliSottoinsieme(120): distanza media da un flop qualsiasi al più
// vicino 3.69 (circa un rango di differenza sulla carta alta). Per classe: bicolore 47,
// arcobaleno 31, monotone 8, accoppiati bicolori 17, accoppiati arcobaleno 15, tris 2
// (frequenze vere: 46.6%, 31.1%, 5.2%, 8.5%, 8.5%, 0.2%).
export const SOTTOINSIEME = [
  'Js6h3s', 'Js9h3d', 'Ks7h4d', 'KsJh3d', 'QsTh5d', 'Ks7s4h', '8s5h2s', 'AsJh6s', '7s5h3d', '8s4h2d',
  '9s6h4d', 'Qs8h4d', 'QsTs4h', '9s7h3h', 'AsJh3h', 'AsQs8h', 'Js7h5h', 'Ks5h3h', 'Qs4s2h', 'Qs6h3s',
  'Ts4h2h', 'Ts8h4s', 'As7h4d', 'As8h5h', 'Js6h3d', 'Js7h5d', 'Js9s5h', 'Ks9h5h', 'KsJh6d', 'Qs8h6s',
  'Ts8h4d', '9s5s3h', 'Js8s5s', 'Ts8s3h', '7s5h3h', '9s7h2d', '9s7h5s', 'As7h4s', 'AsJh8d', 'AsQh3d',
  'Js9h7s', 'Ks9h7d', 'KsJh3s', 'KsJs7h', 'Qs5h2d', 'Qs8h3h', 'Ts6s4h', '8s6s5h', 'As9s3h', 'AsKs4h',
  'AsTh8h', 'KsTh7s', '6s5h3s', 'As9h3d', 'As9h6d', 'AsKhJs', 'AsQh6d', 'Js9h7d', 'JsTh3h', 'Ks9h2s',
  'QsJh6h', 'Ts4h2d', 'Ts8h7h', '5s3s3h', 'As6s3h', 'QsQh4d', '5s4h2d', '7s4s2h', '8s7h5d', '9s6s3s',
  'As5h2d', 'AsKhTd', 'Ks5h2d', 'QsJh9d', 'QsJh9h', 'QsTs8h', 'Ts8h7d', 'As4h2h', 'KsKhTd', 'KsQh5h',
  'Qs6h6d', '5s3h2h', '6s6h4d', '7s7h4s', '9s3h3d', '9s3s3h', 'KsQh9d', 'KsQhTs', 'AsQs7s', 'KsTs3s',
  'Qs3h3d', 'As8s3s', 'KsJs8s', 'Qs5s3s', '4s2h2d', '8s6h6d', '8s6s6h', 'AsAhJd', 'JsJh9d', 'KsKh9s',
  'Qs6s6h', 'QsQh4s', 'Ts8h8d', 'TsTh5d', '9s9h3s', 'AsAhJs', 'Qs3s3h', 'QsJsJh', 'TsTh8s', '7s4s3s',
  '8s8h3d', 'Js8s8h', 'JsJh5s', 'As6h6d', 'As8s8h', 'AsAh4d', 'AsAh4s', 'As3s3h', '5s5h5d', 'JsJhJd',
];

// ---------------------------------------------------------------------------
// Configurazioni

// Come CONFIGURAZIONI di src/postflop/spot.js (peso = frequenza nell'app).
const CONFIG_APP = [
  { tipo: 'singolo', apre: 'BTN', chiama: 'BB', peso: 30 },
  { tipo: 'singolo', apre: 'CO', chiama: 'BB', peso: 15 },
  { tipo: 'singolo', apre: 'SB', chiama: 'BB', peso: 12 },
  { tipo: 'singolo', apre: 'UTG', chiama: 'BB', peso: 10 },
  { tipo: '3bet', apre: 'CO', treBet: 'BTN', peso: 10 },
  { tipo: '3bet', apre: 'BTN', treBet: 'BB', peso: 7 },
  { tipo: 'singolo', apre: 'CO', chiama: 'BTN', peso: 6 },
  { tipo: 'singolo', apre: 'HJ', chiama: 'BB', peso: 5 },
  { tipo: '3bet', apre: 'BTN', treBet: 'SB', peso: 5 },
  { tipo: 'singolo', apre: 'BTN', chiama: 'SB', peso: 4 },
];

/**
 * Le configurazioni pronte per il solver, in ordine di priorità:
 * { nome, tipo, aggressore, difensore, oop, ip, rangeOOP, rangeIP, pot, stack, peso }
 * Piatto e stack come preparaPreflop di spot.js.
 */
export function configurazioni() {
  const out = [];
  for (const cfg of CONFIG_APP) {
    const open = tagliaRilancio({ tipo: 'rfi', hero: cfg.apre });
    const rangeApre = rangeDopo({ tipo: 'rfi', hero: cfg.apre }, 'raise');
    let aggr, dif, rAggr, rDif, pot, stack;
    if (cfg.tipo === 'singolo') {
      const morto = (cfg.apre !== 'SB' && cfg.chiama !== 'SB' ? 0.5 : 0) + (cfg.apre !== 'BB' && cfg.chiama !== 'BB' ? 1 : 0);
      aggr = cfg.apre; dif = cfg.chiama;
      rAggr = rangeApre;
      rDif = rangeDopo({ tipo: 'vsOpen', hero: cfg.chiama, villain: cfg.apre }, 'call');
      pot = 2 * open + morto; stack = 100 - open;
    } else {
      const tre = tagliaRilancio({ tipo: 'vsOpen', hero: cfg.treBet, villain: cfg.apre });
      const morto = (cfg.apre !== 'SB' && cfg.treBet !== 'SB' ? 0.5 : 0) + (cfg.apre !== 'BB' && cfg.treBet !== 'BB' ? 1 : 0);
      aggr = cfg.treBet; dif = cfg.apre;
      rAggr = rangeDopo({ tipo: 'vsOpen', hero: cfg.treBet, villain: cfg.apre }, 'raise');
      rDif = rangeDopo({ tipo: 'vs3bet', hero: cfg.apre, villain: cfg.treBet }, 'call');
      pot = 2 * tre + morto; stack = 100 - tre;
    }
    if (!Object.keys(rAggr).length || !Object.keys(rDif).length) continue;
    const aggrIP = ORDINE_POSTFLOP[aggr] > ORDINE_POSTFLOP[dif];
    out.push({
      nome: nomeConfigurazione(cfg.tipo, aggr, dif), tipo: cfg.tipo, aggressore: aggr, difensore: dif,
      oop: aggrIP ? dif : aggr, ip: aggrIP ? aggr : dif,
      rangeOOP: aggrIP ? rDif : rAggr, rangeIP: aggrIP ? rAggr : rDif,
      pot: Math.round(pot * 100) / 100, stack: Math.round(stack * 100) / 100, peso: cfg.peso,
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Da riga di comando: node tools/flop.mjs [--rigenera K] [--configurazioni]

const qui = import.meta.url.replace(/\\/g, '/');
const lanciato = process.argv[1] && qui.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (lanciato) {
  const a = process.argv.slice(2);
  if (a.includes('--configurazioni')) {
    for (const c of configurazioni()) {
      const conta = (r) => Object.values(r).length;
      console.log(c.nome.padEnd(16), 'OOP', c.oop.padEnd(3), 'IP', c.ip.padEnd(3), 'pot', c.pot, 'stack', c.stack,
        'mani', conta(c.rangeOOP), '/', conta(c.rangeIP));
    }
  }
  const k = a.indexOf('--rigenera');
  if (k >= 0) {
    const K = Number(a[k + 1]) || 120;
    const t0 = Date.now();
    const sub = scegliSottoinsieme(K, { log: (s) => console.error(s) });
    console.error('fatto in ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
    const perClasse = {};
    for (const x of sub) perClasse[x.classe] = (perClasse[x.classe] || 0) + 1;
    console.error('per classe:', JSON.stringify(perClasse));
    const righe = [];
    for (let i = 0; i < sub.length; i += 10) righe.push('  ' + sub.slice(i, i + 10).map((x) => "'" + x.flop + "'").join(', ') + ',');
    console.log(righe.join('\n'));
  }
}
