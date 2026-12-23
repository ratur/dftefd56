// Progressi del giocatore: XP, livelli, ELO per modalità e per situazione, fasce, storico, serie,
// statistiche, errori da ripassare.
// Tutto salvato in localStorage (sul telefono resta nel browser/app installata), un blocco per profilo.
// I profili si possono esportare in un file di backup e reimportare (anche su un altro dispositivo).
//
// Formato dei dati (versione 2, vedi migra()):
//   xp, elo {preflop, postflop, mano}, partite {…}, serie, serieMigliore, giorni, ultimoGiorno,
//   giorniDiFila, categorie, errori, storico, mani, impostazioni, traguardi,
//   situazioni { idGruppo: { elo, n, perdita, nPerdita } },   ← nuovo
//   storicoElo { preflop|postflop|mano|medio: [{ g: 'AAAA-MM-GG', elo }] },   ← nuovo
//   versione: 2, migrazione: { quando, xpPrima, livelloPrima, xpDopo }   ← nuovo

import { nuoviTraguardi, migraTraguardi } from './traguardi.js';
import { assicuraMissioni, aggiornaMissioni, elencoMissioni } from './missioni.js';
import { nuovaSessione, aggiungiASessione, statoSessione as statoDellaSessione } from './sessioni.js';
import { SBLOCCHI, nuoviSblocchi, prossimoSblocco as prossimoSbloccoDa, avatarSbloccati } from './sblocchi.js';

const CHIAVE_VECCHIA = 'gto-trainer-v1'; // prima dei profili: un solo blocco di dati
const CHIAVE_PROFILI = 'gto-trainer-profili';
const chiaveDati = (id) => `gto-trainer-v1:${id}`;
export const VERSIONE_DATI = 2;
export const AVATAR = ['🦈', '🐟', '🦊', '🐺', '🦉', '🐯', '🐼', '🦄', '🐉', '🤖', '🎩', '🃏'];

export const MODI = {
  preflop: 'Preflop',
  postflop: 'Postflop',
  mano: 'Mano completa',
};

// Titoli per livello: con la curva nuova (un livello ogni ~170 decisioni dal 19 in poi) il 10 arriva
// dopo ~300 decisioni, il 20 dopo ~1600, il 40 dopo ~5000, il 60 dopo ~8400 (giocatore buono).
export const TITOLI = [
  [1, 'Pesce'],
  [3, 'Turista'],
  [6, 'Ricreativo'],
  [10, 'Regolare'],
  [15, 'Grinder'],
  [20, 'Reg dei micro'],
  [27, 'Squalo'],
  [34, 'Crusher'],
  [42, 'High stakes'],
  [51, 'Leggenda'],
  [60, 'Solver umano'],
];

export const ESITI = {
  perfetto: { nome: 'Perfetto', xp: 10, colore: 'verde' },
  corretto: { nome: 'Corretto', xp: 7, colore: 'verde' },
  impreciso: { nome: 'Impreciso', xp: 3, colore: 'giallo' },
  errore: { nome: 'Errore', xp: 1, colore: 'rosso' },
};

export const OBIETTIVO_GIORNO = 25;
export const XP_OBIETTIVO_GIORNO = 50;
export const DECISIONI_PROVVISORIO = 30;

function oggi() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function giorniFra(a, b) {
  return Math.round((new Date(b) - new Date(a)) / 86400000);
}

const num = (x, base = 0) => (Number.isFinite(Number(x)) && x !== null && x !== '' ? Number(x) : base);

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
    categorie: {}, // chiave categoria -> { n, punti, errori, modo, perdita }
    errori: [], // spot da ripassare
    storico: [], // ultime decisioni
    mani: { giocate: 0, bb: 0, aderenzaTot: 0 },
    impostazioni: { suoni: true, vibrazione: true },
    traguardi: {}, // id -> quando è stato sbloccato
    situazioni: {}, // id gruppo -> { elo, n, perdita, nPerdita }
    storicoElo: { preflop: [], postflop: [], mano: [], medio: [] },
    missioni: null, // vedi missioni.js (assicuraMissioni)
    tema: { ...TEMA_BASE }, // tavolo, dorso, cornice scelti fra gli sblocchi
    percorso: percorsoVuoto(), // il corso alla Duolingo (src/percorso/, docs/percorso-contratto.md)
    versione: VERSIONE_DATI,
  };
}

// --- Percorso ------------------------------------------------------------------
// dati.percorso: { esperienza, testFatto, unitaPartenza, livello, lezioni: { id: { stelle, volte,
//   ultima, errori } }, adesivi, unitaFinite, serieGiorni, serieMigliore, ultimoGiorno, xp, ripassi,
//   energia: { valore, aggiornata }, premium, monetizzazione, contatoreAllenamento, pubblicitaViste,
//   corso (versione dei capitoli, vedi migraCorso) }
// Le regole (sblocchi, stelle, XP di una lezione) sono in src/percorso/motore.js; qui solo il
// formato salvato e la registrazione degli XP nel profilo.
export const ESPERIENZE = ['mai', 'regole', 'amici', 'online', 'teoria'];

export function percorsoVuoto() {
  return {
    esperienza: null, testFatto: false, unitaPartenza: 1, livello: null,
    lezioni: {}, adesivi: [], unitaFinite: [],
    serieGiorni: 0, serieMigliore: 0, ultimoGiorno: null, xp: 0, ripassi: 0,
    energia: { valore: null, aggiornata: null }, // valore null = piena
    premium: false, monetizzazione: false, contatoreAllenamento: 0, pubblicitaViste: 0,
    corso: VERSIONE_CORSO,
  };
}

