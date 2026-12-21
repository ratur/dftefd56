// Genera gli spot di allenamento preflop: sceglie la situazione e una mano "interessante"
// (più spesso quelle al bordo del range o miste, ma anche qualche mano facile).
//
// Profondità di stack: lo spot ha un campo opzionale `stack` (40, 60, 100, 150; default 100).
// generaSpotPreflop({ stack }) accetta un numero, una stringa ('40') o 'tutti' (a caso fra
// quelli disponibili). Se il motore dei range non conosce uno stack si ricade su 100bb.
import * as Range from '../motore/range.js';
import { strategia, rangeArrivo, spotValidi, descriviSpot, nomeAzione } from '../motore/range.js';
import { spiegaPreflop } from './spiegazioni.js';
import { comboACaso, vicini, numeroCombo, TUTTE_LE_MANI } from '../motore/carte.js';

export const TIPI = {
  tutti: 'Tutti',
  rfi: 'Apertura',
  vsOpen: 'Contro apertura',
  vs3bet: 'Contro 3bet',
  vs4bet: 'Contro 4bet',
  squeeze: 'Squeeze',
  vsSqueeze: 'Contro squeeze',
};

// --- Stack -------------------------------------------------------------------
export const STACK_DEFAULT = 100;

// gli stack che il motore dei range dichiara (se non li dichiara, solo 100bb)
export function stackDisponibili() {
  const l = Array.isArray(Range.STACK_DISPONIBILI) ? Range.STACK_DISPONIBILI.map(Number).filter(Number.isFinite) : [];
  return l.length ? l : [STACK_DEFAULT];
}

const stackFunzionanti = new Map();
// lo stack funziona davvero nel motore? (spotValidi lo accetta e la strategia si calcola)
export function stackFunziona(s) {
  if (s === STACK_DEFAULT) return true;
  if (stackFunzionanti.has(s)) return stackFunzionanti.get(s);
  let ok = false;
  try {
    const l = spotValidi(s);
    ok = Array.isArray(l) && l.length > 0 && !!strategia({ ...l[0], stack: s }).freq;
  } catch (e) { ok = false; }
  stackFunzionanti.set(s, ok);
  return ok;
}

// stack richiesto (numero, stringa, 'tutti') -> numero valido, oppure null per 'tutti'
export function leggiStack(stack) {
  if (stack == null || stack === '') return STACK_DEFAULT;
  if (stack === 'tutti' || stack === 'tutte') return null;
  const n = Number(stack);
  return stackDisponibili().includes(n) && stackFunziona(n) ? n : STACK_DEFAULT;
}

export function stackDello(spot) {
  const n = Number(spot && spot.stack);
  return Number.isFinite(n) && n > 0 ? n : STACK_DEFAULT;
}

// copia dello spot con il campo stack giusto: niente campo a 100bb (come spotValidi()),
// e se lo stack non è supportato si ricade su 100bb
export function conStack(spot, stack) {
  const s = leggiStack(stack ?? spot.stack) ?? STACK_DEFAULT;
  const out = { ...spot };
  delete out.stack;
  if (s !== STACK_DEFAULT) out.stack = s;
  return out;
}

// gli spot di una profondità; se il motore non la supporta, quelli a 100bb
export function spotDelloStack(stack) {
  const s = leggiStack(stack) ?? STACK_DEFAULT;
  if (s === STACK_DEFAULT) return spotValidi();
  try {
    const l = spotValidi(s);
    if (Array.isArray(l) && l.length) return l.map((x) => ({ ...x, stack: s }));
  } catch (e) { /* ricade su 100bb */ }
  return spotValidi();
}

// --- Strategia -----------------------------------------------------------------
function azioneMigliore(f) {
  let best = 'fold';
  for (const k of Object.keys(f || {})) if ((f[k] || 0) > (f[best] || 0)) best = k;
  return best;
}

// quanto la mano sta al bordo: frazione di vicini con azione migliore diversa
export function bordo(strat, mano) {
  const mia = azioneMigliore(strat.freq[mano]);
  const v = vicini(mano);
  if (!v.length) return 0;
  return v.filter((m) => azioneMigliore(strat.freq[m]) !== mia).length / v.length;
}

const cacheStrat = new Map();
export function strategiaCache(spot) {
  const k = chiaveSpot(spot);
  if (!cacheStrat.has(k)) {
    let s;
    try { s = strategia(spot); } catch (e) {
      // stack non ancora supportato dal motore: la stessa situazione a 100bb
      if (stackDello(spot) === STACK_DEFAULT) throw e;
      s = strategia(conStack(spot, STACK_DEFAULT));
    }
    cacheStrat.set(k, s);
  }
  return cacheStrat.get(k);
}

