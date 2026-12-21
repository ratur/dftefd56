// Tabella di equity preflop 169x169 (all-in, cinque carte di board), con Monte Carlo.
//
// Uso:  node tools/preflop/equity.mjs [--campioni 60000] [--processi 8]
//
// Salva tools/preflop/equity-169.json:
//   { mani: [169 nomi, ordine TUTTE_LE_MANI],
//     eq:   [169*169] equity della mano i contro la mano j (pareggi a metà), 4 decimali,
//     w:    [169*169] combo compatibili (coppie di combo senza carte in comune),
//     campioni: N per coppia di mani }
// eq[i][j] + eq[j][i] = 1 per costruzione (si calcola una volta per coppia).
// Riprendibile: i blocchi di righe già calcolati stanno in tools/preflop/equity-parziale/
// e al giro dopo si saltano.

import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { TUTTE_LE_MANI } from '../../src/motore/carte.js';
import { valutaCodici } from '../../src/motore/valuta.js';

const QUI = path.dirname(fileURLToPath(import.meta.url));
const PARZIALE = path.join(QUI, 'equity-parziale');
const USCITA = path.join(QUI, 'equity-169.json');
const RANGHI = '23456789TJQKA';

// combo (codici 0..51 = rango*4 + seme) di una mano a 169
export function comboCodici(mano) {
  const a = RANGHI.indexOf(mano[0]), b = RANGHI.indexOf(mano[1]), tipo = mano[2];
  const out = [];
  if (a === b) {
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) out.push([a * 4 + i, b * 4 + j]);
  } else if (tipo === 's') {
    for (let i = 0; i < 4; i++) out.push([a * 4 + i, b * 4 + i]);
  } else {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (i !== j) out.push([a * 4 + i, b * 4 + j]);
  }
  return out;
}

function argomenti() {
  const a = process.argv.slice(2);
  const o = { campioni: 60000, processi: Math.max(1, Math.min(8, os.cpus().length - 2)) };
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '--campioni') o.campioni = Number(a[++i]);
    else if (a[i] === '--processi') o.processi = Number(a[++i]);
  }
  return o;
}

// ------------------------------------------------------------------ lavoratore
function lavora({ righe, campioni, seme }) {
  let s = seme >>> 0 || 1;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s; };
  const combo = TUTTE_LE_MANI.map(comboCodici);
  const c7a = new Int32Array(7), c7b = new Int32Array(7);
  const resto = new Int32Array(52);
  const out = {};
  for (const i of righe) {
    const riga = [];
    for (let j = i; j < 169; j++) {
      const coppie = [];
      for (const x of combo[i]) for (const y of combo[j]) {
        if (x[0] !== y[0] && x[0] !== y[1] && x[1] !== y[0] && x[1] !== y[1]) coppie.push([x, y]);
      }
      let vinte = 0;
      const per = Math.ceil(campioni / coppie.length);
      for (const [x, y] of coppie) {
        let n = 0;
        for (let c = 0; c < 52; c++) if (c !== x[0] && c !== x[1] && c !== y[0] && c !== y[1]) resto[n++] = c;
        c7a[0] = x[0]; c7a[1] = x[1]; c7b[0] = y[0]; c7b[1] = y[1];
        for (let k = 0; k < per; k++) {
          // 5 carte a caso dalle 48 rimaste (Fisher-Yates parziale)
          for (let t = 0; t < 5; t++) {
            const r = t + (rnd() % (48 - t));
            const tmp = resto[t]; resto[t] = resto[r]; resto[r] = tmp;
            c7a[2 + t] = resto[t]; c7b[2 + t] = resto[t];
          }
          const va = valutaCodici(c7a, 7), vb = valutaCodici(c7b, 7);
          vinte += va > vb ? 2 : va === vb ? 1 : 0;
        }
      }
      riga.push(vinte / (2 * per * coppie.length));
    }
    out[i] = riga;
  }
  return out;
}

if (!isMainThread) {
  parentPort.postMessage(lavora(workerData));
} else if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { campioni, processi } = argomenti();
  fs.mkdirSync(PARZIALE, { recursive: true });
  // blocchi di righe bilanciati: la riga i ha 169-i colonne
  const blocchi = [];
  for (let b = 0; b < 26; b++) blocchi.push([]);
  for (let i = 0; i < 169; i++) blocchi[i % 26].push(i);
  const daFare = blocchi.map((righe, b) => ({ righe, b })).filter(({ b }) =>
    !fs.existsSync(path.join(PARZIALE, `blocco-${b}-${campioni}.json`)));
  console.log(`equity 169x169: ${daFare.length} blocchi da fare su 26, ${campioni} campioni per coppia, ${processi} processi`);
  const t0 = Date.now();
  let prossimo = 0;
  await new Promise((fine, errore) => {
    let attivi = 0;
    const lancia = () => {
      if (prossimo >= daFare.length) { if (attivi === 0) fine(); return; }
      const { righe, b } = daFare[prossimo++];
      attivi++;
      const w = new Worker(fileURLToPath(import.meta.url), { workerData: { righe, campioni, seme: 12345 + b * 7919 } });
      w.on('message', (m) => {
        fs.writeFileSync(path.join(PARZIALE, `blocco-${b}-${campioni}.json`), JSON.stringify(m));
        console.log(`  blocco ${b} fatto (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
      });
      w.on('error', errore);
      w.on('exit', () => { attivi--; lancia(); });
    };
    for (let k = 0; k < processi; k++) lancia();
  });
  // unisci
  const eq = new Float64Array(169 * 169);
  for (let b = 0; b < 26; b++) {
    const m = JSON.parse(fs.readFileSync(path.join(PARZIALE, `blocco-${b}-${campioni}.json`), 'utf8'));
    for (const i in m) {
      const riga = m[i];
      for (let k = 0; k < riga.length; k++) {
        const j = Number(i) + k;
        eq[i * 169 + j] = riga[k];
        eq[j * 169 + Number(i)] = 1 - riga[k];
      }
    }
  }
  for (let i = 0; i < 169; i++) eq[i * 169 + i] = 0.5; // stessa mano contro se stessa: simmetrica
  const combo = TUTTE_LE_MANI.map(comboCodici);
  const w = [];
  for (let i = 0; i < 169; i++) for (let j = 0; j < 169; j++) {
    let n = 0;
    for (const x of combo[i]) for (const y of combo[j]) {
      if (x[0] !== y[0] && x[0] !== y[1] && x[1] !== y[0] && x[1] !== y[1]) n++;
    }
    w.push(n);
  }
  fs.writeFileSync(USCITA, JSON.stringify({
    mani: TUTTE_LE_MANI, campioni,
    eq: Array.from(eq, (x) => Math.round(x * 10000) / 10000), w,
  }));
  console.log(`salvato ${USCITA} in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