// --- Capitoli rifatti ------------------------------------------------------------------
// corso 2 (dicembre 2026): Carte e Combinazioni sono una sola unità, le altre scalano di uno e le
// aperture hanno un'unità tutta loro (la 5, nuova). Le unità dalla 6 in poi non cambiano.
// Le lezioni con lo stesso contenuto tengono le stelle; quelle tolte si perdono, ma nessuno torna
// indietro: chi aveva finito un'unità la trova superata. XP, serie e adesivi non si toccano.
export const VERSIONE_CORSO = 2;
const LEZIONI_CORSO_2 = {
  'u1-l3': 'u1-l1', 'u2-l1': 'u1-l2', 'u2-l2': 'u1-l3', 'u2-l3': 'u1-l4', 'u2-l4': 'u1-l5', 'u2-l6': 'u1-l6',
  'u3-l1': 'u2-l1', 'u3-l2': 'u2-l2', 'u3-l3': 'u2-l3', 'u3-l4': 'u2-l4', 'u3-l6': 'u2-l5',
  'u4-l1': 'u3-l1', 'u4-l2': 'u3-l2', 'u5-l1': 'u4-l1', 'u5-l2': 'u4-l2',
};
function migraCorso(p) {
  const numero = (id) => Number(/^u(\d+)/.exec(id)?.[1]) || 0;
  const fatta = (id) => p.lezioni[id]?.volte > 0;
  // unità vecchie 1-5 (sei lezioni l'una) finite, giocando o col test iniziale
  const finita = (n) => n < p.unitaPartenza || [1, 2, 3, 4, 5, 6].every((k) => fatta(`u${n}-l${k}`));
  const nuove = [finita(1) && finita(2), finita(3), finita(4), finita(5)];
  let partenza = 1;
  for (const ok of nuove) { if (!ok) break; partenza++; }
  // già oltre le prime cinque: resta dov'era, la 5 nuova si può fare quando si vuole
  const oltre = p.unitaPartenza >= 6 || Object.keys(p.lezioni).some((id) => numero(id) >= 6 && fatta(id));
  if (oltre) partenza = Math.max(6, p.unitaPartenza);
  const lezioni = {};
  for (const [id, l] of Object.entries(p.lezioni)) {
    if (numero(id) >= 1 && numero(id) <= 5) { if (LEZIONI_CORSO_2[id]) lezioni[LEZIONI_CORSO_2[id]] = l; } else lezioni[id] = l;
  }
  const ha = (u) => p.unitaFinite.includes(u);
  const unitaFinite = p.unitaFinite.filter((u) => !/^u[1-5]$/.test(u));
  if (ha('u1') && ha('u2')) unitaFinite.push('u1');
  if (ha('u3')) unitaFinite.push('u2');
  if (ha('u4')) unitaFinite.push('u3');
  if (ha('u5')) unitaFinite.push('u4');
  return { ...p, lezioni, unitaFinite, unitaPartenza: partenza, corso: VERSIONE_CORSO };
}

// completa (o ripara) il blocco percorso di un profilo: i profili di prima non ce l'hanno
export function normalizzaPercorso(p) {
  const base = percorsoVuoto();
  const src = p && typeof p === 'object' ? p : {};
  const out = { ...base, ...src };
  out.esperienza = ESPERIENZE.includes(src.esperienza) ? src.esperienza : null;
  out.testFatto = src.testFatto === true;
  out.unitaPartenza = Math.max(1, Math.floor(num(src.unitaPartenza, 1)));
  out.livello = typeof src.livello === 'string' ? src.livello : null;
  out.lezioni = {};
  if (src.lezioni && typeof src.lezioni === 'object') {
    for (const [id, l] of Object.entries(src.lezioni)) {
      if (!l || typeof l !== 'object') continue;
      out.lezioni[id] = {
        ...l,
        stelle: Math.max(0, Math.min(3, Math.floor(num(l.stelle)))),
        volte: Math.max(0, Math.floor(num(l.volte))),
        ultima: typeof l.ultima === 'string' ? l.ultima : null,
      };
    }
  }
  out.adesivi = Array.isArray(src.adesivi) ? [...new Set(src.adesivi.filter((x) => typeof x === 'string'))] : [];
  out.unitaFinite = Array.isArray(src.unitaFinite) ? [...new Set(src.unitaFinite.filter((x) => typeof x === 'string'))] : [];
  for (const k of ['serieGiorni', 'serieMigliore', 'xp', 'ripassi', 'contatoreAllenamento', 'pubblicitaViste']) out[k] = Math.max(0, Math.floor(num(src[k])));
  out.serieMigliore = Math.max(out.serieMigliore, out.serieGiorni);
  out.ultimoGiorno = typeof src.ultimoGiorno === 'string' ? src.ultimoGiorno : null;
  const e = src.energia && typeof src.energia === 'object' ? src.energia : {};
  out.energia = {
    valore: Number.isFinite(e.valore) ? Math.max(0, e.valore) : null,
    aggiornata: Number.isFinite(e.aggiornata) ? e.aggiornata : null,
  };
  out.premium = src.premium === true;
  out.monetizzazione = src.monetizzazione === true;
  const vecchio = p && typeof p === 'object' && !(num(src.corso) >= VERSIONE_CORSO);
  out.corso = Math.max(VERSIONE_CORSO, Math.floor(num(src.corso, VERSIONE_CORSO)));
  return vecchio ? migraCorso(out) : out;
}

const TEMA_BASE = { tavolo: 'classico', dorso: 'classico', cornice: 'classico' };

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

// caricati in fondo al modulo, quando tutte le costanti (curva, fasce, gruppi) esistono già
let profili;
let dati;
// blocco da 20 decisioni in corso: solo in memoria, riparte a ogni cambio di profilo
let sessione = nuovaSessione();

// dopo ogni cambio dei dati attivi: sessione nuova e missioni di oggi pronte
function preparaProfilo() {
  sessione = nuovaSessione();
  assicuraMissioni(dati, oggi(), puntiDeboli(3, dati));
}

function carica() {
  const d = leggiJSON(chiaveDati(profili.attivo));
  if (!d) return vuoto();
  const pronto = normalizza(d);
  if (pronto.migrazione?.appenaFatta) {
    delete pronto.migrazione.appenaFatta;
    scriviJSON(chiaveDati(profili.attivo), pronto);
  }
  return pronto;
}

export function salva() {
  if (!scriviJSON(chiaveDati(profili.attivo), dati)) {
    // spazio pieno: si accorciano le liste più pesanti e si riprova
    dati.errori = dati.errori.slice(0, 20);
    dati.storico = dati.storico.slice(0, 100);
    for (const k of Object.keys(dati.storicoElo || {})) dati.storicoElo[k] = dati.storicoElo[k].slice(-120);
    scriviJSON(chiaveDati(profili.attivo), dati);
  }
}

function salvaProfili() { scriviJSON(CHIAVE_PROFILI, profili); }

export function elencoProfili() { return profili.elenco; }
export function datiDi(id) {
  if (id === profili.attivo) return dati;
  const d = leggiJSON(chiaveDati(id));
  return d ? normalizza(d) : vuoto();
}
export function profiloAttivo() { return profili.elenco.find((p) => p.id === profili.attivo); }

export function cambiaProfilo(id) {
  if (!profili.elenco.some((p) => p.id === id)) return;
  profili.attivo = id;
  salvaProfili();
  dati = carica();
  preparaProfilo();
  salva();
}