// chiave della situazione; lo stack entra nella chiave solo se non è quello di default
// (la categoria per l'ELO invece non lo contiene)
export function chiaveSpot(spot) {
  const k = [spot.tipo, spot.hero, spot.villain || '', spot.caller || '', spot.altro || '', spot.ruolo || ''].join('-');
  const s = stackDello(spot);
  return s !== STACK_DEFAULT ? s + '@' + k : k;
}

// il range con cui hero arriva a questo spot (per vs3bet: le mani con cui ha aperto, ecc.)
export function rangeDiArrivo(spot) {
  try { return rangeArrivo(spot); } catch (e) {
    if (stackDello(spot) === STACK_DEFAULT) throw e;
    return rangeArrivo(conStack(spot, STACK_DEFAULT));
  }
}

// testo dal motore (descrizione, nome azione); se lo stack non è supportato, a 100bb
function testoSicuro(f, spot) {
  try { return f(spot); } catch (e) {
    if (stackDello(spot) === STACK_DEFAULT) throw e;
    return f(conStack(spot, STACK_DEFAULT));
  }
}

// stack: profondità in bb (40, 60, 100, 150, oppure 'tutti'; default 100)
export function generaSpotPreflop({ tipo = 'tutti', posizione = 'tutte', stack = STACK_DEFAULT, rng = Math.random } = {}) {
  let st = leggiStack(stack);
  if (st == null) {
    const ok = stackDisponibili().filter(stackFunziona);
    st = ok[Math.floor(rng() * ok.length)] ?? STACK_DEFAULT;
  }
  const tuttiSpot = spotDelloStack(st);
  let spots = tuttiSpot;
  if (tipo !== 'tutti') spots = spots.filter((s) => s.tipo === tipo);
  if (posizione !== 'tutte') spots = spots.filter((s) => s.hero === posizione);
  if (!spots.length) spots = tuttiSpot;
  // le aperture e le difese contro apertura sono le più frequenti al tavolo
  const pesoTipo = { rfi: 3, vsOpen: 3, vs3bet: 2, vs4bet: 1, squeeze: 1.5, vsSqueeze: 0.7 };
  // ogni tipo pesa per quanto è frequente al tavolo, diviso fra i suoi spot
  const quanti = {};
  for (const s of spots) quanti[s.tipo] = (quanti[s.tipo] || 0) + 1;
  const pesi = spots.map((s) => (pesoTipo[s.tipo] ?? 1) / quanti[s.tipo]);
  const spot = conStack(pesca(spots, pesi, rng), st);

  const strat = strategiaCache(spot);
  const arrivo = rangeDiArrivo(spot);
  const mani = [];
  const pesiMani = [];
  for (const m of TUTTE_LE_MANI) {
    const pArrivo = arrivo ? arrivo[m] || 0 : 1;
    if (pArrivo <= 0) continue;
    const f = strat.freq[m];
    const fMax = Math.max(...strat.azioni.map((a) => f[a] || 0));
    const b = bordo(strat, m);
    // poche mani banali (72o da UTG), molte al bordo o miste
    const interesse = 0.05 + 1.4 * b + 1.2 * (1 - fMax);
    mani.push(m);
    pesiMani.push(numeroCombo(m) * pArrivo * interesse);
  }
  const mano = mani.length ? pesca(mani, pesiMani, rng) : 'AA';
  const carte = comboACaso(mano, [], rng);
  return creaSpot(spot, mano, carte);
}

export function creaSpot(spotDato, mano, carte) {
  // spot di un ripasso vecchio o con uno stack che il motore non conosce: si normalizza
  const spot = conStack(spotDato);
  const strat = strategiaCache(spot);
  const azioni = strat.azioni.map((id) => ({ id, etichetta: testoSicuro((s) => nomeAzione(s, id), spot) }));
  const freq = {};
  for (const id of strat.azioni) freq[id] = strat.freq[mano][id] || 0;
  const b = bordo(strat, mano);
  return {
    modo: 'preflop',
    spot,
    stack: stackDello(spot),
    mano,
    carte,
    azioni,
    freq,
    descrizione: testoSicuro(descriviSpot, spot),
    spiegazione: spiegaPreflop(spot, mano, freq),
    categoria: `pre:${spot.tipo}:${spot.hero}`,
    difficoltaExtra: 450 * b - 150,
  };
}

function pesca(lista, pesi, rng) {
  const tot = pesi.reduce((a, b) => a + b, 0);
  let r = rng() * tot;
  for (let i = 0; i < lista.length; i++) {
    r -= pesi[i];
    if (r <= 0) return lista[i];
  }
  return lista[lista.length - 1];
}
