// Libreria dei flop PRE-RISOLTI (lettura). La usa l'app nel browser e i test in Node.
//
// I flop si risolvono di notte sul PC con tools/presolvi.mjs (solver multi-strada di
// src/solver/strade.js) e finiscono in dati/flop/<config>/<flop>.json, con l'elenco in
// dati/flop/indice.json. Qui si legge la strategia della PRIMA strada (il flop) per la mano
// dell'eroe in una situazione dell'app.
//
// Pezzi:
//  - formaCanonica(board): rappresentante dell'isomorfismo dei semi (24 permutazioni) e la
//    permutazione usata, da applicare anche alle carte dell'eroe;
//  - distanzaFlop / flopPiuVicino: se il flop esatto non è in libreria si usa il più simile per
//    texture (stessa classe di semi e di accoppiamento, ranghi vicini, più peso alle carte alte)
//    e le carte dell'eroe si trasportano su quel flop con una mappa dei ranghi e dei semi
//    (chi aveva top pair resta con top pair, un'overcard resta overcard, il progetto colore
//    resta progetto colore). È un'approssimazione e lo diciamo: esatto = false;
//  - comprimiEstratto / decomprimiEstratto: il formato compatto dei file (frequenze quantizzate
//    a byte 0..255 in base64, una lista di combo per giocatore);
//  - configurazioneDa(sit) e strategiaFlopDaLibreria(sit).
//
// Campi di `sit` usati: board (3 carte), mie, strada ('flop' o assente), pot, stack, daPagare,
// puntataVillain, ruolo ('aggressore'|'difensore'), inPosizione, tipoPiatto ('singolo'|'3bet'),
// heroPos e villainPos (es. 'BTN', 'BB': senza di loro non si sa quale configurazione usare →
// null; li mettono i generatori di spot e la simulazione). Facoltativi: azioniStrada ([{pos, id,
// importo}], le azioni del flop come le scrivono generatori e simulazione: ogni puntata o rilancio
// visto si mappa sulla misura più vicina del nodo, così anche misure diverse da quelle risolte
// trovano un nodo), potInizio e stackInizio (piatto e stack a inizio flop, se l'eroe ha già
// puntato), percorsoFlop (array di id del solver, se si vuole dare il percorso a mano).
// La libreria si risolve con le stesse misure che l'app propone al flop (33% e 75%, all-in con SPR
// basso: TAGLIE_LIBRERIA di src/postflop/misure.js), ma con un solo rilancio per strada: di fronte
// a una 3bet sul flop non c'è un nodo e si torna null.

import { RANGHI, SEMI } from '../motore/carte.js';

// ---------------------------------------------------------------------------
// Forma canonica

const PERMUTAZIONI = [];
(function genera(pref, resto) {
  if (!resto.length) { PERMUTAZIONI.push(pref); return; }
  for (let i = 0; i < resto.length; i++) genera([...pref, resto[i]], [...resto.slice(0, i), ...resto.slice(i + 1)]);
})([], [0, 1, 2, 3]);

const valore = (r) => RANGHI.indexOf(r) + 2; // '2' → 2 … 'A' → 14

// ordine delle carte nel flop canonico: rango decrescente, poi seme nell'ordine di SEMI (s h d c)
function confronta(a, b) {
  const d = valore(b[0]) - valore(a[0]);
  return d || SEMI.indexOf(a[1]) - SEMI.indexOf(b[1]);
}

/**
 * Rappresentante canonico di un flop rispetto alle permutazioni dei semi.
 * → { flop: 'Ks7s2h', carte: ['Ks','7s','2h'], semi: { seme originale → seme canonico } }
 * Il rappresentante è, fra le 24 permutazioni, quello con le carte in ordine di rango e i semi
 * "più bassi" possibili (s, poi h, d, c): Kd7d2c → Ks7s2h, 7c7d2c → 7s7h2s.
 */