export function creaProfilo(nome, avatar = '🦈') {
  const id = nuovoId();
  profili.elenco.push({ id, nome: (nome || 'Giocatore').slice(0, 24), avatar, creato: Date.now() });
  profili.attivo = id;
  salvaProfili();
  dati = vuoto();
  preparaProfilo();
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
  preparaProfilo();
  return true;
}

// Backup: un file JSON con profilo e progressi
export function esportaProfilo() {
  const p = profiloAttivo();
  p.ultimoBackup = Date.now();
  salvaProfili();
  return JSON.stringify({ app: 'gto-trainer', formato: 1, esportato: new Date().toISOString(), profilo: { nome: p.nome, avatar: p.avatar, creato: p.creato }, dati });
}

// Importa un backup come profilo nuovo (o sostituisce quello con lo stesso nome, se sostituisci = true).
// Un backup vecchio (versione 1) passa dalla stessa migrazione del caricamento.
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
  dati = normalizza(b.dati);
  if (dati.migrazione?.appenaFatta) delete dati.migrazione.appenaFatta;
  preparaProfilo();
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
  preparaProfilo();
  salva();
}

export function riassuntoProfilo(d) {
  const tot = num(d.partite?.preflop) + num(d.partite?.postflop) + num(d.partite?.mano);
  return { livello: livello(num(d.xp)).n, decisioni: tot };
}

// --- Migrazione ---------------------------------------------------------------
// normalizza(d): completa un blocco di dati qualsiasi (vecchio, importato, rovinato) con i campi di
// oggi. Se è di una versione vecchia, lo migra una volta:
//  - XP: non si toglie niente. Se con la curva nuova il livello scenderebbe sotto quello che il
//    profilo aveva con la curva vecchia, si aggiungono gli XP che mancano per restare a quel livello.
//  - ELO, partite, traguardi, giorni, categorie: restano come sono.
//  - situazioni: ELO di partenza per gruppo stimato dalle categorie salvate (precisione del gruppo
//    rispetto alla precisione media della modalità).
//  - storicoElo: il punto di oggi con i valori attuali.
export function normalizza(d) {
  const base = vuoto();
  const src = d && typeof d === 'object' ? d : {};
  const out = { ...base, ...src };
  out.fasceUfficiali = src.fasceUfficiali && typeof src.fasceUfficiali === 'object' ? { ...src.fasceUfficiali } : {};
  out.xp = Math.max(0, num(src.xp));
  out.elo = { ...base.elo };
  out.partite = { ...base.partite };
  for (const m of Object.keys(MODI)) {
    out.elo[m] = Math.max(100, Math.round(num(src.elo?.[m], 1000)));
    out.partite[m] = Math.max(0, Math.floor(num(src.partite?.[m])));
  }
  out.serie = Math.max(0, num(src.serie));
  out.serieMigliore = Math.max(out.serie, num(src.serieMigliore));
  out.giorni = src.giorni && typeof src.giorni === 'object' ? src.giorni : {};
  out.categorie = src.categorie && typeof src.categorie === 'object' ? src.categorie : {};
  out.errori = Array.isArray(src.errori) ? src.errori : [];
  out.storico = Array.isArray(src.storico) ? src.storico : [];
  out.mani = { ...base.mani, ...(src.mani || {}) };
  out.impostazioni = { ...base.impostazioni, ...(src.impostazioni || {}) };
  out.traguardi = migraTraguardi(src.traguardi && typeof src.traguardi === 'object' ? src.traguardi : {});
  out.tema = { ...TEMA_BASE };
  for (const k of Object.keys(TEMA_BASE)) {
    const id = src.tema?.[k];
    if (typeof id === 'string' && SBLOCCHI.some((x) => x.tipo === k && x.id === id)) out.tema[k] = id;
  }
  out.missioni = src.missioni && typeof src.missioni === 'object' ? src.missioni : null;
  out.percorso = normalizzaPercorso(src.percorso);
  out.situazioni = src.situazioni && typeof src.situazioni === 'object' ? { ...src.situazioni } : {};
  for (const [k, s] of Object.entries(out.situazioni)) {
    if (!s || typeof s !== 'object') { delete out.situazioni[k]; continue; }
    out.situazioni[k] = { elo: Math.max(100, num(s.elo, 1000)), n: Math.max(0, num(s.n)), perdita: Math.max(0, num(s.perdita)), nPerdita: Math.max(0, num(s.nPerdita)) };
  }
  out.storicoElo = { ...base.storicoElo };
  for (const k of Object.keys(base.storicoElo)) {
    const lista = src.storicoElo?.[k];
    out.storicoElo[k] = Array.isArray(lista) ? lista.filter((p) => p && typeof p.g === 'string' && Number.isFinite(p.elo)) : [];
  }

  const versione = num(src.versione, 1);
  if (versione < VERSIONE_DATI) {
    const xpPrima = out.xp;
    const livelloPrima = livelloVecchio(xpPrima);
    // niente livelli che scendono: si arriva almeno all'inizio del livello di prima
    out.xp = Math.max(xpPrima, xpPerArrivareA(livelloPrima));
    if (!Object.keys(out.situazioni).length) out.situazioni = situazioniDaCategorie(out);
    const g = oggi();
    for (const m of Object.keys(MODI)) if (out.partite[m] > 0) aggiungiPunto(out.storicoElo, m, g, out.elo[m]);
    if (decisioniTotali(out) > 0) aggiungiPunto(out.storicoElo, 'medio', g, eloMedioDi(out));
    out.migrazione = { quando: Date.now(), da: versione, xpPrima, livelloPrima, xpDopo: out.xp, appenaFatta: true };
  }
  out.versione = VERSIONE_DATI;
  return out;
}

// curva della versione 1, serve solo per sapere a che livello era un profilo vecchio
function livelloVecchio(xp) {
  let n = 1, resto = xp;
  const per = (k) => Math.round(80 + 30 * Math.pow(k, 1.35));
  while (resto >= per(n) && n < 1000) { resto -= per(n); n++; }
  return n;
}

function decisioniTotali(d) {
  return num(d.partite?.preflop) + num(d.partite?.postflop) + num(d.partite?.mano);
}

