// Progressi del giocatore: XP, livelli, ELO per modalità, serie, statistiche, errori da ripassare.
// Tutto salvato in localStorage (sul telefono resta nel browser/app installata), un blocco per profilo.
// I profili si possono esportare in un file di backup e reimportare (anche su un altro dispositivo).

import { nuoviTraguardi } from './traguardi.js';

const CHIAVE_VECCHIA = 'gto-trainer-v1'; // prima dei profili: un solo blocco di dati
const CHIAVE_PROFILI = 'gto-trainer-profili';
const chiaveDati = (id) => `gto-trainer-v1:${id}`;
export const AVATAR = ['🦈', '🐟', '🦊', '🐺', '🦉', '🐯', '🐼', '🦄', '🐉', '🤖', '🎩', '🃏'];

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

// --- Profili ----------------------------------------------------------------
const ls = typeof localStorage !== 'undefined' ? localStorage : null;

function leggiJSON(chiave) {
  try { const t = ls?.getItem(chiave); return t ? JSON.parse(t) : null; } catch (e) { return null; }
}
function scriviJSON(chiave, valore) {
  try { ls?.setItem(chiave, JSON.stringify(valore)); return true; } catch (e) { return false; }
}
function nuovoId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function caricaProfili() {
  let p = leggiJSON(CHIAVE_PROFILI);
  if (p?.elenco?.length) return p;
  // prima volta (o dati di prima dei profili): si crea il primo profilo e ci si spostano i dati vecchi
  const id = nuovoId();
  p = { attivo: id, elenco: [{ id, nome: 'Giocatore', avatar: '🦈', creato: Date.now(), nuovo: true }] };
  const vecchi = leggiJSON(CHIAVE_VECCHIA);
  if (vecchi) { scriviJSON(chiaveDati(id), vecchi); p.elenco[0].nuovo = false; }
  scriviJSON(CHIAVE_PROFILI, p);
  return p;
}

let profili = caricaProfili();
let dati = carica();

function carica() {
  const d = leggiJSON(chiaveDati(profili.attivo));
  return d ? { ...vuoto(), ...d, impostazioni: { ...vuoto().impostazioni, ...(d.impostazioni || {}) } } : vuoto();
}

export function salva() {
  if (!scriviJSON(chiaveDati(profili.attivo), dati)) {
    // spazio pieno: si accorciano le liste più pesanti e si riprova
    dati.errori = dati.errori.slice(0, 20);
    dati.storico = dati.storico.slice(0, 100);
    scriviJSON(chiaveDati(profili.attivo), dati);
  }
}

function salvaProfili() { scriviJSON(CHIAVE_PROFILI, profili); }

export function elencoProfili() { return profili.elenco; }
export function datiDi(id) { return id === profili.attivo ? dati : leggiJSON(chiaveDati(id)) || vuoto(); }
export function profiloAttivo() { return profili.elenco.find((p) => p.id === profili.attivo); }

export function cambiaProfilo(id) {
  if (!profili.elenco.some((p) => p.id === id)) return;
  profili.attivo = id;
  salvaProfili();
  dati = carica();
}

export function creaProfilo(nome, avatar = '🦈') {
  const id = nuovoId();
  profili.elenco.push({ id, nome: (nome || 'Giocatore').slice(0, 24), avatar, creato: Date.now() });
  profili.attivo = id;
  salvaProfili();
  dati = vuoto();
  salva();
  return id;
}

export function modificaProfilo({ nome, avatar }) {
  const p = profiloAttivo();
  if (nome != null) p.nome = nome.trim().slice(0, 24) || p.nome;
  if (avatar) p.avatar = avatar;
  delete p.nuovo;
  salvaProfili();
}

export function eliminaProfilo(id) {
  if (profili.elenco.length <= 1) return false;
  profili.elenco = profili.elenco.filter((p) => p.id !== id);
  try { ls?.removeItem(chiaveDati(id)); } catch (e) { /* niente */ }
  if (profili.attivo === id) profili.attivo = profili.elenco[0].id;
  salvaProfili();
  dati = carica();
  return true;
}

// Backup: un file JSON con profilo e progressi
export function esportaProfilo() {
  const p = profiloAttivo();
  p.ultimoBackup = Date.now();
  salvaProfili();
  return JSON.stringify({ app: 'gto-trainer', formato: 1, esportato: new Date().toISOString(), profilo: { nome: p.nome, avatar: p.avatar, creato: p.creato }, dati });
}

// Importa un backup come profilo nuovo (o sostituisce quello con lo stesso nome, se sostituisci = true)
export function importaProfilo(testo, { sostituisci = false } = {}) {
  let b;
  try { b = JSON.parse(testo); } catch (e) { throw new Error('Il file non è un backup valido.'); }
  if (b?.app !== 'gto-trainer' || !b.dati || typeof b.dati !== 'object') throw new Error('Il file non è un backup di GTO Trainer.');
  const nome = (b.profilo?.nome || 'Giocatore').slice(0, 24);
  const esistente = profili.elenco.find((p) => p.nome === nome);
  let id;
  if (sostituisci && esistente) {
    id = esistente.id;
  } else {
    id = nuovoId();
    profili.elenco.push({ id, nome: esistente ? `${nome} (backup)` : nome, avatar: b.profilo?.avatar || '🦈', creato: b.profilo?.creato || Date.now() });
  }
  profili.attivo = id;
  salvaProfili();
  dati = { ...vuoto(), ...b.dati };
  salva();
  return profiloAttivo();
}

// Chiede al browser di non cancellare i dati quando lo spazio scarseggia
export async function chiediSpazioPersistente() {
  try {
    if (navigator.storage?.persisted && await navigator.storage.persisted()) return true;
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch (e) { /* non supportato */ }
  return false;
}

export function stato() { return dati; }

export function azzera() {
  dati = vuoto();
  salva();
}

export function riassuntoProfilo(d) {
  const tot = (d.partite?.preflop || 0) + (d.partite?.postflop || 0) + (d.partite?.mano || 0);
  return { livello: livello(d.xp || 0).n, decisioni: tot };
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