export function formaCanonica(board) {
  if (!board || board.length !== 3) throw new Error('Il flop deve avere 3 carte');
  let migliore = null;
  for (const p of PERMUTAZIONI) {
    const carte = board.map((c) => c[0] + SEMI[p[SEMI.indexOf(c[1])]]).sort(confronta);
    const chiave = carte.map((c) => c[0] + SEMI.indexOf(c[1])).join('');
    if (!migliore || chiave < migliore.chiave) migliore = { chiave, carte, p };
  }
  const semi = {};
  for (let i = 0; i < 4; i++) semi[SEMI[i]] = SEMI[migliore.p[i]];
  return { flop: migliore.carte.join(''), carte: migliore.carte, semi };
}

/** Applica una mappa dei semi a delle carte. */
export function applicaSemi(carte, semi) {
  return carte.map((c) => c[0] + semi[c[1]]);
}

export function carteDiFlop(flop) {
  return [flop.slice(0, 2), flop.slice(2, 4), flop.slice(4, 6)];
}

// ---------------------------------------------------------------------------
// Texture e distanza fra flop canonici

/** Caratteristiche di un flop canonico (stringa 'Ks7s2h'). */
export function struttura(flop) {
  const carte = carteDiFlop(flop);
  const v = carte.map((c) => valore(c[0]));
  const semi = carte.map((c) => c[1]);
  const nSemi = new Set(semi).size;
  const nRanghi = new Set(v).size;
  const classeSemi = nSemi === 1 ? 'm' : nSemi === 2 ? 'b' : 'r'; // monotone, bicolore, arcobaleno
  const accoppiato = nRanghi === 3 ? 'n' : nRanghi === 2 ? 'p' : 't'; // niente, coppia, tris
  // nel bicolore: quali posizioni (0 = carta alta) hanno lo stesso seme
  let coppiaColore = '';
  if (classeSemi === 'b') {
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) if (semi[i] === semi[j]) coppiaColore = '' + i + j;
  }
  // finestre di scala: quante sequenze di 5 ranghi (asso anche basso) contengono tutti i ranghi
  const distinti = [...new Set(v)];
  let finestre = 0;
  for (let lo = 1; lo <= 10; lo++) {
    if (distinti.every((x) => (x >= lo && x <= lo + 4) || (x === 14 && lo === 1))) finestre++;
  }
  return { v, semi, classeSemi, accoppiato, coppiaColore, finestre, classe: classeSemi + accoppiato };
}

const LONTANO = 1000;

/**
 * Distanza di texture fra due flop canonici: LONTANO se cambia la classe di semi o di
 * accoppiamento, altrimenti differenza dei ranghi pesata (3, 2, 1.5 dalla carta alta alla bassa),
 * + 4 se uno ha l'asso e l'altro no, + 1.5 per finestra di scala di differenza,
 * + 3 se nel bicolore le due carte dello stesso seme sono in posizioni diverse.
 */
export function distanzaFlop(a, b) {
  const A = typeof a === 'string' ? struttura(a) : a;
  const B = typeof b === 'string' ? struttura(b) : b;
  if (A.classe !== B.classe) return LONTANO;
  let d = 3 * Math.abs(A.v[0] - B.v[0]) + 2 * Math.abs(A.v[1] - B.v[1]) + 1.5 * Math.abs(A.v[2] - B.v[2]);
  if ((A.v[0] === 14) !== (B.v[0] === 14)) d += 4;
  d += 1.5 * Math.abs(A.finestre - B.finestre);
  if (A.coppiaColore !== B.coppiaColore) d += 3;
  return d;
}

// semi ordinati per "ruolo" sul flop: prima quelli presenti più volte, poi per prima posizione
function ruoliSemi(carte) {
  const conta = {}, prima = {};
  carte.forEach((c, i) => { conta[c[1]] = (conta[c[1]] || 0) + 1; if (!(c[1] in prima)) prima[c[1]] = i; });
  const presenti = Object.keys(conta).sort((x, y) => conta[y] - conta[x] || prima[x] - prima[y]);
  const assenti = SEMI.split('').filter((s) => !(s in conta));
  return presenti.concat(assenti);
}

