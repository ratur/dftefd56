// Progressi del giocatore: XP, livelli, ELO per modalità, serie, statistiche, errori da ripassare.
// Tutto salvato in localStorage (sul telefono resta nel browser/app installata).

import { nuoviTraguardi } from './traguardi.js';

const CHIAVE = 'gto-trainer-v1';

export const MODI = {
  preflop: 'Preflop',
  postflop: 'Postflop',
  mano: 'Mano completa',
};

export const TITOLI = [
  [1, 'Pesce'],
  [3, 'Turista'],
  [6, 'Ricreativo'],
  [10, 'Regolare'],
  [15, 'Grinder'],
  [21, 'Reg dei micro'],
  [28, 'Squalo'],
  [36, 'Crusher'],
  [45, 'High stakes'],
  [55, 'Leggenda'],
  [70, 'Solver umano'],
];

export const ESITI = {
  perfetto: { nome: 'Perfetto', xp: 10, colore: 'verde' },
  corretto: { nome: 'Corretto', xp: 7, colore: 'verde' },
  impreciso: { nome: 'Impreciso', xp: 3, colore: 'giallo' },
  errore: { nome: 'Errore', xp: 1, colore: 'rosso' },
};

export const OBIETTIVO_GIORNO = 25;

function oggi() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function giorniFra(a, b) {
  return Math.round((new Date(b) - new Date(a)) / 86400000);
}

function vuoto() {
  return {
    xp: 0,
    elo: { preflop: 1000, postflop: 1000, mano: 1000 },
    partite: { preflop: 0, postflop: 0, mano: 0 },
    serie: 0,
    serieMigliore: 0,
    giorni: {}, // data -> { decisioni, punti }
    ultimoGiorno: null,
    giorniDiFila: 0,
    categorie: {}, // chiave categoria -> { n, punti, errori }
    errori: [], // spot da ripassare
    storico: [], // ultime decisioni
    mani: { giocate: 0, bb: 0, aderenzaTot: 0 },
    impostazioni: { suoni: true, vibrazione: true },
    traguardi: {}, // id -> quando è stato sbloccato
  };
}

let dati = carica();

function carica() {
  try {
    const t = typeof localStorage !== 'undefined' && localStorage.getItem(CHIAVE);
    if (t) return { ...vuoto(), ...JSON.parse(t) };
  } catch (e) { /* dati rovinati: si riparte */ }
  return vuoto();
}

export function salva() {
  try { localStorage.setItem(CHIAVE, JSON.stringify(dati)); } catch (e) { /* pieno o privato */ }
}

export function stato() { return dati; }

export function azzera() {
  dati = vuoto();
  salva();
}

// --- Livelli -------------------------------------------------------------
// XP necessari per passare dal livello n al n+1: crescono piano.
export function xpPerLivello(n) {
  return Math.round(80 + 30 * Math.pow(n, 1.35));
}

export function livello(xp = dati.xp) {
  let n = 1;
  let resto = xp;
  while (resto >= xpPerLivello(n)) {
    resto -= xpPerLivello(n);
    n++;
  }
  return { n, dentro: resto, serve: xpPerLivello(n), titolo: titoloDi(n) };
}

export function titoloDi(n) {
  let t = TITOLI[0][1];
  for (const [min, nome] of TITOLI) if (n >= min) t = nome;
  return t;
}

export function eloMedio() {
  const e = dati.elo;
  const p = dati.partite;
  const tot = p.preflop + p.postflop + p.mano;
  if (!tot) return 1000;
  return Math.round((e.preflop * p.preflop + e.postflop * p.postflop + e.mano * p.mano) / tot);
}

export function gradoElo(elo) {
  if (elo < 900) return 'Principiante';
  if (elo < 1100) return 'Base';
  if (elo < 1300) return 'Intermedio';
  if (elo < 1500) return 'Avanzato';
  if (elo < 1700) return 'Esperto';
  if (elo < 1900) return 'Maestro';
  return 'Gran maestro GTO';
}

// --- Valutazione di una scelta ---------------------------------------------
// freq: { azione: frequenza GTO }, scelta: id azione
export function valutaScelta(freq, scelta) {
  const valori = Object.values(freq);
  const fMax = Math.max(...valori);
  const fScelta = freq[scelta] || 0;
  const migliore = Object.keys(freq).find((k) => freq[k] === fMax);
  const punteggio = fMax > 0 ? Math.min(1, fScelta / fMax) : 0;
  let esito;
  if (fScelta >= fMax - 1e-9) esito = 'perfetto';
  else if (fScelta >= 0.25 || punteggio >= 0.6) esito = 'corretto';
  else if (fScelta >= 0.08) esito = 'impreciso';
  else esito = 'errore';
  return { esito, punteggio, fScelta, fMax, migliore };
}

// Difficoltà di uno spot (scala ELO). Due ingredienti:
// - quanto è facile "azzeccarla a caso": se tutte le azioni sono giocate spesso (mix) lo spot perdona;
// - extra: quanto la mano è al bordo del range (preflop) o quanto è avanti la strada (postflop).
export function punteggioACaso(freq) {
  const v = Object.values(freq);
  const fMax = Math.max(...v);
  return v.reduce((a, f) => a + Math.min(1, f / fMax), 0) / v.length;
}

