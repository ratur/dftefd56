// Dai risultati del solver (tools/preflop/risultati/stack-S.json) al file dati
// dell'app src/motore/range-S.js, leggero: per ogni spot il range di rilancio e
// quello di call in notazione testuale ('AA, KK:0.85, A2s-A5s:0.4'), frequenze a
// 2 decimali; il fold è quel che resta.
//
// Uso:  node tools/preflop/esporta.mjs [--stack 100 | --tutti] [--da dir]
//
// Pulizia delle frequenze: sotto il 3% si arrotonda a 0, sopra il 97% a 1 (rumore
// della convergenza); poi, perché i sotto-alberi siano coerenti, negli spot
// vs3bet, vs4bet e vsSqueeze dell'apritore le mani che non arrivano allo spot (cioè
// fuori dal range di apertura / 3bet già pulito) foldano sempre. Per il caller
// contro uno squeeze si tiene anche la risposta delle mani che non chiamerebbero
// mai l'apertura (AA, KK...), come nei range scritti a mano.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TUTTE_LE_MANI } from '../../src/motore/carte.js';

const QUI = path.dirname(fileURLToPath(import.meta.url));
const RADICE = path.resolve(QUI, '..', '..');
const R = '23456789TJQKA';

function argomenti() {
  const a = process.argv.slice(2);
  const o = { stack: [100], da: QUI };
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '--stack') o.stack = [Number(a[++i])];
    else if (a[i] === '--tutti') o.stack = [40, 60, 100, 150];
    else if (a[i] === '--da') o.da = path.resolve(a[++i]);
  }
  return o;
}

// stessa chiave di src/motore/range.js
function chiave(s) {
  let k = s.tipo + '|' + s.hero + '|' + (s.villain || '');
  if (s.tipo === 'squeeze') k += '|' + s.caller;
  if (s.tipo === 'vsSqueeze') k += '|' + s.altro + '|' + s.ruolo;
  return k;
}

function pulisci(f) {
  // f: frequenze delle azioni di una mano (fold per primo)
  const g = f.map((x) => (x < 0.03 ? 0 : x > 0.97 ? 1 : Math.round(x * 100) / 100));
  // il fold prende il resto
  let resto = 1;
  for (let a = 1; a < g.length; a++) resto -= g[a];
  if (resto < 0) {
    // troppo: si toglie dall'azione più grande
    let k = 1;
    for (let a = 1; a < g.length; a++) if (g[a] > g[k]) k = a;
    g[k] = Math.round((g[k] + resto) * 100) / 100;
    resto = 0;
  }
  g[0] = Math.round(resto * 100) / 100;
  return g;
}

// testo compatto di un range { mano: peso }
export function testoRange(pesi) {
  const tok = [];
  const fmt = (p) => (p >= 1 ? '' : ':' + String(Math.round(p * 100) / 100).replace(/^0\./, '0.'));
  // coppie dall'alto
  const coppie = [];
  for (let r = 12; r >= 0; r--) coppie.push(R[r] + R[r]);
  sequenze(coppie, pesi, tok, (a, b, top) => (a === b ? a : top ? b + '+' : b + '-' + a), fmt);
  for (const tipo of ['s', 'o']) {
    for (let alto = 12; alto >= 1; alto--) {
      const lista = [];
      for (let basso = alto - 1; basso >= 0; basso--) lista.push(R[alto] + R[basso] + tipo);
      sequenze(lista, pesi, tok, (a, b, top) => (a === b ? a : top ? b + '+' : b + '-' + a), fmt);
    }
  }
  return tok.join(', ');
}

// raggruppa le mani consecutive (dalla più alta) con lo stesso peso
function sequenze(lista, pesi, tok, nome, fmt) {
  let i = 0;
  while (i < lista.length) {
    const p = pesi[lista[i]] || 0;
    if (!(p > 0)) { i++; continue; }
    let j = i;
    while (j + 1 < lista.length && (pesi[lista[j + 1]] || 0) === p) j++;
    tok.push(nome(lista[i], lista[j], i === 0) + fmt(p));
    i = j + 1;
  }
}

function esporta(S, da) {
  const file = path.join(da, 'risultati', `stack-${S}.json`);
  const dati = JSON.parse(fs.readFileSync(file, 'utf8'));
  const pulite = {};
  for (const k in dati.spot) {
    const x = dati.spot[k];
    pulite[chiave(x.spot)] = { spot: x.spot, azioni: x.azioni, freq: x.freq.map(pulisci) };
  }
  const idx = (x, a) => x.azioni.indexOf(a);
  const arrivo = (s) => {
    if (s.tipo === 'vs3bet') return { k: chiave({ tipo: 'rfi', hero: s.hero }), a: 'raise' };
    if (s.tipo === 'vs4bet') return { k: chiave({ tipo: 'vsOpen', hero: s.hero, villain: s.villain }), a: 'raise' };
    if (s.tipo === 'vsSqueeze' && s.ruolo === 'apritore') return { k: chiave({ tipo: 'rfi', hero: s.hero }), a: 'raise' };
    return null;
  };
  const out = {};
  for (const k in pulite) {
    const x = pulite[k];
    const arr = arrivo(x.spot);
    const prima = arr ? pulite[arr.k] : null;
    const raise = {}, call = {};
    TUTTE_LE_MANI.forEach((m, h) => {
      let f = x.freq[h];
      if (prima && !(prima.freq[h][idx(prima, arr.a)] > 0)) f = f.map((_, a) => (a === 0 ? 1 : 0));
      const ir = idx(x, 'raise'), ic = idx(x, 'call');
      if (ir >= 0 && f[ir] > 0) raise[m] = f[ir];
      if (ic >= 0 && f[ic] > 0) call[m] = f[ic];
    });
    out[k] = { raise: testoRange(raise), call: testoRange(call) };
    if (!x.azioni.includes('raise')) out[k].soloCall = true;
  }
  const righe = [];
  righe.push('// Generato da tools/preflop/esporta.mjs: non modificare a mano (rigenera col solver).');
  righe.push(`// Range preflop 6-max a ${S}bb dal solver di tools/preflop (CFR, ${dati.iterazioni} iterazioni).`);
  righe.push('// Per ogni spot: raise e call in notazione testuale, il fold è quel che resta.');
  righe.push('// soloCall: lo spot non ha rilancio (l\'avversario è già all-in).');
  righe.push('');
  righe.push(`export const STACK = ${S};`);
  righe.push(`export const INFO = ${JSON.stringify({ iterazioni: dati.iterazioni, taglie: dati.taglie, rake: dati.rake })};`);
  righe.push('');
  righe.push('export const SPOT = {');
  for (const k of Object.keys(out).sort()) {
    const v = out[k];
    righe.push(`  '${k}': {`);
    righe.push(`    raise: '${v.raise}',`);
    righe.push(`    call: '${v.call}',${v.soloCall ? '\n    soloCall: true,' : ''}`);
    righe.push('  },');
  }
  righe.push('};');
  righe.push('');
  const dest = path.join(RADICE, 'src', 'motore', `range-${S}.js`);
  fs.writeFileSync(dest, righe.join('\n'));
  console.log(`scritto ${dest}: ${Object.keys(out).length} spot, ${(fs.statSync(dest).size / 1024).toFixed(0)} KB`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const o = argomenti();
  for (const S of o.stack) esporta(S, o.da);
}
