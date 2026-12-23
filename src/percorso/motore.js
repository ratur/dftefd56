// Motore del Percorso (docs/percorso-contratto.md): mappa e sblocchi, lezioni, correzione degli
// esercizi, stelle e XP, ripasso, test iniziale.
//
// Regole (alla Duolingo):
// - Le lezioni si aprono in ordine: una lezione è aperta quando la precedente è fatta.
// - Un'unità si apre finendo la precedente (tutte le sue lezioni fatte) o col test iniziale:
//   le unità prima di dati.percorso.unitaPartenza contano come superate (lezioni "fatte" con 0
//   stelle, `saltata: true`: si possono rifare per prendere le stelle).
// - Stelle (1-3) dagli errori della lezione: 0 errori = 3, pochi errori (al massimo un quarto
//   degli esercizi, almeno 1) = 2, altrimenti 1. Rifare una lezione tiene le stelle migliori.
// - XP: 10 + 2 a esercizio (×1,5 per le sfide), +5 con 3 stelle. Rifacendola: metà se migliori le
//   stelle (più il bonus), un quarto altrimenti (almeno 3).
// - Gli esercizi sbagliati tornano in fondo alla lezione finché non sono giusti (sessioneLezione).
// - Ripasso: esercizi pescati dalle lezioni fatte, più spesso da quelle con meno stelle o vecchie.
//
// Le funzioni lavorano su `dati` (il profilo di progressi.js: usa stato()); quelle che cambiano
// qualcosa toccano solo dati.percorso e non salvano: per gli XP e il salvataggio c'è
// registraLezione(esito) di progressi.js.

import { valutaScelta, normalizzaPercorso, ESITI } from '../progressi.js';
import { UNITA } from './indice.js';
import { prepara, GENERATORI, PAREGGIO } from './generatori.js';
import { premiMeritati } from './premi.js';

export { GENERATORI, prepara };

// --- Elenco delle unità ------------------------------------------------------------
const ordina = (l) => (Array.isArray(l) ? l : [])
  .filter((u) => u && Array.isArray(u.lezioni))
  .slice().sort((a, b) => (Number(a.numero) || 0) - (Number(b.numero) || 0));
let ELENCO = ordina(UNITA);

// Per i test (o per un'anteprima): usa un altro elenco di unità. → l'elenco di prima
export function impostaUnita(lista) {
  const prima = ELENCO;
  ELENCO = ordina(lista);
  return prima;
}
export function elencoUnita() { return ELENCO; }

export function trovaLezione(id) {
  for (let iu = 0; iu < ELENCO.length; iu++) {
    const u = ELENCO[iu];
    const il = u.lezioni.findIndex((l) => l.id === id);
    if (il >= 0) return { unita: u, lezione: u.lezioni[il], indiceUnita: iu, indiceLezione: il };
  }
  return null;
}