// mappa dei ranghi da un flop all'altro: le carte del flop vanno nelle carte del flop
// corrispondenti, gli altri ranghi restano nello stesso intervallo fra due carte del flop
function mappaRanghi(vDa, vA) {
  const ancoreDa = [15, ...new Set(vDa), 1];
  const ancoreA = [15, ...new Set(vA), 1];
  const mappa = {};
  for (let x = 2; x <= 14; x++) {
    const k = ancoreDa.indexOf(x);
    if (k > 0 && k < ancoreDa.length - 1) { mappa[x] = ancoreA[k]; continue; }
    let i = 0;
    while (!(ancoreDa[i] > x && x > ancoreDa[i + 1])) i++;
    const hiD = ancoreDa[i], loD = ancoreDa[i + 1], hiA = ancoreA[i], loA = ancoreA[i + 1];
    const meta = loA + ((x - loD) / (hiD - loD)) * (hiA - loA);
    let scelto = null;
    for (let y = loA + 1; y < hiA; y++) {
      if (y < 2 || y > 14) continue;
      if (scelto === null || Math.abs(y - meta) < Math.abs(scelto - meta)) scelto = y;
    }
    if (scelto === null) {
      // intervallo vuoto sul flop d'arrivo: il rango libero più vicino
      for (let y = 2; y <= 14; y++) {
        if (ancoreA.includes(y)) continue;
        if (scelto === null || Math.abs(y - meta) < Math.abs(scelto - meta)) scelto = y;
      }
    }
    mappa[x] = scelto;
  }
  return mappa;
}

/**
 * Il flop della libreria più adatto a `board`.
 * disponibili: lista di flop canonici ('Ks7s2h', ...).
 * → { flop, esatto, distanza, canonico, semi, semiVerso, ranghiVerso } oppure null se la lista è vuota.
 *   semi: seme originale → canonico; semiVerso: canonico → libreria; ranghiVerso: valore → valore.
 */
export function flopPiuVicino(board, disponibili) {
  if (!disponibili || !disponibili.length) return null;
  const can = formaCanonica(board);
  if (disponibili.includes(can.flop)) {
    return { flop: can.flop, esatto: true, distanza: 0, canonico: can.flop, semi: can.semi, semiVerso: null, ranghiVerso: null };
  }
  const S = struttura(can.flop);
  let migliore = null, dMin = Infinity;
  for (const f of disponibili) {
    const d = distanzaFlop(S, struttura(f));
    if (d < dMin) { dMin = d; migliore = f; }
  }
  const carteDa = carteDiFlop(can.flop), carteA = carteDiFlop(migliore);
  const rDa = ruoliSemi(carteDa), rA = ruoliSemi(carteA);
  const semiVerso = {};
  for (let i = 0; i < 4; i++) semiVerso[rDa[i]] = rA[i];
  return {
    flop: migliore, esatto: false, distanza: dMin, canonico: can.flop, semi: can.semi,
    semiVerso, ranghiVerso: mappaRanghi(S.v, struttura(migliore).v),
  };
}

const RANGO = (x) => RANGHI[x - 2];