// ELO di partenza per gruppo dai contatori per categoria (n, punti = somma della precisione).
// Un gruppo più preciso della media della sua modalità parte un po' sopra l'ELO della modalità,
// uno meno preciso un po' sotto: 0,1 di precisione in più ≈ +60 ELO, al massimo ±200.
function situazioniDaCategorie(d) {
  const perModo = {};
  const perGruppo = {};
  for (const [chiave, c] of Object.entries(d.categorie || {})) {
    const n = num(c?.n);
    if (!n) continue;
    const modo = c.modo || modoDaCategoria(chiave);
    const g = gruppoDi(chiave).id;
    const pm = (perModo[modo] ||= { n: 0, punti: 0 });
    pm.n += n; pm.punti += num(c.punti);
    const pg = (perGruppo[g] ||= { n: 0, punti: 0, modi: {} });
    pg.n += n; pg.punti += num(c.punti);
    pg.modi[modo] = (pg.modi[modo] || 0) + n;
  }
  const out = {};
  for (const [g, pg] of Object.entries(perGruppo)) {
    const modo = Object.entries(pg.modi).sort((a, b) => b[1] - a[1])[0][0];
    const pm = perModo[modo];
    const eloModo = num(d.elo?.[modo], 1000);
    const precG = pg.punti / pg.n;
    const precM = pm.n ? pm.punti / pm.n : precG;
    // con poche decisioni la differenza conta meno
    const fiducia = pg.n / (pg.n + 15);
    const scarto = Math.max(-200, Math.min(200, 600 * (precG - precM) * fiducia));
    out[g] = { elo: Math.max(100, Math.round(eloModo + scarto)), n: pg.n, perdita: 0, nPerdita: 0 };
  }
  return out;
}

function modoDaCategoria(c) {
  if (typeof c !== 'string') return 'preflop';
  if (c.startsWith('post:')) return 'postflop';
  if (c.startsWith('mano:')) return 'mano';
  return 'preflop';
}

// --- Livelli -------------------------------------------------------------
// XP per passare dal livello n al n+1. I primi livelli sono rapidi (80, 170, 260, 350, 440, 530 XP:
// il 7 arriva con 1830 XP, ~130 decisioni), poi la salita cresce di 150 XP a livello fino al tetto
// di XP_LIVELLO_PIENO (dal livello 19 in poi), e da lì si sale a ritmo costante: con ~14 XP a
// decisione di un giocatore buono (obiettivo del giorno compreso) è un livello ogni ~170 decisioni,
// con ~10 XP (giocatore medio) uno ogni ~240.
export const XP_LIVELLO_PIENO = 2400;
export function xpPerLivello(n) {
  const k = Math.max(1, Math.floor(num(n, 1)));
  if (k <= 6) return 80 + 90 * (k - 1);
  return Math.min(XP_LIVELLO_PIENO, 530 + 150 * (k - 6));
}

// XP totali che servono per arrivare all'inizio del livello L partendo da 0
export function xpPerArrivareA(L) {
  let t = 0;
  for (let n = 1; n < L; n++) t += xpPerLivello(n);
  return t;
}