// --- Caso col seme (per test e anteprime) ---------------------------------------------
export function rngDaSeme(seme = 1) {
  let a = (typeof seme === 'number' ? seme : [...String(seme)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261)) >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- Date -------------------------------------------------------------------------------
function giornoDi(ora = Date.now()) {
  const d = new Date(ora);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function giorniFra(a, b) {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

// --- Stato salvato ------------------------------------------------------------------------
function percorsoDi(dati) {
  const p = dati.percorso;
  if (!p || typeof p !== 'object' || !p.lezioni || typeof p.lezioni !== 'object' || !Array.isArray(p.adesivi) || !Array.isArray(p.unitaFinite)) {
    dati.percorso = normalizzaPercorso(p);
  }
  return dati.percorso;
}

// Calcolo di stati e posizioni di tutte le lezioni
function calcola(dati) {
  const p = percorsoDi(dati);
  const partenza = Number(p.unitaPartenza) || 1;
  const nodi = [];
  const unita = [];
  let precedenteFinita = true;
  ELENCO.forEach((u, iu) => {
    const numero = Number(u.numero) || iu + 1;
    const superata = numero < partenza;
    const aperta = numero <= partenza || precedenteFinita;
    const dir = iu % 2 === 0 ? 1 : -1;
    let precFatta = true;
    let tutte = true, stelle = 0, fatte = 0;
    u.lezioni.forEach((l, il) => {
      const rec = p.lezioni[l.id];
      const giocata = !!(rec && rec.volte > 0);
      let stato, saltata = false;
      const st = giocata ? Math.max(1, rec.stelle || 0) : 0;
      if (giocata) stato = st >= 3 ? 'perfetta' : 'fatta';
      else if (superata) { stato = 'fatta'; saltata = true; }
      else if (aperta && precFatta) stato = 'aperta';
      else stato = 'bloccata';
      const fatta = stato === 'fatta' || stato === 'perfetta';
      if (fatta) fatte++; else tutte = false;
      stelle += st;
      precFatta = fatta;
      nodi.push({
        id: l.id, unita: u.id, numeroUnita: numero, indiceUnita: iu, lezione: il,
        titolo: l.titolo, tipo: l.tipo, stato, stelle: st, saltata, corrente: false,
        volte: rec?.volte || 0, ultima: rec?.ultima || null,
        premio: l.premio || null,
        ultimaDellUnita: il === u.lezioni.length - 1,
        // serpentina: x da -1 a 1 (sinistra-destra), y = riga dall'alto
        posizione: { x: Math.round(Math.sin((il * Math.PI) / 4) * dir * 100) / 100, y: nodi.length, riga: il },
      });
    });
    unita.push({
      id: u.id, numero, titolo: u.titolo, colore: u.colore, icona: u.icona, personaggio: u.personaggio,
      adesivo: u.adesivo || null, aperta, finita: tutte, superata,
      finitaDavvero: p.unitaFinite.includes(u.id),
      lezioniFatte: fatte, totale: u.lezioni.length, stelle, stelleMax: 3 * u.lezioni.length,
    });
    precedenteFinita = tutte;
  });
  const corrente = nodi.find((n) => n.stato === 'aperta') || null;
  if (corrente) corrente.corrente = true;
  return { p, nodi, unita, corrente };
}

// serie di giorni con almeno una lezione (0 se è saltato un giorno)
export function serieAttiva(dati, ora = Date.now()) {
  const p = percorsoDi(dati);
  if (!p.ultimoGiorno) return 0;
  return giorniFra(p.ultimoGiorno, giornoDi(ora)) <= 1 ? p.serieGiorni : 0;
}

export function statoPercorso(dati, ora = Date.now()) {
  const { p, nodi, unita, corrente } = calcola(dati);
  const lezioni = {};
  for (const n of nodi) {
    lezioni[n.id] = {
      stelle: n.stelle, fatta: n.stato === 'fatta' || n.stato === 'perfetta', ultima: n.ultima,
      volte: n.volte, stato: n.stato, saltata: n.saltata,
    };
  }
  const uCorr = corrente ? unita[corrente.indiceUnita] : unita[unita.length - 1] || null;
  return {
    unitaCorrente: uCorr ? uCorr.id : null,
    numeroUnitaCorrente: uCorr ? uCorr.numero : null,
    lezioneCorrente: corrente ? corrente.id : null,
    lezioni,
    unita,
    completato: nodi.length > 0 && !corrente,
    stelle: nodi.reduce((a, n) => a + n.stelle, 0),
    stelleMax: 3 * nodi.length,
    lezioniFatte: nodi.filter((n) => n.volte > 0).length,
    lezioniTotali: nodi.length,
    adesivi: p.adesivi.slice(),
    serieGiorni: serieAttiva(dati, ora),
    serieMigliore: p.serieMigliore,
    xp: p.xp,
    esperienza: p.esperienza,
    testFatto: p.testFatto,
    unitaPartenza: p.unitaPartenza,
    livello: p.livello,
  };
}

export function nodiMappa(dati) {
  return calcola(dati).nodi;
}

// --- Lezioni ---------------------------------------------------------------------------------
// Niente domande uguali nella stessa lezione. Ogni esercizio pronto ha due livelli di chiavi:
// `esatta` (stessa domanda con le stesse carte) e `simili` (stessa mano, stessa texture, stessi
// numeri): quelli generati si rifanno finché non sono nuovi, e chi rigioca trova domande diverse.
export function chiaviEsercizio(es) {
  const v = es.visuale || {};
  const esatta = JSON.stringify([es.domanda || es.affermazione || '', v.carte || es.carte || '', v.board || es.board || '', v.mani || es.mani || '', v.numeri || '',
    es.opzioni ? es.opzioni.map((o) => o.testo || o).sort() : '']);
  const simili = (es.chiavi || []).slice();
  if (es.tipo === 'decisione') {
    if (es.modo === 'preflop') simili.push(`pre:${es.spotMotore?.tipo}:${es.spotMotore?.hero}:${es.mano}`, 'mano:' + es.mano);
    else simili.push('post:' + (v.board || []).slice(0, 3).map((c) => c[0]).sort().join(''));
  } else if (es.generatore) {
    const giusta = es.opzioni?.find((o) => o.giusta)?.testo ?? es.risposta;
    simili.push(`gen:${es.generatore}:${giusta}`);
  }
  return { esatta, simili };
}
// esercizi che cambiano ogni volta: i generati e le decisioni senza una mano fissata
const cambia = (es) => es?.tipo === 'generato'
  || (es?.tipo === 'decisione' && !es.spot?.mano && !es.spot?.carte && !es.spot?.board);

const TENTATIVI = 14;
const VISTI = new WeakMap(); // profilo → ultime domande generate (solo finché l'app è aperta)
const MAX_VISTI = 80;

function preparaTutti(lista, rng, idBase, dati = null) {
  const pronti = new Array(lista.length).fill(null);
  const avvisi = [];
  const esatte = new Set(), simili = new Set();
  const visti = (dati && VISTI.get(dati)) || [];
  const segna = (k) => { esatte.add(k.esatta); k.simili.forEach((x) => simili.add(x)); };
  const errore = (es, i, e) => avvisi.push(`Esercizio ${i + 1} (${es?.tipo}${es?.generatore ? ' ' + es.generatore : ''}): ${e.message}`);
  // prima quelli scritti a mano, così i generati si adattano a loro
  lista.forEach((es, i) => {
    if (cambia(es)) return;
    try { pronti[i] = prepara(es, rng); segna(chiaviEsercizio(pronti[i])); } catch (e) { errore(es, i, e); }
  });
  lista.forEach((es, i) => {
    if (!cambia(es)) return;
    try {
      let migliore = null, voto = Infinity, chiavi = null;
      for (let t = 0; t < TENTATIVI && voto > 0; t++) {
        const p = prepara(es, rng);
        const k = chiaviEsercizio(p);
        const v = (esatte.has(k.esatta) ? 100 : 0) + (visti.includes(k.esatta) ? 10 : 0) + k.simili.filter((x) => simili.has(x)).length;
        if (v < voto) { migliore = p; voto = v; chiavi = k; }
      }
      pronti[i] = migliore;
      segna(chiavi);
      visti.push(chiavi.esatta);
    } catch (e) { errore(es, i, e); }
  });
  if (dati) VISTI.set(dati, visti.slice(-MAX_VISTI));
  const esercizi = [];
  pronti.forEach((p, i) => {
    if (!p) return;
    if (p.avviso) avvisi.push(p.avviso);
    esercizi.push({ ...p, id: `${idBase}-e${i + 1}` });
  });
  return { esercizi, avvisi };
}

function pescaSenzaRipetere(voci, pesi, n, rng) {
  const v = voci.slice(), w = pesi.slice(), out = [];
  while (out.length < n && v.length) {
    const tot = w.reduce((a, b) => a + b, 0);
    let r = rng() * tot, k = 0;
    for (; k < v.length - 1; k++) { r -= w[k]; if (r <= 0) break; }
    out.push(v[k]);
    v.splice(k, 1); w.splice(k, 1);
  }
  return out;
}

// esercizi per una lezione di ripasso senza esercizi propri: dalle lezioni prima, nella stessa unità
function eserciziDiRipasso(trovata, rng, n = 8) {
  const { unita, indiceLezione, indiceUnita } = trovata;
  const voci = [], pesi = [];
  const prendi = (u, fino, peso) => {
    for (const l of u.lezioni.slice(0, fino)) {
      if (l.tipo === 'ripasso') continue;
      for (const es of l.esercizi || []) { voci.push(es); pesi.push(peso); }
    }
  };
  prendi(unita, indiceLezione, 3);
  if (indiceUnita > 0) prendi(ELENCO[indiceUnita - 1], ELENCO[indiceUnita - 1].lezioni.length, 1);
  return pescaSenzaRipetere(voci, pesi, n, rng);
}

// → { id, titolo, tipo, unita, numeroUnita, personaggio, colore, schede, esercizi (pronti), n, avvisi, premio }
// Una lezione bloccata dà errore, a meno di { forza: true }.
export function iniziaLezione(dati, idLezione, rng = Math.random, { forza = false } = {}) {
  if (idLezione === 'ripasso') return ripasso(dati, rng);
  const t = trovaLezione(idLezione);
  if (!t) throw new Error(`Lezione inesistente: ${idLezione}`);
  if (!forza) {
    const nodo = calcola(dati).nodi.find((n) => n.id === idLezione);
    if (nodo && nodo.stato === 'bloccata') throw new Error(`Lezione bloccata: ${idLezione}`);
  }
  const { unita: u, lezione: l } = t;
  let lista = Array.isArray(l.esercizi) ? l.esercizi : [];
  if (l.tipo === 'ripasso' && !lista.length) lista = eserciziDiRipasso(t, rng);
  const { esercizi, avvisi } = preparaTutti(lista, rng, l.id, dati);
  return {
    id: l.id, titolo: l.titolo, tipo: l.tipo,
    unita: u.id, numeroUnita: u.numero, titoloUnita: u.titolo,
    personaggio: u.personaggio, colore: u.colore,
    schede: Array.isArray(l.schede) ? l.schede : [],
    esercizi, n: esercizi.length, avvisi,
    premio: l.premio || null,
  };
}

// Ripasso libero: n esercizi dalle lezioni fatte (più peso a poche stelle e lezioni vecchie).
export function ripasso(dati, rng = Math.random, n = 8, ora = Date.now()) {
  const { nodi } = calcola(dati);
  const oggi = giornoDi(ora);
  let fonti = nodi.filter((x) => x.volte > 0);
  if (!fonti.length) fonti = nodi.filter((x) => x.stato !== 'bloccata');
  const voci = [], pesi = [];
  for (const nodo of fonti) {
    const { lezione } = trovaLezione(nodo.id);
    const vecchia = nodo.ultima ? Math.min(3, giorniFra(nodo.ultima, oggi) / 3) : 1;
    const peso = 1 + (3 - nodo.stelle) + vecchia;
    for (const es of lezione.esercizi || []) { voci.push(es); pesi.push(peso); }
  }
  const scelti = pescaSenzaRipetere(voci, pesi, n, rng);
  const { esercizi, avvisi } = preparaTutti(scelti, rng, 'ripasso', dati);
  return {
    id: 'ripasso', titolo: 'Ripasso', tipo: 'ripasso', unita: null, numeroUnita: null,
    personaggio: 'regina', colore: null, schede: [], esercizi, n: esercizi.length, avvisi, premio: null,
  };
}

// --- Sessione di una lezione: gli sbagliati tornano in fondo ---------------------------------
// s = sessioneLezione(lezione); while (!s.finita) { es = esercizioCorrente(s); … rispondi(s, r) }
// poi chiudiLezione(dati, lezione.id, s) (accetta la sessione o s.esiti).
export const MAX_RIPETIZIONI = 5; // sicurezza: dopo 5 ripetizioni un esercizio non torna più

export function sessioneLezione(lezione) {
  const n = lezione?.esercizi?.length || 0;
  return {
    lezione, n,
    coda: [...Array(n).keys()],
    posizione: 0,
    esiti: [],
    giuste: new Array(n).fill(false),
    ripetizioni: new Array(n).fill(0),
    errori: 0,
    finita: n === 0,
  };
}

export function esercizioCorrente(s) {
  if (s.finita) return null;
  return s.lezione.esercizi[s.coda[s.posizione]];
}

// avanzamento da 0 a 1 (esercizi diversi azzeccati / totale), per la barra in alto
export function avanzamento(s) {
  if (!s.n) return 1;
  return s.giuste.filter(Boolean).length / s.n;
}

export function rispondi(s, risposta) {
  if (s.finita) throw new Error('La lezione è già finita');
  const indice = s.coda[s.posizione];
  const es = s.lezione.esercizi[indice];
  const ripetuto = s.ripetizioni[indice] > 0 || s.esiti.some((e) => e.indice === indice);
  const c = correggi(es, risposta);
  s.esiti.push({ indice, id: es.id, concetto: es.concetto || null, giusta: c.giusta, ripetuto });
  if (c.giusta) s.giuste[indice] = true;
  else {
    s.errori++;
    if (s.ripetizioni[indice] < MAX_RIPETIZIONI) {
      s.ripetizioni[indice]++;
      s.coda.push(indice);
    }
  }
  s.posizione++;
  s.finita = s.posizione >= s.coda.length;
  return { ...c, ripetuto, tornera: !c.giusta && s.coda.length > s.posizione && s.coda.slice(s.posizione).includes(indice), finita: s.finita, avanzamento: avanzamento(s) };
}

// --- Correzione ---------------------------------------------------------------------------------
const testoDi = (x) => (typeof x === 'string' ? x : x?.testo);
const unisci = (...t) => t.filter(Boolean).join(' ');

function indiceOpzione(opzioni, risposta) {
  if (typeof risposta === 'number' && Number.isInteger(risposta)) return risposta;
  if (typeof risposta === 'string') {
    const i = opzioni.findIndex((o) => testoDi(o) === risposta);
    if (i >= 0) return i;
    if (/^\d+$/.test(risposta)) return Number(risposta);
  }
  return -1;
}

function leggiNumero(r) {
  if (typeof r === 'number') return r;
  if (typeof r !== 'string') return NaN;
  const t = r.trim().replace('%', '').replace(/bb$/i, '').trim().replace(',', '.');
  return t === '' ? NaN : Number(t);
}

function leggiBooleano(r) {
  if (typeof r === 'boolean') return r;
  if (typeof r === 'string') {
    const t = r.trim().toLowerCase();
    if (['vero', 'v', 'true', 'si', 'sì'].includes(t)) return true;
    if (['falso', 'f', 'false', 'no'].includes(t)) return false;
  }
  if (r === 1 || r === 0) return r === 1;
  return null;
}

// → { giusta, giustaRisposta, spiegazione, dettagli }
//   giustaRisposta: scelta → indice dell'opzione giusta (dettagli.testo); vero-falso → booleano;
//   numero → il numero; ordina → l'ordine giusto; vincitore → nome o 'Pareggio';
//   combinazione → nome della combinazione; decisione → id dell'azione migliore.
//   dettagli.indiceGiusto (scelta, vincitore, combinazione) per evidenziare il bottone giusto.
export function correggi(esercizio, risposta) {
  if (!esercizio) throw new Error('Esercizio mancante');
  // gli esercizi già concreti (scelta, numero, …) si correggono così come sono: prepara mescolerebbe le opzioni
  const daPreparare = !esercizio.pronto && (['generato', 'vincitore', 'combinazione'].includes(esercizio.tipo) || (esercizio.tipo === 'decisione' && !esercizio.freq));
  const es = daPreparare ? prepara(esercizio) : esercizio;
  switch (es.tipo) {
    case 'scelta': {
      const opz = es.opzioni || [];
      const i = indiceOpzione(opz, risposta);
      const scelta = opz[i];
      const iGiusto = opz.findIndex((o) => o.giusta);
      const giusta = !!scelta?.giusta;
      const perche = scelta?.perche && (!giusta || !opz[iGiusto]?.perche) ? scelta.perche : null;
      return {
        giusta,
        giustaRisposta: iGiusto,
        spiegazione: unisci(perche, giusta ? null : opz[iGiusto]?.perche, es.spiegazione),
        dettagli: { indiceGiusto: iGiusto, testo: testoDi(opz[iGiusto]), scelta: i, giuste: opz.map((o, k) => (o.giusta ? k : -1)).filter((k) => k >= 0) },
      };
    }
    case 'vero-falso': {
      const r = leggiBooleano(risposta);
      const giusta = r !== null && r === !!es.giusta;
      return { giusta, giustaRisposta: !!es.giusta, spiegazione: unisci(es.spiegazione), dettagli: { testo: es.giusta ? 'Vero' : 'Falso' } };
    }
    case 'numero': {
      const x = leggiNumero(risposta);
      const toll = Number(es.tolleranza) || 0;
      const giusta = Number.isFinite(x) && Math.abs(x - es.risposta) <= toll + 1e-9;
      return {
        giusta, giustaRisposta: es.risposta,
        spiegazione: unisci(es.spiegazione),
        dettagli: { scarto: Number.isFinite(x) ? x - es.risposta : null, tolleranza: toll, unita: es.unita || '' },
      };
    }
    case 'ordina': {
      const giusto = es.giusto || [];
      let r = Array.isArray(risposta) ? risposta : [];
      if (r.every((x) => typeof x === 'number')) r = r.map((k) => es.elementi?.[k]);
      const giusta = r.length === giusto.length && r.every((x, k) => x === giusto[k]);
      const posti = r.map((x, k) => x === giusto[k]);
      return { giusta, giustaRisposta: giusto.slice(), spiegazione: unisci(es.spiegazione), dettagli: { posti } };
    }
    case 'vincitore':
    case 'combinazione': {
      const opz = es.opzioni || [];
      const i = indiceOpzione(opz, risposta);
      const scelta = testoDi(opz[i]) ?? (typeof risposta === 'string' ? risposta : null);
      const giusta = scelta === es.risposta;
      return {
        giusta, giustaRisposta: es.risposta,
        spiegazione: unisci(es.spiegazione),
        dettagli: es.tipo === 'vincitore'
          ? { indiceGiusto: opz.indexOf(es.risposta), vincitori: es.vincitori, descrizioni: es.descrizioni, pareggio: es.risposta === PAREGGIO }
          : { indiceGiusto: opz.indexOf(es.risposta), cinque: es.cinque, descrizione: es.descrizione },
      };
    }
    case 'decisione': {
      const azioni = es.azioni || [];
      let id = risposta;
      if (typeof risposta === 'number' && azioni[risposta]) id = azioni[risposta].id;
      const v = valutaScelta(es.freq || {}, id);
      const giusta = v.esito === 'perfetto' || v.esito === 'corretto';
      return {
        giusta, giustaRisposta: v.migliore,
        spiegazione: unisci(es.spiegazione),
        dettagli: {
          esito: v.esito, nomeEsito: ESITI[v.esito]?.nome, freq: es.freq, azioni,
          migliore: v.migliore, fScelta: v.fScelta, punteggio: v.punteggio,
          indiceGiusto: azioni.findIndex((a) => a.id === v.migliore),
        },
      };
    }
    default:
      throw new Error(`Tipo di esercizio sconosciuto: ${es.tipo}`);
  }
}

// --- Fine lezione: stelle, XP, adesivi, sblocchi ------------------------------------------------
export function stelleDa(errori, n) {
  if (errori <= 0) return 3;
  if (errori <= Math.max(1, Math.floor(n / 4))) return 2;
  return 1;
}

export function xpLezione({ n, tipo, stelle, primaVolta, migliorate }) {
  const base = Math.round((10 + 2 * n) * (tipo === 'sfida' ? 1.5 : 1));
  const bonus = stelle >= 3 ? 5 : 0;
  if (primaVolta) return base + bonus;
  if (migliorate) return Math.round(base * 0.5) + bonus;
  return Math.max(3, Math.round(base * 0.25));
}

function leggiEsiti(esiti, nLezione) {
  const lista = Array.isArray(esiti) ? esiti : Array.isArray(esiti?.esiti) ? esiti.esiti : [];
  const voci = lista.map((e) => (typeof e === 'boolean' ? { giusta: e } : { giusta: !!e?.giusta, indice: e?.indice }));
  const errori = voci.filter((e) => !e.giusta).length;
  const indici = new Set(voci.filter((e) => Number.isInteger(e.indice)).map((e) => e.indice));
  const n = esiti?.n || nLezione || (indici.size || voci.filter((e) => e.giusta).length || voci.length);
  return { errori, n, giuste: voci.filter((e) => e.giusta).length };
}

function aggiornaSerie(p, ora) {
  const g = giornoDi(ora);
  if (p.ultimoGiorno !== g) {
    p.serieGiorni = p.ultimoGiorno && giorniFra(p.ultimoGiorno, g) === 1 ? (p.serieGiorni || 0) + 1 : 1;
    p.ultimoGiorno = g;
    p.serieMigliore = Math.max(p.serieMigliore || 0, p.serieGiorni);
  }
  return g;
}

// esiti: la sessione (sessioneLezione), il suo .esiti, oppure [true, false, …] / [{ giusta }].
// Aggiorna dati.percorso. → { id, stelle, stellePrima, migliorate, primaVolta, errori, xp, adesivi,
//   unitaFinita, unita, sbloccate, serieGiorni }
export function chiudiLezione(dati, idLezione, esiti, ora = Date.now()) {
  const p = percorsoDi(dati);
  if (idLezione === 'ripasso') {
    const { errori, n } = leggiEsiti(esiti, 0);
    const stelle = stelleDa(errori, n);
    const xp = Math.max(5, 5 + n);
    p.ripassi = (p.ripassi || 0) + 1;
    p.xp = (p.xp || 0) + xp;
    aggiornaSerie(p, ora);
    const presi = premiMeritati(dati, ELENCO);
    p.adesivi.push(...presi);
    return { id: 'ripasso', stelle, stellePrima: 0, migliorate: false, primaVolta: false, errori, xp, adesivi: presi, unitaFinita: false, unita: null, sbloccate: [], serieGiorni: p.serieGiorni };
  }
  const t = trovaLezione(idLezione);
  if (!t) throw new Error(`Lezione inesistente: ${idLezione}`);
  const prima = calcola(dati);
  const { errori, n } = leggiEsiti(esiti, t.lezione.esercizi?.length || 0);
  const stelle = stelleDa(errori, n);
  const rec = p.lezioni[idLezione];
  const primaVolta = !(rec && rec.volte > 0);
  const stellePrima = rec?.stelle || 0;
  const migliorate = stelle > stellePrima;
  const giorno = aggiornaSerie(p, ora);
  p.lezioni[idLezione] = {
    ...(rec || {}),
    stelle: Math.max(stellePrima, stelle),
    volte: (rec?.volte || 0) + 1,
    ultima: giorno,
    errori,
  };
  const xp = xpLezione({ n, tipo: t.lezione.tipo, stelle, primaVolta, migliorate });
  p.xp = (p.xp || 0) + xp;

  const adesivi = [];
  const dai = (id) => { if (id && !p.adesivi.includes(id)) { p.adesivi.push(id); adesivi.push(id); } };
  if (primaVolta) dai(t.lezione.premio);
  // unità finita giocando tutte le lezioni (le saltate col test non danno l'adesivo)
  const u = t.unita;
  const tutteGiocate = u.lezioni.every((l) => p.lezioni[l.id]?.volte > 0);
  let unitaFinita = false;
  if (tutteGiocate && !p.unitaFinite.includes(u.id)) {
    p.unitaFinite.push(u.id);
    unitaFinita = true;
    dai(u.adesivo);
  }
  premiMeritati(dati, ELENCO, { giorno, migliorata: migliorate && !primaVolta }).forEach(dai);
  const dopo = calcola(dati);
  const statoPrima = Object.fromEntries(prima.nodi.map((x) => [x.id, x.stato]));
  const sbloccate = dopo.nodi.filter((x) => statoPrima[x.id] === 'bloccata' && x.stato !== 'bloccata').map((x) => x.id);
  return {
    id: idLezione, stelle, stellePrima, migliorate, primaVolta, errori, xp, adesivi,
    unitaFinita, unita: u.id, sbloccate, serieGiorni: p.serieGiorni,
  };
}

// --- Test iniziale -----------------------------------------------------------------------------
// testIniziale(esperienza, rng) → T = { esperienza, n: 10, corrente, esercizi, esiti, finito, … }
// Adattivo: dopo ogni risposta (rispondiTest) la domanda successiva viene da un'unità più avanti
// se hai risposto bene, più indietro se hai sbagliato (salti di 2 unità per le prime 4 domande,
// poi di 1). Si parte da un punto che dipende dall'esperienza; 'mai' = niente test.
export const DOMANDE_TEST = 10;
const PARTENZA_ESPERIENZA = { regole: 0.1, amici: 0.25, online: 0.45, teoria: 0.6 };

export function testIniziale(esperienza, rng = Math.random) {
  if (esperienza === 'mai' || !ELENCO.length) {
    return { esperienza, saltato: true, n: 0, corrente: null, esercizi: [], esiti: [], finito: true };
  }
  const N = ELENCO.length;
  const frac = PARTENZA_ESPERIENZA[esperienza] ?? PARTENZA_ESPERIENZA.regole;
  const T = {
    esperienza, saltato: false, n: DOMANDE_TEST,
    livello: Math.max(0, Math.min(N - 1, Math.round(frac * (N - 1)))),
    passoLungo: N >= 8 ? 2 : 1,
    corrente: null, esercizi: [], esiti: [], usati: new Set(), finito: false,
  };
  Object.defineProperty(T, 'rng', { value: rng, enumerable: false });
  T.corrente = pescaTest(T, T.livello);
  if (!T.corrente) { T.finito = true; T.n = 0; }
  return T;
}

// le domande di test dell'unità; finite quelle, gli esercizi delle sue lezioni (prima le sfide)
function candidatiTest(iu, usati) {
  const u = ELENCO[iu];
  const test = (u.test || []).map((es, k) => ({ es, chiave: `${u.id}:t${k}` })).filter((c) => !usati.has(c.chiave));
  if (test.length) return test;
  const lezioni = [...u.lezioni].sort((a, b) => (b.tipo === 'sfida') - (a.tipo === 'sfida'));
  for (const l of lezioni) {
    const liberi = (l.esercizi || []).map((es, k) => ({ es, chiave: `${l.id}:e${k}` })).filter((c) => !usati.has(c.chiave));
    if (liberi.length) return liberi;
  }
  return [];
}

function pescaTest(T, L) {
  const N = ELENCO.length;
  // l'unità voluta, poi le vicine (prima quelle sotto, più facili)
  const ordine = [L];
  for (let d = 1; d < N; d++) { if (L - d >= 0) ordine.push(L - d); if (L + d < N) ordine.push(L + d); }
  for (const iu of ordine) {
    let liberi;
    while ((liberi = candidatiTest(iu, T.usati)).length) {
      const k = Math.floor(T.rng() * liberi.length);
      const c = liberi.splice(k, 1)[0];
      T.usati.add(c.chiave);
      try {
        const es = { ...prepara(c.es, T.rng), id: `test-${T.esercizi.length + 1}`, unitaTest: Number(ELENCO[iu].numero) || iu + 1, indiceUnitaTest: iu };
        T.esercizi.push(es);
        return es;
      } catch (e) { /* esercizio difettoso: il prossimo */ }
    }
  }
  return null;
}

// → la correzione, più { finito, indice }
export function rispondiTest(T, risposta) {
  if (T.finito || !T.corrente) throw new Error('Il test è finito');
  const es = T.corrente;
  const c = correggi(es, risposta);
  T.esiti.push({ unita: es.unitaTest, indiceUnita: es.indiceUnitaTest, giusta: c.giusta });
  const passo = T.esiti.length <= 4 ? T.passoLungo : 1;
  const N = ELENCO.length;
  T.livello = c.giusta ? Math.min(N - 1, T.livello + passo) : Math.max(0, T.livello - passo);
  if (T.esiti.length >= T.n) { T.finito = true; T.corrente = null; }
  else {
    T.corrente = pescaTest(T, T.livello);
    if (!T.corrente) { T.finito = true; T.n = T.esiti.length; }
  }
  return { ...c, finito: T.finito, indice: T.esiti.length };
}

const FRASI_LIVELLO = {
  principiante: 'Partiamo dalle basi: carte, combinazioni e come si gioca una mano. Ti guido io, passo per passo.',
  base: 'Le regole le conosci già: saltiamo le primissime cose.',
  intermedio: 'Hai già un buon occhio: si comincia a ragionare con posizione, range e numeri.',
  avanzato: 'Te la cavi bene anche con la matematica del poker: andiamo sulle decisioni difficili.',
  esperto: 'Sai il fatto tuo! Restano le cose più fini: GTO, equilibrio e sfruttamento.',
};

// esiti: T (il test) o il suo .esiti ([{ unita (numero), giusta }]).
// Un'unità è "padroneggiata" se fino a lì hai risposto bene ad almeno il 70% delle domande e hai
// azzeccato almeno una domanda di quell'unità o di una dopo. Si parte dall'unità dopo l'ultima
// padroneggiata (o dall'ultima, se le sai tutte).
export function esitoTest(esiti) {
  const lista = Array.isArray(esiti) ? esiti : esiti?.esiti || [];
  const esperienza = Array.isArray(esiti) ? null : esiti?.esperienza ?? null;
  const numeri = ELENCO.map((u, i) => Number(u.numero) || i + 1);
  let migliore = 0;
  for (const k of numeri) {
    const fino = lista.filter((e) => e.unita <= k);
    if (!fino.length) continue;
    const giuste = fino.filter((e) => e.giusta).length;
    const prova = lista.some((e) => e.giusta && e.unita >= k);
    if (giuste / fino.length >= 0.7 && prova) migliore = k;
  }
  let unitaPartenza = numeri[0] ?? 1;
  if (migliore) unitaPartenza = numeri.find((k) => k > migliore) ?? numeri[numeri.length - 1];
  const pos = numeri.indexOf(unitaPartenza);
  const f = numeri.length ? (pos + 1) / numeri.length : 0;
  let livello;
  if (pos <= 0) livello = 'principiante';
  else if (f <= 0.27) livello = 'base';
  else if (f <= 0.6) livello = 'intermedio';
  else if (f <= 0.87) livello = 'avanzato';
  else livello = 'esperto';
  const u = ELENCO[pos];
  const giuste = lista.filter((e) => e.giusta).length;
  const testa = lista.length ? `Hai risposto bene a ${giuste} domande su ${lista.length}. ` : '';
  const coda = u ? ` Partiamo dall\u2019unità ${unitaPartenza}: \u00ab${u.titolo}\u00bb.${pos > 0 ? ' Le unità prima restano aperte, se vuoi ripassarle.' : ''}` : '';
  return {
    unitaPartenza, livello, esperienza, giuste, totale: lista.length,
    titoloUnita: u?.titolo || null,
    spiegazione: testa + FRASI_LIVELLO[livello] + coda,
  };
}

// Segna come superate le unità prima della partenza (non si torna mai indietro).
export function applicaTest(dati, esito) {
  const p = percorsoDi(dati);
  p.testFatto = true;
  p.unitaPartenza = Math.max(Number(p.unitaPartenza) || 1, Number(esito?.unitaPartenza) || 1);
  if (esito?.livello) p.livello = esito.livello;
  if (esito?.esperienza) p.esperienza = esito.esperienza;
  return statoPercorso(dati);
}

// Risposta alla domanda iniziale. 'mai' = niente test: si parte dall'unità 1.
export function impostaEsperienza(dati, esperienza) {
  const p = percorsoDi(dati);
  p.esperienza = esperienza;
  if (esperienza === 'mai') {
    p.testFatto = true;
    p.livello = p.livello || 'principiante';
  }
  return statoPercorso(dati);
}