/** Le carte dell'eroe portate sul flop scelto da flopPiuVicino (stessa permutazione o mappa). */
export function trasformaCarte(vicino, mie) {
  const canoniche = applicaSemi(mie, vicino.semi);
  if (vicino.esatto) return canoniche;
  const board = carteDiFlop(vicino.flop);
  const ancore = new Set(board.map((c) => valore(c[0])));
  let v = canoniche.map((c) => vicino.ranghiVerso[valore(c[0])]);
  const s = canoniche.map((c) => vicino.semiVerso[c[1]]);
  // due ranghi diversi finiti sullo stesso: allarga (prima su la più alta, poi giù la più bassa)
  const v0 = canoniche.map((c) => valore(c[0]));
  if (v0[0] !== v0[1] && v[0] === v[1]) {
    const alta = v0[0] > v0[1] ? 0 : 1, bassa = 1 - alta;
    if (v[alta] + 1 <= 14 && !ancore.has(v[alta] + 1)) v[alta]++;
    else if (v[bassa] - 1 >= 2 && !ancore.has(v[bassa] - 1)) v[bassa]--;
  }
  const out = [RANGO(v[0]) + s[0], RANGO(v[1]) + s[1]];
  // carta già sul flop o doppione: cambia seme (prima i semi che non sono sul flop)
  const ordineSemi = ruoliSemi(board).slice().reverse();
  for (let i = 0; i < 2; i++) {
    const occupata = (c) => board.includes(c) || c === out[1 - i];
    if (!occupata(out[i])) continue;
    for (const alt of ordineSemi) {
      const c = out[i][0] + alt;
      if (!occupata(c)) { out[i] = c; break; }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Formato compatto dei file
//
// Estratto (da estraiPrimaStrada): { board, nodi: { 'check,bet75': { giocatore, azioni, etichette,
//   freq: { 'AhKh': [f0, f1, ...] } } }, sfruttabilita, meta }.
// File: { v: 1, board, sfruttabilita, meta, combo: { giocatore: 'AhKh,AdKd,...' },
//   nodi: { chiave: { giocatore, azioni, etichette, (altri campi), q: base64, k?: base64 } } }
//   q: per ogni combo del nodo (nell'ordine della lista del giocatore) nA-1 byte; l'ultima azione
//   è 255 - somma. k (se c'è): maschera di bit delle combo della lista presenti nel nodo.
// Con 1/255 di risoluzione l'errore massimo è ~0.2% per azione.

function aBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function daBase64(testo) {
  const s = atob(testo);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

// arrotonda un vettore di frequenze a interi che sommano a 255 (resti più grandi)
function quantizza(f) {
  let t = 0;
  for (const x of f) t += x > 0 ? x : 0;
  if (!(t > 0)) { const q = new Array(f.length).fill(0); q[0] = 255; return q; }
  const grezzi = f.map((x) => ((x > 0 ? x : 0) / t) * 255);
  const q = grezzi.map(Math.floor);
  let resto = 255 - q.reduce((a, b) => a + b, 0);
  const ordine = grezzi.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0]);
  for (let k = 0; resto > 0; k++, resto--) q[ordine[k % q.length][1]]++;
  return q;
}

export function comprimiEstratto(estratto) {
  const { nodi, ...resto } = estratto;
  const liste = {};
  for (const chiave in nodi) {
    const g = String(nodi[chiave].giocatore);
    const set = liste[g] || (liste[g] = new Set());
    for (const c in nodi[chiave].freq) set.add(c);
  }
  const combo = {};
  const indice = {};
  for (const g in liste) {
    const l = [...liste[g]].sort();
    combo[g] = l.join(',');
    indice[g] = new Map(l.map((c, i) => [c, i]));
  }
  const nodiOut = {};
  for (const chiave in nodi) {
    const { freq, ...campi } = nodi[chiave];
    const g = String(campi.giocatore);
    const lista = combo[g].split(',');
    const nA = campi.azioni.length;
    const presenti = lista.filter((c) => c in freq);
    const q = new Uint8Array(presenti.length * (nA - 1));
    presenti.forEach((c, i) => {
      const v = quantizza(freq[c]);
      for (let a = 0; a < nA - 1; a++) q[i * (nA - 1) + a] = v[a];
    });
    const n = { ...campi, q: aBase64(q) };
    if (presenti.length !== lista.length) {
      const m = new Uint8Array(Math.ceil(lista.length / 8));
      for (const c of presenti) { const i = indice[g].get(c); m[i >> 3] |= 1 << (i & 7); }
      n.k = aBase64(m);
    }
    nodiOut[chiave] = n;
  }
  return { v: 1, ...resto, combo, nodi: nodiOut };
}

export function decomprimiEstratto(file) {
  if (!file || file.v !== 1) throw new Error('Formato del file del flop sconosciuto');
  const { v, combo, nodi, ...resto } = file;
  const liste = {};
  for (const g in combo) liste[g] = combo[g] ? combo[g].split(',') : [];
  const nodiOut = {};
  for (const chiave in nodi) {
    const { q, k, ...campi } = nodi[chiave];
    const lista = liste[String(campi.giocatore)] || [];
    let presenti = lista;
    if (k) {
      const m = daBase64(k);
      presenti = lista.filter((_, i) => m[i >> 3] & (1 << (i & 7)));
    }
    const nA = campi.azioni.length;
    const b = daBase64(q);
    const freq = {};
    presenti.forEach((c, i) => {
      const f = new Array(nA);
      let s = 0;
      for (let a = 0; a < nA - 1; a++) { f[a] = b[i * (nA - 1) + a] / 255; s += b[i * (nA - 1) + a]; }
      f[nA - 1] = (255 - s) / 255;
      freq[c] = f;
    });
    nodiOut[chiave] = { ...campi, freq };
  }
  return { ...resto, nodi: nodiOut };
}

// ---------------------------------------------------------------------------
// Configurazioni (le stesse di src/postflop/spot.js) e situazioni dell'app

// ordine di parola postflop: chi ha il numero più alto è in posizione
export const ORDINE_POSTFLOP = { SB: 0, BB: 1, UTG: 2, HJ: 3, CO: 4, BTN: 5 };

/**
 * Nome della configurazione: '<tipoPiatto>_<aggressore>_<difensore>'.
 * Piatto singolo: aggressore = chi apre, difensore = chi chiama (singolo_BTN_BB).
 * Piatto 3bet: aggressore = chi fa 3bet, difensore = chi aveva aperto e chiama (3bet_BB_BTN).
 */
export function nomeConfigurazione(tipoPiatto, aggressore, difensore) {
  return tipoPiatto + '_' + aggressore + '_' + difensore;
}

/** La configurazione di una situazione dell'app, o null se mancano le posizioni. */
export function configurazioneDa(sit) {
  const hero = sit.heroPos, villain = sit.villainPos;
  if (!hero || !villain || !(hero in ORDINE_POSTFLOP) || !(villain in ORDINE_POSTFLOP)) return null;
  if (sit.ruolo !== 'aggressore' && sit.ruolo !== 'difensore') return null;
  const tipo = sit.tipoPiatto || 'singolo';
  const aggr = sit.ruolo === 'aggressore' ? hero : villain;
  const dif = sit.ruolo === 'aggressore' ? villain : hero;
  return nomeConfigurazione(tipo, aggr, dif);
}

// ---------------------------------------------------------------------------
// Caricamento (fetch nel browser, `leggi` iniettabile in Node) con cache in memoria

const CACHE = new Map();

function carica(url, leggi) {
  if (CACHE.has(url)) return CACHE.get(url);
  const p = (async () => {
    if (leggi) {
      const testo = await leggi(url);
      return typeof testo === 'string' ? JSON.parse(testo) : testo;
    }
    const r = await fetch(url);
    if (!r.ok) throw new Error('HTTP ' + r.status + ' per ' + url);
    return r.json();
  })();
  CACHE.set(url, p);
  p.catch(() => CACHE.delete(url)); // un errore (rete assente...) non resta in cache
  return p;
}

/** Svuota la cache in memoria (per i test o dopo aver aggiornato la libreria). */
export function svuotaCacheLibreria() {
  CACHE.clear();
  estrattiDecompressi.clear();
}

const estrattiDecompressi = new Map();

async function caricaEstratto(url, leggi) {
  if (estrattiDecompressi.has(url)) return estrattiDecompressi.get(url);
  const file = await carica(url, leggi);
  const estratto = file.v === 1 ? decomprimiEstratto(file) : file;
  estrattiDecompressi.set(url, estratto);
  if (estrattiDecompressi.size > 40) estrattiDecompressi.delete(estrattiDecompressi.keys().next().value);
  return estratto;
}

let modStrade = null;
async function funzioneLettura(opzioni) {
  if (opzioni.strategiaDaEstratto) return opzioni.strategiaDaEstratto;
  if (!modStrade) modStrade = import('./strade.js');
  return (await modStrade).strategiaDaEstratto;
}

// importo di un'azione di puntata in bb (per scegliere quella più vicina alla puntata vista),
// quando il nodo non ha gli importi salvati
function importoAzione(id, pot, stack, base) {
  if (id === 'allin') return stack;
  const m = /^bet(\d+)$/.exec(id);
  if (m) return (Number(m[1]) / 100) * pot;
  if (id === 'raise') return 3 * base;
  const r = /^raise(\d+)(?:_(\d+))?$/.exec(id);
  if (r) return Number(r[1] + '.' + (r[2] || '0')) * base;
  return null;
}

/** L'id di puntata del nodo più vicino all'importo visto (confronto in scala logaritmica). */
export function puntataPiuVicina(azioni, importo, pot, stack, base = 0) {
  let migliore = null, dMin = Infinity;
  for (const id of azioni) {
    const x = importoAzione(id, pot, stack, base);
    if (!(x > 0)) continue;
    const d = Math.abs(Math.log(x / importo));
    if (d < dMin) { dMin = d; migliore = id; }
  }
  return migliore;
}

const chiaveNodo = (percorso) => percorso.join(',');

const AGGRESSIVA = (id) => id === 'allin' || /^bet\d+$/.test(id) || /^raise/.test(id);

/**
 * Il percorso nell'estratto per le azioni viste sul flop ([{ id, importo }], importo = totale messo
 * sulla strada): check, call e fold restano uguali, puntate e rilanci vanno sull'azione aggressiva
 * del nodo con l'importo più vicino (scala logaritmica). null se un nodo manca.
 */
export function percorsoDaAzioni(estratto, azioni, pot, stack) {
  const percorso = [];
  let base = 0;
  for (const a of azioni) {
    const nodo = estratto.nodi[chiaveNodo(percorso)];
    if (!nodo) return null;
    if (!AGGRESSIVA(a.id)) {
      if (!nodo.azioni.includes(a.id)) return null;
      percorso.push(a.id);
      continue;
    }
    let migliore = null, dMin = Infinity;
    nodo.azioni.forEach((id, i) => {
      if (!AGGRESSIVA(id)) return;
      const x = nodo.importi ? nodo.importi[i] : importoAzione(id, pot, stack, base);
      if (!(x > 0) || !(a.importo > 0)) return;
      const d = Math.abs(Math.log(x / a.importo));
      if (d < dMin) { dMin = d; migliore = id; }
    });
    if (!migliore) return null;
    percorso.push(migliore);
    base = a.importo;
  }
  return percorso;
}

function cercaCombo(nodo, mie) {
  const [a, b] = mie;
  if ((a + b) in nodo.freq) return [a, b];
  if ((b + a) in nodo.freq) return [b, a];
  return null;
}

/**
 * Strategia del flop presa dalla libreria pre-risolta.
 * → { azioni: [{id, etichetta, importo}], freq: {id: f}, esatto, flopUsato, config, percorso,
 *     mieUsate, distanza, sfruttabilita } oppure null (niente di adatto: l'app usa l'approssimazione).
 * opzioni: base (cartella della libreria), leggi(url) → testo/oggetto (per Node),
 *          distanzaMax (oltre questa distanza di texture non si usa il flop vicino, default 12),
 *          strategiaDaEstratto (per iniettare la lettura, default quella di strade.js).
 */
export async function strategiaFlopDaLibreria(sit, opzioni = {}) {
  const { base = './dati/flop/', leggi = null, distanzaMax = 12 } = opzioni;
  if (!sit || !sit.board || sit.board.length !== 3 || (sit.strada && sit.strada !== 'flop')) return null;
  if (!sit.mie || sit.mie.length !== 2) return null;
  const config = configurazioneDa(sit);
  if (!config) return null;

  let indice;
  try { indice = await carica(base + 'indice.json', leggi); } catch (e) { return null; }
  const voce = indice && indice.configurazioni && indice.configurazioni[config];
  if (!voce || !voce.flop) return null;
  const vicino = flopPiuVicino(sit.board, Object.keys(voce.flop));
  if (!vicino || vicino.distanza > distanzaMax) return null;

  let estratto;
  try { estratto = await caricaEstratto(base + config + '/' + vicino.flop + '.json', leggi); } catch (e) { return null; }
  const meta = estratto.meta || {};
  const pot = meta.pot || voce.pot || sit.pot;
  const stack = meta.stack || voce.stack || sit.stack;
  // il piatto dell'app deve essere quello risolto (altrimenti non è la stessa situazione)
  const potApp = sit.potInizio > 0 ? sit.potInizio : sit.pot;
  const stackApp = sit.stackInizio > 0 ? sit.stackInizio : sit.stack;
  if (potApp > 0 && Math.abs(potApp - pot) / pot > 0.15) return null;
  if (stackApp > 0 && Math.abs(stackApp - stack) / stack > 0.15) return null;

  // percorso: OOP parla per primo
  let percorso;
  if (Array.isArray(sit.percorsoFlop)) percorso = sit.percorsoFlop.slice();
  else if (Array.isArray(sit.azioniStrada)) {
    // le azioni del flop dei due giocatori (un fold o un terzo giocatore: niente libreria)
    if (sit.azioniStrada.some((a) => a.id === 'fold' || (a.pos && sit.villainPos && a.pos !== sit.heroPos && a.pos !== sit.villainPos))) return null;
    percorso = percorsoDaAzioni(estratto, sit.azioniStrada, pot, stack);
    if (!percorso) return null;
  } else {
    const puntata = sit.daPagare > 0 ? (sit.puntataVillain || sit.daPagare) : 0;
    const prefisso = sit.inPosizione ? [] : ['check'];
    if (puntata > 0) {
      const nodo = estratto.nodi[chiaveNodo(prefisso)];
      if (!nodo) return null;
      const id = puntataPiuVicina(nodo.azioni, puntata, pot, stack);
      if (!id) return null;
      percorso = [...prefisso, id];
    } else percorso = sit.inPosizione ? ['check'] : [];
  }
  const nodo = estratto.nodi[chiaveNodo(percorso)];
  if (!nodo) return null;
  // il nodo deve essere dell'eroe (OOP o IP)
  if (nodo.giocatore && nodo.giocatore !== (sit.inPosizione ? 'IP' : 'OOP')) return null;

  const mieUsate = trasformaCarte(vicino, sit.mie);
  const leggiStrategia = await funzioneLettura(opzioni);
  const trovata = cercaCombo(nodo, mieUsate);
  let risposta;
  if (trovata) {
    risposta = leggiStrategia(estratto, percorso, trovata);
  } else {
    // combo non nel range risolto (capita col flop vicino): media delle combo della stessa mano
    const nome = nome169(mieUsate);
    const simili = Object.keys(nodo.freq).filter((c) => nome169([c.slice(0, 2), c.slice(2)]) === nome);
    if (!simili.length) return null;
    const primo = simili[0];
    risposta = leggiStrategia(estratto, percorso, [primo.slice(0, 2), primo.slice(2)]);
    const freq = {};
    nodo.azioni.forEach((id, a) => {
      let s = 0;
      for (const c of simili) s += nodo.freq[c][a];
      freq[id] = s / simili.length;
    });
    risposta = { ...risposta, freq };
  }
  if (!risposta || !risposta.freq) return null;
  return {
    azioni: risposta.azioni, freq: risposta.freq,
    esatto: vicino.esatto, flopUsato: vicino.flop, config, percorso,
    mieUsate, distanza: vicino.distanza, sfruttabilita: estratto.sfruttabilita,
  };
}

function nome169([a, b]) {
  const r1 = valore(a[0]), r2 = valore(b[0]);
  if (r1 === r2) return a[0] + b[0];
  const [hi, lo] = r1 > r2 ? [a, b] : [b, a];
  return hi[0] + lo[0] + (a[1] === b[1] ? 's' : 'o');
}