export function livello(xp = dati.xp) {
  let n = 1;
  let resto = Math.max(0, num(xp));
  while (resto >= xpPerLivello(n) && n < 10000) {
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

// --- Fasce ELO ------------------------------------------------------------
// Sei fasce da tre gradini (I, II, III: il III è il più alto) e il Solver unico in cima.
// Limiti scelti con la simulazione di test/progressi.test.mjs (spot veri dei generatori, media
// preflop/postflop dopo ~900 decisioni per modalità):
//   a caso ≈ 770 (Bronzo II), pesce che chiama troppo ≈ 960 (Argento I),
//   proporzionale alle frequenze GTO ≈ 1430 (Platino III), buono che sbaglia il 15% degli spot
//   di bordo ≈ 1540 (Diamante II), sempre l'azione migliore ≈ 1650 dopo 900 decisioni e ≈ 1750
//   dopo 2500 (Maestro). Il Solver (1810+) chiede di non sbagliare quasi mai per migliaia di mani.
// { id, nome, colore, min, max, gradini: [min del I, min del II, min del III] }
export const FASCE = [
  { id: 'bronzo', nome: 'Bronzo', colore: '#cd7f32', gradini: [100, 700, 800], max: 900 },
  { id: 'argento', nome: 'Argento', colore: '#b8c2cc', gradini: [900, 970, 1035], max: 1100 },
  { id: 'oro', nome: 'Oro', colore: '#e8b931', gradini: [1100, 1165, 1235], max: 1300 },
  { id: 'platino', nome: 'Platino', colore: '#4fc3b8', gradini: [1300, 1350, 1400], max: 1450 },
  { id: 'diamante', nome: 'Diamante', colore: '#5b9cff', gradini: [1450, 1500, 1550], max: 1600 },
  { id: 'maestro', nome: 'Maestro', colore: '#a66bff', gradini: [1600, 1670, 1740], max: 1810 },
  { id: 'solver', nome: 'Solver', colore: '#ff4f6d', gradini: [1810], max: Infinity },
].map((f) => ({ ...f, min: f.gradini[0] }));
const ROMANI = ['I', 'II', 'III'];

// elenco piatto dei gradini, dal più basso
const GRADINI = FASCE.flatMap((f, i) => f.gradini.map((min, j) => ({
  fascia: f, indiceFascia: i, gradino: j + 1, min,
  max: j + 1 < f.gradini.length ? f.gradini[j + 1] : f.max,
})));

function indiceGradino(e) {
  let k = 0;
  for (let i = 0; i < GRADINI.length; i++) if (e >= GRADINI[i].min) k = i;
  return k;
}

export function fasciaDi(elo) {
  const e = num(elo, 1000);
  return fasciaDaIndice(indiceGradino(e), e);
}

// --- Fascia ufficiale (con isteresi) ----------------------------------------------
// Si sale appena l'ELO entra nel gradino sopra; si scende solo quando l'ELO va
// MARGINE_DISCESA punti sotto il gradino attuale. Così chi sta sul confine non cambia
// fascia a ogni decisione. Durante le prime DECISIONI_PROVVISORIO decisioni la fascia
// segue l'ELO senza annunci; alla trentesima arriva il "piazzamento".
export const MARGINE_DISCESA = 30;

function indiceUfficiale(elo, salvato) {
  const k = indiceGradino(elo);
  if (salvato == null || !GRADINI[salvato] || k > salvato) return k;
  if (k < salvato && elo < GRADINI[salvato].min - MARGINE_DISCESA) return k;
  return salvato;
}

export function fasciaUfficiale(modo) {
  const elo = modo === 'medio' ? eloMedio() : num(dati.elo[modo], 1000);
  return fasciaDaIndice(indiceUfficiale(elo, dati.fasceUfficiali?.[modo]), elo);
}

function fasciaDaIndice(k, e) {
  const g = GRADINI[k];
  const solo = g.fascia.gradini.length === 1;
  const etichetta = solo ? g.fascia.nome : `${g.fascia.nome} ${ROMANI[g.gradino - 1]}`;
  const succ = GRADINI[k + 1];
  return {
    id: g.fascia.id,
    nome: g.fascia.nome,
    gradino: g.gradino,
    etichetta,
    colore: g.fascia.colore,
    min: g.min,
    max: Number.isFinite(g.max) ? g.max : null,
    progresso: !Number.isFinite(g.max) ? 1 : Math.max(0, Math.min(1, (e - g.min) / (g.max - g.min))),
    prossima: succ ? (succ.fascia.gradini.length === 1 ? succ.fascia.nome : `${succ.fascia.nome} ${ROMANI[succ.gradino - 1]}`) : null,
  };
}

// posizione di una fascia nell'ordine (per confronti)
function ordineFascia(f) {
  return FASCE.findIndex((x) => x.id === f.id) * 10 + f.gradino;
}

// vecchia etichetta testuale: ora è il nome del gradino (es. "Oro II")
export function gradoElo(elo) {
  return fasciaDi(elo).etichetta;
}

function eloMedioDi(d) {
  const e = d.elo;
  const p = d.partite;
  const tot = num(p.preflop) + num(p.postflop) + num(p.mano);
  if (!tot) return 1000;
  return Math.round((e.preflop * p.preflop + e.postflop * p.postflop + e.mano * p.mano) / tot);
}

export function eloMedio() {
  return eloMedioDi(dati);
}

// --- Gruppi di situazione -------------------------------------------------------
// La categoria di una decisione (pre:tipo:pos, post:strada:ruolo:ip|oop[:mw], mano:fase) finisce
// in un gruppo più largo, su cui si tiene un ELO a parte per trovare i punti deboli.
export const GRUPPI = [
  { id: 'pre-apertura', nome: 'Aperture' },
  { id: 'pre-rubata', nome: 'Rubare i bui (BTN e SB)' },
  { id: 'pre-difesa-bb', nome: 'Difesa dal BB' },
  { id: 'pre-contro-apertura', nome: 'Contro apertura' },
  { id: 'pre-vs3bet', nome: 'Contro 3bet' },
  { id: 'pre-vs4bet', nome: 'Contro 4bet' },
  { id: 'pre-squeeze', nome: 'Squeeze e contro squeeze' },
  { id: 'post-cbet', nome: 'C-bet al flop' },
  { id: 'post-difesa', nome: 'Difesa contro c-bet' },
  { id: 'post-turn-attacco', nome: 'Turn da aggressore' },
  { id: 'post-turn-difesa', nome: 'Turn da difensore' },
  { id: 'river', nome: 'River' },
  { id: 'multiway', nome: 'Piatti a tre' },
  { id: 'mano-preflop', nome: 'Mani complete: preflop' },
  { id: 'mano-postflop', nome: 'Mani complete: flop e turn' },
  { id: 'mano-river', nome: 'Mani complete: river' },
  { id: 'altro', nome: 'Altre situazioni' },
];
const GRUPPO = Object.fromEntries(GRUPPI.map((g) => [g.id, g]));

export function gruppoDi(categoria) {
  const p = typeof categoria === 'string' ? categoria.split(':') : [];
  let id = 'altro';
  if (p[0] === 'pre') {
    const [, tipo, hero] = p;
    if (tipo === 'rfi') id = hero === 'BTN' || hero === 'SB' ? 'pre-rubata' : 'pre-apertura';
    else if (tipo === 'vsOpen') id = hero === 'BB' ? 'pre-difesa-bb' : 'pre-contro-apertura';
    else if (tipo === 'vs3bet') id = 'pre-vs3bet';
    else if (tipo === 'vs4bet') id = 'pre-vs4bet';
    else if (tipo === 'squeeze' || tipo === 'vsSqueeze') id = 'pre-squeeze';
  } else if (p[0] === 'post') {
    const [, strada, ruolo] = p;
    const aggr = ruolo === 'aggressore';
    if (p.includes('mw')) id = 'multiway';
    else if (strada === 'river') id = 'river';
    else if (strada === 'turn') id = aggr ? 'post-turn-attacco' : 'post-turn-difesa';
    else if (strada === 'flop') id = aggr ? 'post-cbet' : 'post-difesa';
  } else if (p[0] === 'mano') {
    if (p[1] === 'preflop') id = 'mano-preflop';
    else if (p[1] === 'river') id = 'mano-river';
    else if (p[1] === 'flop' || p[1] === 'turn') id = 'mano-postflop';
  }
  return { ...GRUPPO[id] };
}

function stradaDaCategoria(c) {
  const p = typeof c === 'string' ? c.split(':') : [];
  if (p[0] === 'pre') return 'preflop';
  if (p[0] === 'post' || p[0] === 'mano') return ['preflop', 'flop', 'turn', 'river'].includes(p[1]) ? p[1] : 'flop';
  return 'preflop';
}

// Elenco dei gruppi giocati: [{ id, nome, elo, n, fascia, perditaMedia, provvisorio }]
// perditaMedia: bb persi in media a decisione (0 se non ci sono ancora decisioni col voto in bb,
// per esempio nei gruppi stimati dalla migrazione).
export function mappaSituazioni(d = dati) {
  return GRUPPI.filter((g) => d.situazioni?.[g.id]?.n > 0).map((g) => {
    const s = d.situazioni[g.id];
    const elo = Math.round(s.elo);
    return {
      id: g.id, nome: g.nome, elo, n: s.n, fascia: fasciaDi(elo),
      perditaMedia: s.nPerdita ? +(s.perdita / s.nPerdita).toFixed(3) : 0,
      provvisorio: s.n < 10,
    };
  });
}

// i gruppi con l'ELO più basso (solo quelli con almeno 10 decisioni)
export function puntiDeboli(n = 3, d = dati) {
  return mappaSituazioni(d).filter((s) => s.n >= 10).sort((a, b) => a.elo - b.elo || b.perditaMedia - a.perditaMedia).slice(0, n);
}

export function puntiForti(n = 3, d = dati) {
  return mappaSituazioni(d).filter((s) => s.n >= 10).sort((a, b) => b.elo - a.elo || a.perditaMedia - b.perditaMedia).slice(0, n);
}

// --- Storico ELO ------------------------------------------------------------------
const GIORNI_STORICO = 365;

function aggiungiPunto(storicoElo, modo, g, elo) {
  const lista = (storicoElo[modo] ||= []);
  const ultimo = lista[lista.length - 1];
  if (ultimo && ultimo.g === g) ultimo.elo = Math.round(elo);
  else lista.push({ g, elo: Math.round(elo) });
  if (lista.length > GIORNI_STORICO) lista.splice(0, lista.length - GIORNI_STORICO);
}

// [{ g: 'AAAA-MM-GG', elo }] dei giorni giocati negli ultimi `giorni` giorni (oggi compreso)
export function storicoElo(modo = 'medio', giorni = 30) {
  const lista = dati.storicoElo?.[modo] || [];
  const g = oggi();
  return lista.filter((p) => giorniFra(p.g, g) < giorni).map((p) => ({ g: p.g, elo: p.elo }));
}

// --- Valutazione di una scelta ---------------------------------------------
// freq: { azione: frequenza GTO }, scelta: id azione
export function valutaScelta(freq, scelta) {
  const valori = Object.values(freq || {});
  const fMax = valori.length ? Math.max(...valori) : 0;
  const fScelta = freq?.[scelta] || 0;
  const migliore = Object.keys(freq || {}).find((k) => freq[k] === fMax);
  const punteggio = fMax > 0 ? Math.min(1, fScelta / fMax) : 0;
  let esito;
  if (fMax > 0 && fScelta >= fMax - 1e-9) esito = 'perfetto';
  else if (fScelta >= 0.25 || punteggio >= 0.6) esito = 'corretto';
  else if (fScelta >= 0.08) esito = 'impreciso';
  else esito = 'errore';
  return { esito, punteggio, fScelta, fMax, migliore };
}

// --- Voto in bb persi ----------------------------------------------------------------
// Quando il solver dà gli EV (voce.ev), la perdita è esatta: EVmax − EV(scelta).
// Altrimenti si stima dalle frequenze GTO con questo modello:
//
//   perdita = piatto × quota(strada) × gravità
//   gravità = (fMax − fScelta)^1.25 × (1 − presenza)^2,   presenza = min(1, fScelta / 0,25)
//
// - In equilibrio le azioni del mix hanno lo stesso EV: un'azione giocata almeno il 25% delle volte
//   vale 0 bb persi; fra 0 e 25% la perdita sale piano (un 10% è un mix raro, non un errore pieno).
// - Più il GTO è netto (fMax alto) più l'alternativa è lontana: fold di una mano giocata al 100%
//   → gravità 1; azione a 0% su una mano di bordo al 55/45 → 0,55^1,25 ≈ 0,47.
// - quota(strada) è la parte del piatto che si butta con un errore pieno: preflop 0,30 (fold di
//   un'apertura dal BTN ≈ 0,45 bb, fold contro 4bet di una mano da 5bet ≈ 9 bb), flop 0,12,
//   turn 0,18, river 0,25 (sul river l'errore pesa di più: niente carte dopo per rimediare).
// - Se il piatto non arriva si usa quello tipico della situazione (preflop 1,5-25 bb).
const QUOTA_STRADA = { preflop: 0.3, flop: 0.12, turn: 0.18, river: 0.25 };
const SOGLIA_MIX = 0.25;
// peso della frequenza nel punteggio ELO e scala della curva attesa (400 negli scacchi: qui 550
// allarga le fasce alte, così fra "buono" e "perfetto" c'è spazio per due fasce)
const PESO_FREQ = 0.5;
const SCALA_ELO = 550;
const PIATTO_PREFLOP = { rfi: 1.5, vsOpen: 4, vs3bet: 13, vs4bet: 30, squeeze: 6.5, vsSqueeze: 17 };
const PIATTO_POSTFLOP = { flop: 6, turn: 12, river: 22 };

function piattoTipico(strada, categoria) {
  if (strada === 'preflop') {
    const tipo = typeof categoria === 'string' ? categoria.split(':')[1] : null;
    return PIATTO_PREFLOP[tipo] || 2.5;
  }
  return PIATTO_POSTFLOP[strada] || 6;
}

function gravita(freq, scelta) {
  const valori = Object.values(freq || {});
  if (!valori.length) return 0;
  const fMax = Math.max(...valori);
  const f = freq[scelta] || 0;
  const gap = Math.max(0, fMax - f);
  const presenza = Math.min(1, f / SOGLIA_MIX);
  return Math.pow(gap, 1.25) * Math.pow(1 - presenza, 2);
}

// scala della perdita in bb: quanto costa un errore pieno in questo piatto
function scalaPerdita({ pot, strada = 'flop', categoria } = {}) {
  const P = num(pot) > 0 ? num(pot) : piattoTipico(strada, categoria);
  return Math.max(0.3, P * (QUOTA_STRADA[strada] ?? 0.15));
}

export function stimaPerdita(freq, scelta, { pot, strada, modo, categoria } = {}) {
  const s = strada || (modo === 'preflop' ? 'preflop' : stradaDaCategoria(categoria));
  return +(gravita(freq, scelta) * scalaPerdita({ pot, strada: s, categoria })).toFixed(3);
}

// perdita esatta dagli EV del solver (null se mancano dati)
function perditaDaEv(ev, scelta) {
  if (!ev || typeof ev !== 'object') return null;
  const valori = Object.values(ev).filter(Number.isFinite);
  if (!valori.length || !Number.isFinite(ev[scelta])) return null;
  return Math.max(0, Math.max(...valori) - ev[scelta]);
}

// Difficoltà di uno spot (scala ELO). Due ingredienti:
// - quanto è facile "azzeccarla a caso": il punteggio ELO medio di chi sceglie a caso;
// - extra: quanto la mano è al bordo del range (preflop) o quanto è avanti la strada (postflop).
export function punteggioACaso(freq) {
  const azioni = Object.keys(freq || {});
  if (!azioni.length) return 1;
  return azioni.reduce((a, k) => a + punteggioDa(valutaScelta(freq, k), gravita(freq, k)), 0) / azioni.length;
}

export function difficolta(freq, extra = 0) {
  return Math.round(300 + 800 * (1 - punteggioACaso(freq)) + extra);
}

// Punteggio ELO da 0 a 1: combina frequenza e perdita relativa r (perdita / costo di un errore pieno).
//   s = 0,5 × (fScelta/fMax) × e^(−r) + 0,5 × e^(−3r)
// L'azione preferita vale 1; un'azione del mix vale fra 0,7 e 0,95 (perdita 0); un errore di un
// soffio (azione rara del mix) vale ancora ~0,25; un'azione a 0% su una mano di bordo ~0,12;
// un errore pieno (fold di una mano giocata sempre) ~0,02.
function punteggioDa(v, r) {
  const sFreq = v.fMax > 0 ? Math.min(1, v.fScelta / v.fMax) : 0;
  const rr = Math.max(0, r);
  return Math.max(0, Math.min(1, PESO_FREQ * sFreq * Math.exp(-rr) + (1 - PESO_FREQ) * Math.exp(-3 * rr)));
}

// compatibile con prima: v = risultato di valutaScelta; perdita relativa facoltativa
export function punteggioElo(v, perditaRelativa = null) {
  if (perditaRelativa == null) {
    // senza perdita si usa il modello di stima dalle sole frequenze
    const gap = Math.max(0, v.fMax - v.fScelta);
    const presenza = Math.min(1, v.fScelta / SOGLIA_MIX);
    perditaRelativa = Math.pow(gap, 1.25) * Math.pow(1 - presenza, 2);
  }
  return punteggioDa(v, perditaRelativa);
}

// K che cala dolcemente con le decisioni fatte: 40 all'inizio, 25 dopo 30, 16 dopo 100, 14 dal ~145.
export function fattoreK(n) {
  return Math.max(14, 40 / Math.sqrt(1 + Math.max(0, n) / 20));
}

function atteso(R, D) {
  return 1 / (1 + Math.pow(10, (D - R) / SCALA_ELO));
}

// --- XP ---------------------------------------------------------------------------
// XP di una decisione: base per esito (10/7/3/1) × difficoltà × serie.
//   difficoltà: da ×1 (spot da 700 o meno) a ×1,6 (spot da 1300 in su)
//   serie: +10% ogni 5 risposte giuste di fila, fino a +50%
export function xpDecisione(esito, D, serie) {
  const base = ESITI[esito]?.xp ?? 1;
  const moltDiff = 1 + Math.max(0, Math.min(0.6, (D - 800) / 1000));
  const moltSerie = 1 + Math.min(0.5, Math.floor(serie / 5) * 0.1);
  return Math.max(1, Math.round(base * moltDiff * moltSerie));
}

// --- Registrazione ---------------------------------------------------------
// voce: { modo, categoria, freq, scelta, difficolta, descrizione, ripasso (dati per rifarlo),
//         ev? ({ azione: EV in bb } dal solver), pot? (bb nel piatto), strada?, numeroGiocatori? }
export function registra(voce) {
  const modo = MODI[voce.modo] ? voce.modo : 'preflop';
  const freq = voce.freq || {};
  const v = valutaScelta(freq, voce.scelta);
  const strada = voce.strada || (modo === 'preflop' ? 'preflop' : stradaDaCategoria(voce.categoria));
  const scala = scalaPerdita({ pot: voce.pot, strada, categoria: voce.categoria });

  // voto in bb persi
  const daEv = perditaDaEv(voce.ev, voce.scelta);
  const perditaStimata = daEv == null;
  const perditaBb = +(perditaStimata ? gravita(freq, voce.scelta) * scala : daEv).toFixed(3);
  const perditaRel = perditaBb / scala;

  // ELO della modalità
  const R = dati.elo[modo];
  const D = voce.difficolta ?? difficolta(freq);
  const E = atteso(R, D);
  const K = fattoreK(dati.partite[modo]);
  const s = punteggioDa(v, perditaRel);
  const deltaElo = Math.round(K * (s - E));
  dati.fasceUfficiali ||= {};
  const kPrima = indiceUfficiale(R, dati.fasceUfficiali[modo]);
  dati.elo[modo] = Math.max(100, R + deltaElo);
  dati.partite[modo]++;
  const kDopo = indiceUfficiale(dati.elo[modo], kPrima);
  dati.fasceUfficiali[modo] = kDopo;
  dati.fasceUfficiali.medio = indiceUfficiale(eloMedio(), dati.fasceUfficiali.medio);
  const provvisorio = dati.partite[modo] < DECISIONI_PROVVISORIO;
  const piazzamento = dati.partite[modo] === DECISIONI_PROVVISORIO;
  const fasciaPrima = piazzamento ? null : fasciaDaIndice(kPrima, R);
  const fasciaDopo = fasciaDaIndice(kDopo, dati.elo[modo]);
  // nel periodo provvisorio niente annunci: la fascia si assesta da sola
  const annuncia = !provvisorio && !piazzamento;
  const cambioGradino = annuncia && kDopo !== kPrima ? (kDopo > kPrima ? 'su' : 'giu') : null;
  const cambioFascia = piazzamento ? 'su'
    : annuncia && GRADINI[kDopo].fascia.id !== GRADINI[kPrima].fascia.id ? (kDopo > kPrima ? 'su' : 'giu') : null;

  // ELO del gruppo di situazione (parte dall'ELO attuale della modalità)
  const gruppo = gruppoDi(voce.categoria);
  const sg = (dati.situazioni[gruppo.id] ||= { elo: R, n: 0, perdita: 0, nPerdita: 0 });
  const Kg = fattoreK(sg.n);
  sg.elo = Math.max(100, Math.round(sg.elo + Kg * (s - atteso(sg.elo, D))));
  sg.n++;
  sg.perdita = +(sg.perdita + perditaBb).toFixed(3);
  sg.nPerdita++;

  // serie di risposte giuste
  if (v.esito === 'perfetto' || v.esito === 'corretto') dati.serie++;
  else dati.serie = 0;
  dati.serieMigliore = Math.max(dati.serieMigliore, dati.serie);

  // XP
  const lvPrima = livello().n;
  const xp = xpDecisione(v.esito, D, dati.serie);
  dati.xp += xp;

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
  if (obiettivoAppenaRaggiunto) dati.xp += XP_OBIETTIVO_GIORNO;

  // storico ELO (un punto al giorno, l'ultimo)
  aggiungiPunto(dati.storicoElo, modo, g, dati.elo[modo]);
  aggiungiPunto(dati.storicoElo, 'medio', g, eloMedio());

  // categorie
  const c = (dati.categorie[voce.categoria] ||= { n: 0, punti: 0, errori: 0, modo });
  c.n++;
  c.punti += v.punteggio;
  c.perdita = +((c.perdita || 0) + perditaBb).toFixed(3);
  if (v.esito === 'errore') c.errori++;

  // errori da ripassare (anche gli imprecisi)
  if (voce.ripasso && (v.esito === 'errore' || v.esito === 'impreciso')) {
    dati.errori.unshift({ ...voce.ripasso, modo, quando: Date.now(), descrizione: voce.descrizione, perditaBb });
    dati.errori = dati.errori.slice(0, 60);
  }

  dati.storico.unshift({
    t: Date.now(), modo, categoria: voce.categoria, scelta: voce.scelta,
    esito: v.esito, punteggio: +v.punteggio.toFixed(3), perditaBb, d: voce.descrizione,
  });
  dati.storico = dati.storico.slice(0, 300);

  // missioni e blocco da 20 (evento del contratto, docs/progressione-contratto.md)
  const evento = {
    tipo: 'decisione', modo, categoria: voce.categoria, gruppo: gruppo.id, esito: v.esito,
    punteggio: v.punteggio, perditaBb, numeroGiocatori: num(voce.numeroGiocatori, 2) || 2,
    strada: modo === 'preflop' ? null : strada, serie: dati.serie, giorno: g,
  };
  assicuraMissioni(dati, g, puntiDeboli(3, dati)); // a cavallo della mezzanotte rinnova con i punti deboli
  const missioni = aggiornaMissioni(dati, evento);
  if (obiettivoAppenaRaggiunto) missioni.push(...aggiornaMissioni(dati, { tipo: 'obiettivo', giorno: g }));
  if (cambioGradino === 'su') missioni.push(...aggiornaMissioni(dati, { tipo: 'gradino', direzione: 'su', modo, giorno: g }));
  for (const m of missioni) dati.xp += num(m.xp);
  const riepilogoSessione = aggiungiASessione(sessione, evento);
  if (riepilogoSessione) {
    dati.xp += num(riepilogoSessione.bonusXp);
    for (const k of ['migliore', 'peggiore']) {
      const x = riepilogoSessione[k];
      if (x?.gruppo && GRUPPO[x.gruppo]) x.nome = GRUPPO[x.gruppo].nome;
    }
  }
  // traguardi per ultimi: vedono anche gli XP di missioni e sessione
  const traguardi = sblocca();

  const lvDopo = livello().n;
  const sblocchi = nuoviSblocchi(lvPrima, lvDopo);
  salva();

  return {
    traguardi,
    ...v, xp, deltaElo, elo: dati.elo[modo], difficolta: D,
    punteggioElo: +s.toFixed(3),
    salitoDiLivello: lvDopo > lvPrima ? lvDopo : null,
    obiettivoAppenaRaggiunto, serie: dati.serie,
    perditaBb, perditaStimata, provvisorio,
    fasciaPrima, fasciaDopo, cambioFascia, cambioGradino, piazzamento,
    gruppo, eloGruppo: sg.elo,
    missioni, sblocchi,
    sessione: riepilogoSessione,
  };
}

export function togliErrore(indice) {
  dati.errori.splice(indice, 1);
  salva();
}

export function registraManoFinita(bb, aderenza) {
  const lvPrima = livello().n;
  dati.mani.giocate++;
  dati.mani.bb += num(bb);
  dati.mani.aderenzaTot += num(aderenza);
  const bonus = Math.round(15 * num(aderenza));
  dati.xp += bonus;
  const g = oggi();
  assicuraMissioni(dati, g, puntiDeboli(3, dati));
  const missioni = aggiornaMissioni(dati, { tipo: 'mano', bb: num(bb), aderenza: num(aderenza), giorno: g });
  for (const m of missioni) dati.xp += num(m.xp);
  const traguardi = sblocca();
  const lvDopo = livello().n;
  const sblocchi = nuoviSblocchi(lvPrima, lvDopo);
  salva();
  return { bonus, traguardi, missioni, sblocchi, salitoDiLivello: lvDopo > lvPrima ? lvDopo : null };
}

// Fine di una lezione del Percorso. `esito` è il risultato di chiudiLezione(stato(), id, esiti)
// di src/percorso/motore.js, che ha già aggiornato dati.percorso (stelle, adesivi, serie): qui gli
// XP della lezione si sommano a quelli dell'app (livelli, sblocchi, traguardi), le missioni vedono
// l'evento { tipo: 'lezione' } e il profilo si salva.
export function registraLezione(esito) {
  dati.percorso = normalizzaPercorso(dati.percorso);
  const lvPrima = livello().n;
  const xp = Math.max(0, Math.round(num(esito?.xp)));
  dati.xp += xp;
  const g = oggi();
  assicuraMissioni(dati, g, puntiDeboli(3, dati));
  const missioni = aggiornaMissioni(dati, {
    tipo: 'lezione', giorno: g, lezione: esito?.id || null, stelle: num(esito?.stelle), xp,
  });
  for (const m of missioni) dati.xp += num(m.xp);
  const traguardi = sblocca();
  const lvDopo = livello().n;
  const sblocchi = nuoviSblocchi(lvPrima, lvDopo);
  salva();
  return { xp, missioni, traguardi, sblocchi, salitoDiLivello: lvDopo > lvPrima ? lvDopo : null };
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

// --- Missioni, sessione, temi (per l'interfaccia) ------------------------------------
// { giornaliere: [m, m, m], settimanale: m } del profilo attivo
export function missioni() {
  assicuraMissioni(dati, oggi(), puntiDeboli(3, dati));
  return elencoMissioni(dati);
}

// { n, su, precisione } del blocco da 20 in corso
export function statoSessione() {
  return statoDellaSessione(sessione);
}

export function tema() {
  return { ...TEMA_BASE, ...(dati.tema || {}) };
}

// sceglie un tavolo, un dorso o una cornice già sbloccati: true se l'ha preso
export function scegliTema(tipo, id) {
  if (!(tipo in TEMA_BASE)) return false;
  const s = SBLOCCHI.find((x) => x.tipo === tipo && x.id === id);
  if (!s || s.livello > livello().n) return false;
  dati.tema = { ...tema(), [tipo]: id };
  salva();
  return true;
}

// il prossimo oggetto da sbloccare ({ livello, tipo, id, nome, anteprima } o null)
export function prossimoSblocco() {
  return prossimoSbloccoDa(livello().n);
}

// avatar di base più quelli sbloccati con i livelli
export function avatarDisponibili() {
  return [...AVATAR, ...avatarSbloccati(livello().n).filter((a) => !AVATAR.includes(a))];
}

// --- Avvio ---------------------------------------------------------------------
profili = caricaProfili();
dati = carica();
preparaProfilo();
