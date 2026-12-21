// Genera gli spot di allenamento preflop: sceglie la situazione e una mano "interessante"
// (più spesso quelle al bordo del range o miste, ma anche qualche mano facile).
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

function azioneMigliore(f) {
  let best = 'fold';
  for (const k of ['fold', 'call', 'raise']) if ((f[k] || 0) > (f[best] || 0)) best = k;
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
  if (!cacheStrat.has(k)) cacheStrat.set(k, strategia(spot));
  return cacheStrat.get(k);
}

export function chiaveSpot(spot) {
  return [spot.tipo, spot.hero, spot.villain || '', spot.caller || '', spot.altro || '', spot.ruolo || ''].join('-');
}

// il range con cui hero arriva a questo spot (per vs3bet: le mani con cui ha aperto, ecc.)
export function rangeDiArrivo(spot) {
  return rangeArrivo(spot);
}

export function generaSpotPreflop({ tipo = 'tutti', posizione = 'tutte', rng = Math.random } = {}) {
  let spots = spotValidi();
  if (tipo !== 'tutti') spots = spots.filter((s) => s.tipo === tipo);
  if (posizione !== 'tutte') spots = spots.filter((s) => s.hero === posizione);
  if (!spots.length) spots = spotValidi();
  // le aperture e le difese contro apertura sono le più frequenti al tavolo
  const pesoTipo = { rfi: 3, vsOpen: 3, vs3bet: 2, vs4bet: 1, squeeze: 1.5, vsSqueeze: 0.7 };
  // ogni tipo pesa per quanto è frequente al tavolo, diviso fra i suoi spot
  const quanti = {};
  for (const s of spots) quanti[s.tipo] = (quanti[s.tipo] || 0) + 1;
  const pesi = spots.map((s) => (pesoTipo[s.tipo] ?? 1) / quanti[s.tipo]);
  const spot = { ...pesca(spots, pesi, rng) };

  const strat = strategiaCache(spot);
  const arrivo = rangeDiArrivo(spot);
  const mani = [];
  const pesiMani = [];
  for (const m of TUTTE_LE_MANI) {
    const pArrivo = arrivo ? arrivo[m] || 0 : 1;
    if (pArrivo <= 0) continue;
    const f = strat.freq[m];
    const fMax = Math.max(f.fold || 0, f.call || 0, f.raise || 0);
    const b = bordo(strat, m);
    // poche mani banali (72o da UTG), molte al bordo o miste
    const interesse = 0.05 + 1.4 * b + 1.2 * (1 - fMax);
    mani.push(m);
    pesiMani.push(numeroCombo(m) * pArrivo * interesse);
  }
  const mano = pesca(mani, pesiMani, rng);
  const carte = comboACaso(mano, [], rng);
  return creaSpot(spot, mano, carte);
}

export function creaSpot(spot, mano, carte) {
  const strat = strategiaCache(spot);
  const azioni = strat.azioni.map((id) => ({ id, etichetta: nomeAzione(spot, id) }));
  const freq = {};
  for (const id of strat.azioni) freq[id] = strat.freq[mano][id] || 0;
  const b = bordo(strat, mano);
  return {
    modo: 'preflop',
    spot,
    mano,
    carte,
    azioni,
    freq,
    descrizione: descriviSpot(spot),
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