export function difficolta(freq, extra = 0) {
  return Math.round(350 + 800 * (1 - punteggioACaso(freq)) + extra);
}

// Punteggio ELO di una scelta: 1 per l'azione preferita, alto per un'azione del mix, 0 per un errore netto.
export function punteggioElo(v) {
  if (v.fScelta < 0.08) return 0;
  return v.punteggio;
}

// --- Registrazione ---------------------------------------------------------
// voce: { modo, categoria, freq, scelta, difficolta, descrizione, ripasso (dati per rifarlo) }
export function registra(voce) {
  const v = valutaScelta(voce.freq, voce.scelta);
  const modo = voce.modo;
  const R = dati.elo[modo];
  const D = voce.difficolta ?? difficolta(voce.freq);
  const atteso = 1 / (1 + Math.pow(10, (D - R) / 400));
  const K = dati.partite[modo] < 40 ? 36 : 18;
  // il punteggio ELO premia molto il "giusto" e punisce l'errore netto
  const s = punteggioElo(v);
  const deltaElo = Math.round(K * (s - atteso));
  dati.elo[modo] = Math.max(100, R + deltaElo);
  dati.partite[modo]++;

  // serie di risposte giuste
  if (v.esito === 'perfetto' || v.esito === 'corretto') dati.serie++;
  else dati.serie = 0;
  dati.serieMigliore = Math.max(dati.serieMigliore, dati.serie);

  // XP: base per esito, più difficoltà e serie
  const lvPrima = livello().n;
  const base = ESITI[v.esito].xp;
  const moltDiff = 1 + Math.max(0, D - 1000) / 1000;
  const moltSerie = 1 + Math.min(0.5, Math.floor(dati.serie / 5) * 0.1);
  const xp = Math.max(1, Math.round(base * moltDiff * moltSerie));
  dati.xp += xp;
  const lvDopo = livello().n;

  // giorni
  const g = oggi();
  if (dati.ultimoGiorno !== g) {
    if (dati.ultimoGiorno && giorniFra(dati.ultimoGiorno, g) === 1) dati.giorniDiFila++;
    else dati.giorniDiFila = 1;
    dati.ultimoGiorno = g;
  }
  const gg = (dati.giorni[g] ||= { decisioni: 0, punti: 0 });
  gg.decisioni++;
  gg.punti += v.punteggio;
  const obiettivoAppenaRaggiunto = gg.decisioni === OBIETTIVO_GIORNO;
  if (obiettivoAppenaRaggiunto) dati.xp += 50;

  // categorie
  const c = (dati.categorie[voce.categoria] ||= { n: 0, punti: 0, errori: 0, modo });
  c.n++;
  c.punti += v.punteggio;
  if (v.esito === 'errore') c.errori++;

  // errori da ripassare (anche gli imprecisi)
  if (voce.ripasso && (v.esito === 'errore' || v.esito === 'impreciso')) {
    dati.errori.unshift({ ...voce.ripasso, modo, quando: Date.now(), descrizione: voce.descrizione });
    dati.errori = dati.errori.slice(0, 60);
  }

  dati.storico.unshift({
    t: Date.now(), modo, categoria: voce.categoria, scelta: voce.scelta,
    esito: v.esito, punteggio: +v.punteggio.toFixed(3), d: voce.descrizione,
  });
  dati.storico = dati.storico.slice(0, 300);
  const traguardi = sblocca();
  salva();

  return {
    traguardi,
    ...v, xp, deltaElo, elo: dati.elo[modo], difficolta: D,
    salitoDiLivello: lvDopo > lvPrima ? lvDopo : null,
    obiettivoAppenaRaggiunto, serie: dati.serie,
  };
}

export function togliErrore(indice) {
  dati.errori.splice(indice, 1);
  salva();
}

export function registraManoFinita(bb, aderenza) {
  dati.mani.giocate++;
  dati.mani.bb += bb;
  dati.mani.aderenzaTot += aderenza;
  const bonus = Math.round(15 * aderenza);
  dati.xp += bonus;
  const traguardi = sblocca();
  salva();
  return { bonus, traguardi };
}

// segna i traguardi appena raggiunti e li restituisce (ognuno dà XP in base al livello)
const XP_TRAGUARDO = { bronzo: 25, argento: 60, oro: 150 };
function sblocca() {
  dati.traguardi ||= {};
  const nuovi = nuoviTraguardi(dati);
  for (const t of nuovi) {
    dati.traguardi[t.id] = Date.now();
    dati.xp += XP_TRAGUARDO[t.livello] || 25;
  }
  return nuovi;
}

export { XP_TRAGUARDO };

export function decisioniOggi() {
  return dati.giorni[oggi()]?.decisioni || 0;
}

export function ultimiGiorni(n = 7) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const g = dati.giorni[k];
    out.push({ giorno: k, decisioni: g?.decisioni || 0, precisione: g ? g.punti / g.decisioni : null });
  }
  return out;
}

export function impostazione(nome, valore) {
  if (valore !== undefined) { dati.impostazioni[nome] = valore; salva(); }
  return dati.impostazioni[nome];
}
