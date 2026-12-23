// Generatori di esercizi del Percorso e "preparazione" degli esercizi (docs/percorso-contratto.md).
//
// GENERATORI[nome](rng, parametri) → esercizio concreto, già pronto (risposta calcolata, spot
// costruito col motore dell'app). prepara(esercizio, rng) trasforma un esercizio dei contenuti in
// uno pronto: i 'generato' passano dal loro generatore, 'vincitore' e 'combinazione' ricevono
// opzioni e risposta dal valutatore, 'decisione' riceve lo spot vero con le frequenze GTO.
//
// Modulo puro: niente DOM, niente salvataggi. Le carte sono stringhe 'As', 'Td', ...

import { RANGHI, SEMI, nuovoMazzo, mescola, comboACaso, numeroCombo, TUTTE_LE_MANI } from '../motore/carte.js';
import { valuta, valutaCodici, codice, classificaMano } from '../motore/valuta.js';
import { POSIZIONI } from '../motore/range.js';
import { creaSpot, strategiaCache, rangeDiArrivo, bordo, spotDelloStack, leggiStack, STACK_DEFAULT } from '../allenamento/preflop.js';
import { generaSpotPostflop, strategiaPostflop } from '../postflop/strategia.js';
import { generaSpotMultiway } from '../postflop/spot.js';
import { strategiaMultiway } from '../postflop/multiway.js';
import { postiPreflop } from '../ui/vista.js';

// --- Piccoli attrezzi ------------------------------------------------------------
const scegli = (rng, lista) => lista[Math.floor(rng() * lista.length) % lista.length];
const intero = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));
const mescolata = (lista, rng) => mescola(lista.slice(), rng);
// numeri all'italiana: virgola decimale, al massimo `dec` decimali
export function fmt(x, dec = 1) {
  const p = Math.pow(10, dec);
  return String(Math.round(x * p) / p).replace('.', ',');
}
const bb = (x) => fmt(x) + ' bb';
const pct = (x, dec = 0) => fmt(x * 100, dec) + '%';

function pescaPesata(lista, pesi, rng) {
  const tot = pesi.reduce((a, b) => a + b, 0);
  if (!(tot > 0)) return scegli(rng, lista);
  let r = rng() * tot;
  for (let i = 0; i < lista.length; i++) {
    r -= pesi[i];
    if (r <= 0) return lista[i];
  }
  return lista[lista.length - 1];
}

// --- Nomi delle carte e delle combinazioni ---------------------------------------
const NOME = { A: 'Asso', K: 'Re', Q: 'Donna', J: 'Jack', T: 'Dieci', 9: 'Nove', 8: 'Otto', 7: 'Sette', 6: 'Sei', 5: 'Cinque', 4: 'Quattro', 3: 'Tre', 2: 'Due' };
const PLURALE = { A: 'Assi', K: 'Re', Q: 'Donne', J: 'Jack', T: 'Dieci', 9: 'Nove', 8: 'Otto', 7: 'Sette', 6: 'Sei', 5: 'Cinque', 4: 'Quattro', 3: 'Tre', 2: 'Due' };
const SIMBOLO = { s: '♠', h: '♥', d: '♦', c: '♣' };
const NOME_SEME = { s: 'picche', h: 'cuori', d: 'quadri', c: 'fiori' };
const nomeR = (r) => NOME[RANGHI[r]];
const pluR = (r) => PLURALE[RANGHI[r]];
// "all'Asso", "alla Donna", "al Re"
function alla(r) {
  const c = RANGHI[r];
  if (c === 'A') return 'all\u2019Asso';
  if (c === '8') return 'all\u2019Otto';
  if (c === 'Q') return 'alla Donna';
  return 'al ' + NOME[c];
}
export const carta = (c) => (c[0] === 'T' ? '10' : c[0]) + SIMBOLO[c[1]];
export const carteTesto = (l) => l.map(carta).join(' ');

export const NOMI_CATEGORIE = ['Carta alta', 'Coppia', 'Doppia coppia', 'Tris', 'Scala', 'Colore', 'Full', 'Poker', 'Scala colore'];
// quante "fette" del valore contano e quante sono la parte principale (il resto sono kicker)
const FETTE = [5, 4, 3, 3, 1, 5, 2, 2, 1];
const PRINCIPALI = [0, 1, 2, 1, 1, 0, 2, 1, 1];

function fette(v) {
  return [(v >> 16) & 15, (v >> 12) & 15, (v >> 8) & 15, (v >> 4) & 15, v & 15];
}

// descrizione di un valore di valuta(): "Coppia di Re", "Scala al Nove", "Full: tris di 7 e coppia di Assi"
export function descriviValore(v) {
  const cat = v >> 20;
  const [a, b] = fette(v);
  switch (cat) {
    case 8: return a === 12 ? 'Scala reale' : 'Scala colore ' + alla(a);
    case 7: return 'Poker di ' + pluR(a);
    case 6: return 'Full: tris di ' + pluR(a) + ' e coppia di ' + pluR(b);
    case 5: return 'Colore ' + alla(a);
    case 4: return 'Scala ' + alla(a);
    case 3: return 'Tris di ' + pluR(a);
    case 2: return 'Doppia coppia, ' + pluR(a) + ' e ' + pluR(b);
    case 1: return 'Coppia di ' + pluR(a);
    default: return 'Carta alta ' + nomeR(a);
  }
}

export function descriviMano(carte) {
  return descriviValore(valuta(carte));
}

// le 5 carte che formano la mano migliore fra 5-7 carte
export function migliori5(carte) {
  if (carte.length <= 5) return carte.slice();
  let best = -1, scelta = null;
  const n = carte.length;
  const prova = (sub) => {
    const v = valuta(sub);
    if (v > best) { best = v; scelta = sub; }
  };
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++)
    for (let d = c + 1; d < n; d++) for (let e = d + 1; e < n; e++) prova([carte[a], carte[b], carte[c], carte[d], carte[e]]);
  return scelta;
}

// Perché v1 batte v2 (stessa categoria): "decide il kicker" o "carta più alta"
function motivoSpareggio(v1, v2) {
  const cat = v1 >> 20;
  if (cat !== (v2 >> 20)) return null;
  const f1 = fette(v1), f2 = fette(v2);
  for (let i = 0; i < FETTE[cat]; i++) {
    if (f1[i] === f2[i]) continue;
    if (i < PRINCIPALI[cat]) return { kicker: false, alta: f1[i], bassa: f2[i] };
    return { kicker: true, alta: f1[i], bassa: f2[i] };
  }
  return null;
}

// --- Vincitore e combinazione ----------------------------------------------------
export const PAREGGIO = 'Pareggio';

// mani: [{ nome, carte }], board: 5 carte → { vincitori, risposta, valori, descrizioni, spiegazione }
export function risolviVincitore(mani, board) {
  const valori = mani.map((m) => valuta([...m.carte, ...board]));
  const max = Math.max(...valori);
  const vincitori = mani.filter((m, i) => valori[i] === max).map((m) => m.nome);
  const descrizioni = valori.map(descriviValore);
  const vBoard = valuta(board);
  const righe = mani.map((m, i) => `${m.nome}: ${descrizioni[i]}`);
  let frase;
  if (vincitori.length > 1) {
    const giocaBoard = max === vBoard;
    frase = giocaBoard
      ? `Le cinque carte migliori sono tutte sul tavolo: si gioca il board e ${vincitori.join(' e ')} dividono il piatto.`
      : `${vincitori.join(' e ')} hanno la stessa mano (${descrizioni[valori.indexOf(max)]}), kicker compresi: dividono il piatto.`;
  } else {
    const iV = valori.indexOf(max);
    const altri = valori.map((v, i) => i).filter((i) => i !== iV).sort((a, b) => valori[b] - valori[a]);
    const iS = altri[0];
    frase = `Vince ${mani[iV].nome} con ${descrizioni[iV].charAt(0).toLowerCase() + descrizioni[iV].slice(1)}.`;
    if (iS !== undefined) {
      const m = motivoSpareggio(valori[iV], valori[iS]);
      if (m && m.kicker) frase += ` A parità di combinazione con ${mani[iS].nome} decide il kicker: ${nomeR(m.alta)} contro ${nomeR(m.bassa)}.`;
      else if (m && (valori[iV] >> 20) === 0) frase += ` Nessuno ha una coppia: conta la carta più alta (${nomeR(m.alta)} contro ${nomeR(m.bassa)}).`;
      else if (m && (valori[iV] >> 20) === 5) frase += ` Tutti e due hanno colore: vince quello con la carta più alta (${nomeR(m.alta)} contro ${nomeR(m.bassa)}).`;
      else if (m) frase += ` Stessa combinazione di ${mani[iS].nome}, ma più alta.`;
    }
  }
  return {
    vincitori,
    risposta: vincitori.length > 1 ? PAREGGIO : vincitori[0],
    valori,
    descrizioni,
    spiegazione: righe.join('. ') + '. ' + frase,
  };
}

// opzioni per "che combinazione hai?": la giusta più tre vicine, in ordine di forza
export function opzioniCombinazione(carte, rng = Math.random) {
  const cat = valuta(carte) >> 20;
  const altre = [];
  for (let d = 1; altre.length < 6 && d < 9; d++) {
    if (cat - d >= 0) altre.push(cat - d);
    if (cat + d <= 8) altre.push(cat + d);
  }
  const scelte = new Set([cat]);
  // due fra le più vicine e una a caso fra le altre
  const vicine = altre.slice(0, 3);
  for (const c of mescolata(vicine, rng)) { if (scelte.size >= 3) break; scelte.add(c); }
  for (const c of mescolata(altre, rng)) { if (scelte.size >= 4) break; scelte.add(c); }
  return [...scelte].sort((a, b) => a - b).map((c) => NOMI_CATEGORIE[c]);
}

// --- Mazzo -----------------------------------------------------------------------------
function mazzoSenza(usate) {
  const s = new Set(usate);
  return nuovoMazzo().filter((c) => !s.has(c));
}
function pescaCarte(rng, n, usate = []) {
  return mescola(mazzoSenza(usate), rng).slice(0, n);
}

const NOMI_GIOCATORI = ['Luca', 'Sara', 'Marco', 'Giulia', 'Paolo', 'Anna', 'Elena', 'Davide', 'Chiara', 'Matteo'];

// --- Generatori: carte e combinazioni ---------------------------------------------------
function genVincitore(rng, par = {}) {
  const giocatori = Math.max(2, Math.min(4, Number(par.giocatori) || (rng() < 0.8 ? 2 : 3)));
  const nomi = ['Tu', ...mescolata(NOMI_GIOCATORI, rng)].slice(0, giocatori);
  let ultimo = null;
  for (let t = 0; t < 60; t++) {
    const mazzo = mescola(nuovoMazzo(), rng);
    const mani = nomi.map((nome, i) => ({ nome, carte: [mazzo[2 * i], mazzo[2 * i + 1]] }));
    const board = mazzo.slice(2 * giocatori, 2 * giocatori + 5);
    const valori = mani.map((m) => valuta([...m.carte, ...board]));
    const cats = valori.map((v) => v >> 20).sort((a, b) => b - a);
    ultimo = { mani, board };
    // mani interessanti: almeno una coppia in giro e le prime due non troppo lontane
    if (cats[0] === 0 && rng() < 0.8) continue;
    if (cats[0] - cats[1] > 2 && rng() < 0.7) continue;
    if (par.pareggio && new Set(valori).size === valori.length && t < 50) continue;
    break;
  }
  return prepara({
    tipo: 'vincitore', concetto: par.concetto || 'vincitore',
    domanda: par.domanda || 'Chi vince la mano?',
    mani: ultimo.mani, board: ultimo.board,
  }, rng);
}

// costruisce 7 carte con la categoria voluta
function setteCarteDi(cat, rng) {
  for (let t = 0; t < 300; t++) {
    const semi = mescolata(SEMI.split(''), rng);
    const r = () => intero(rng, 0, 12);
    let base = [];
    if (cat === 8) {
      const alta = intero(rng, 3, 12);
      for (let k = 0; k < 5; k++) { const rr = alta - k; base.push(RANGHI[rr < 0 ? 12 : rr] + semi[0]); }
    } else if (cat === 7) {
      const x = r(); base = SEMI.split('').map((s) => RANGHI[x] + s);
    } else if (cat === 6) {
      const x = r(); let y = r(); while (y === x) y = r();
      base = [RANGHI[x] + semi[0], RANGHI[x] + semi[1], RANGHI[x] + semi[2], RANGHI[y] + semi[0], RANGHI[y] + semi[3]];
    } else if (cat === 5) {
      const ranghi = mescolata([...Array(13).keys()], rng).slice(0, 5);
      base = ranghi.map((x) => RANGHI[x] + semi[0]);
    } else if (cat === 4) {
      const alta = intero(rng, 3, 12);
      for (let k = 0; k < 5; k++) { const rr = alta - k; base.push(RANGHI[rr < 0 ? 12 : rr] + scegli(rng, SEMI.split(''))); }
    } else if (cat === 3) {
      const x = r(); base = [RANGHI[x] + semi[0], RANGHI[x] + semi[1], RANGHI[x] + semi[2]];
    } else if (cat === 2) {
      const x = r(); let y = r(); while (y === x) y = r();
      base = [RANGHI[x] + semi[0], RANGHI[x] + semi[1], RANGHI[y] + semi[2], RANGHI[y] + semi[3]];
    } else if (cat === 1) {
      const x = r(); base = [RANGHI[x] + semi[0], RANGHI[x] + semi[1]];
    }
    if (new Set(base).size !== base.length) continue;
    const carte = [...base, ...pescaCarte(rng, 7 - base.length, base)];
    if ((valuta(carte) >> 20) !== cat) continue;
    return mescolata(carte, rng);
  }
  // non dovrebbe succedere: sette carte a caso
  return pescaCarte(rng, 7);
}

function genCombinazione(rng, par = {}) {
  let cat;
  if (par.categoria != null) {
    cat = typeof par.categoria === 'number' ? par.categoria : NOMI_CATEGORIE.findIndex((n) => n.toLowerCase() === String(par.categoria).toLowerCase());
  }
  if (!(cat >= 0 && cat <= 8)) {
    const max = par.max != null ? Math.max(0, Math.min(8, Number(par.max))) : 8;
    const pesi = [1, 1.3, 1.3, 1.2, 1.2, 1.2, 1, 0.6, 0.4].slice(0, max + 1);
    cat = pescaPesata([...pesi.keys()], pesi, rng);
  }
  const sette = setteCarteDi(cat, rng);
  return prepara({
    tipo: 'combinazione', concetto: par.concetto || 'combinazioni',
    domanda: par.domanda || 'Che combinazione hai con queste sette carte?',
    carte: sette,
  }, rng);
}

function genKicker(rng, par = {}) {
  for (let t = 0; t < 200; t++) {
    const x = intero(rng, 3, 12); // la coppia in comune
    const semi = mescolata(SEMI.split(''), rng);
    // quattro ranghi diversi per il resto del board, niente scale possibili col board
    const altri = mescolata([...Array(13).keys()].filter((r) => r !== x), rng);
    const boardRanghi = altri.slice(0, 4);
    const liberi = altri.slice(4);
    const k1 = liberi[0], k2 = liberi[1];
    if (k1 === undefined || k2 === undefined) continue;
    const board = [RANGHI[x] + semi[0], ...boardRanghi.map((r, i) => RANGHI[r] + SEMI[(i + 1) % 4])];
    const tu = [RANGHI[x] + semi[1], RANGHI[k1] + scegli(rng, SEMI.split(''))];
    const lui = [RANGHI[x] + semi[2], RANGHI[k2] + scegli(rng, SEMI.split(''))];
    const tutte = [...board, ...tu, ...lui];
    if (new Set(tutte).size !== tutte.length) continue;
    const vT = valuta([...tu, ...board]), vL = valuta([...lui, ...board]);
    if ((vT >> 20) !== 1 || (vL >> 20) !== 1) continue;
    // ogni tanto il pareggio (il kicker non gioca), di solito no
    if (vT === vL && rng() < 0.7) continue;
    const nome = scegli(rng, NOMI_GIOCATORI);
    const b = mescolata(board, rng);
    return prepara({
      tipo: 'vincitore', concetto: par.concetto || 'kicker',
      domanda: par.domanda || `Tu e ${nome} avete la stessa coppia. Chi vince?`,
      mani: [{ nome: 'Tu', carte: tu }, { nome, carte: lui }],
      board: b,
      spiegazione: 'Con la stessa coppia contano le altre tre carte migliori fra le tue e quelle del tavolo: il kicker. Se le carte più alte sono sul tavolo, il kicker non gioca e si divide.',
    }, rng);
  }
  return genVincitore(rng, par);
}

function genOrdinaCombinazioni(rng, par = {}) {
  const n = Math.max(3, Math.min(9, Number(par.quante) || intero(rng, 4, 5)));
  const cats = mescolata([...Array(9).keys()], rng).slice(0, n);
  const giusto = cats.slice().sort((a, b) => b - a).map((c) => NOMI_CATEGORIE[c]);
  let elementi = mescolata(giusto, rng);
  if (elementi.join() === giusto.join()) elementi = elementi.slice().reverse();
  return {
    tipo: 'ordina', concetto: par.concetto || 'combinazioni', pronto: true,
    domanda: par.domanda || 'Metti in ordine queste combinazioni, dalla più forte alla più debole.',
    elementi, giusto,
    spiegazione: 'L\u2019ordine completo, dalla più forte: scala colore, poker, full, colore, scala, tris, doppia coppia, coppia, carta alta.',
  };
}

// --- Outs ------------------------------------------------------------------------------
// Outs = carte non viste che danno almeno una scala o un colore fatti con le tue carte
// (una scala o un colore tutti sul tavolo non contano: li avrebbero tutti).
export function contaOuts(mie, board) {
  const viste = [...mie, ...board];
  const out = { colore: [], scala: [], tutte: [] };
  for (const c of mazzoSenza(viste)) {
    const v = valuta([...mie, ...board, c]);
    const cat = v >> 20;
    if (cat < 4) continue;
    if (v <= valuta([...board, c])) continue;
    out.tutte.push(c);
    if (cat === 4) out.scala.push(c); else out.colore.push(c);
  }
  return out;
}

const DRAW = ['colore', 'bilaterale', 'interna', 'combo'];

function costruisciProgetto(tipo, nBoard, rng) {
  const semi = mescolata(SEMI.split(''), rng);
  const s = semi[0];
  const altriSemi = semi.slice(1);
  if (tipo === 'colore') {
    const ranghi = mescolata([...Array(13).keys()], rng);
    const mie = [RANGHI[ranghi[0]] + s, RANGHI[ranghi[1]] + s];
    const board = [RANGHI[ranghi[2]] + s, RANGHI[ranghi[3]] + s];
    for (let i = 4; board.length < nBoard; i++) board.push(RANGHI[ranghi[i]] + altriSemi[i % 3]);
    return { mie, board };
  }
  // scala: quattro ranghi (bilaterale: consecutivi; interna: con un buco)
  const a = intero(rng, 1, tipo === 'interna' ? 8 : 8);
  const ranghi = tipo === 'interna' ? [a, a + 1, a + 3, a + 4].filter((r) => r <= 12) : [a, a + 1, a + 2, a + 3];
  if (ranghi.length < 4) return null;
  const perMe = mescolata(ranghi, rng);
  const mieR = perMe.slice(0, 2), boardR = perMe.slice(2);
  // le altre carte del board lontane dal progetto (così non lo cambiano)
  const fuori = mescolata([...Array(13).keys()].filter((r) => r < a - 1 || r > a + 5), rng);
  for (let i = 0; boardR.length < nBoard; i++) {
    if (i >= fuori.length) return null;
    boardR.push(fuori[i]);
  }
  let mie, board;
  if (tipo === 'combo') {
    mie = mieR.map((r) => RANGHI[r] + s);
    board = boardR.map((r, i) => RANGHI[r] + (i < 2 ? s : altriSemi[i % 3]));
  } else {
    mie = mieR.map((r, i) => RANGHI[r] + altriSemi[i]);
    board = boardR.map((r, i) => RANGHI[r] + semi[i % 4]);
  }
  return { mie, board };
}

const NOMI_PROGETTO = { colore: 'un progetto di colore', bilaterale: 'un progetto di scala bilaterale', interna: 'un progetto di scala interna (gutshot)', combo: 'un progetto di colore e scala insieme' };

// mano e board con un progetto vero → { mie, board, tipo, outs } o null
function progettoCasuale(rng, strada, tipo) {
  const nBoard = strada === 'turn' ? 4 : 3;
  for (let t = 0; t < 400; t++) {
    const x = costruisciProgetto(tipo, nBoard, rng);
    if (!x) continue;
    const { mie, board } = x;
    if (new Set([...mie, ...board]).size !== mie.length + board.length) continue;
    if ((valuta([...mie, ...board]) >> 20) > 1) continue;
    const p = classificaMano(mie, board).progetti;
    const vuoleColore = tipo === 'colore' || tipo === 'combo';
    if (vuoleColore !== (p.colore === 'diretto')) continue;
    if (tipo === 'bilaterale' && p.scala !== 'bilaterale') continue;
    if (tipo === 'interna' && p.scala !== 'interna') continue;
    if (tipo === 'combo' && !(p.scala === 'bilaterale' || p.scala === 'interna')) continue;
    if (tipo === 'colore' && (p.scala === 'bilaterale' || p.scala === 'interna')) continue;
    const outs = contaOuts(mie, board);
    if (!outs.tutte.length) continue;
    return { mie, board, tipo, outs };
  }
  return null;
}

function articolo(plurale) {
  return /^(Otto|Assi)$/.test(plurale) ? 'gli ' + plurale : 'i ' + plurale;
}

function spiegaOuts(x) {
  const { mie, board, outs: o } = x;
  const parti = [];
  if (o.colore.length) parti.push(`${o.colore.length} ti danno il colore (le carte di ${NOME_SEME[o.colore[0][1]]} rimaste)`);
  if (o.scala.length) {
    const ranghiScala = [...new Set(o.scala.map((c) => c[0]))].map((r) => articolo(PLURALE[r]));
    parti.push(`${o.scala.length} ti danno la scala (${ranghiScala.join(' e ')}${o.colore.length ? ', senza contare quelli già contati per il colore' : ''})`);
  }
  return `Delle ${52 - mie.length - board.length} carte che non vedi, ${parti.join(' e ')}: in tutto ${o.tutte.length} outs.`;
}

function genOuts(rng, par = {}) {
  const strada = par.strada || (rng() < 0.75 ? 'flop' : 'turn');
  const tipo = DRAW.includes(par.progetto) ? par.progetto : scegli(rng, DRAW);
  const x = progettoCasuale(rng, strada, tipo);
  if (!x) {
    // ripiego: il classico progetto di colore
    return {
      tipo: 'numero', concetto: par.concetto || 'outs', pronto: true,
      domanda: 'Hai quattro carte di cuori fra mano e flop. Quante carte di cuori restano nel mazzo?',
      risposta: 9, tolleranza: 0, unita: 'outs',
      spiegazione: 'Le cuori sono 13: ne vedi 4, ne restano 9. Sono i tuoi outs per il colore.',
    };
  }
  return {
    tipo: 'numero', concetto: par.concetto || 'outs', pronto: true,
    domanda: par.domanda || `Al ${strada} hai ${NOMI_PROGETTO[tipo]}. Quante carte ti danno almeno una scala o un colore alla prossima carta?`,
    visuale: { carte: x.mie, board: x.board },
    risposta: x.outs.tutte.length, tolleranza: 0, unita: 'outs',
    spiegazione: spiegaOuts(x),
    dettagli: { outs: x.outs.tutte, colore: x.outs.colore, scala: x.outs.scala },
  };
}

// probabilità esatta di prendere almeno un out (outs su `ignote` carte, `pescate` carte da vedere)
export function probOuts(outs, ignote, pescate) {
  if (pescate === 1) return outs / ignote;
  return 1 - ((ignote - outs) * (ignote - outs - 1)) / (ignote * (ignote - 1));
}

// Regola del 2 e del 4. Metà delle volte con carte vere (gli outs si contano dal progetto),
// metà col numero di outs già dato.
function genRegola24(rng, par = {}) {
  const strada = par.strada || (rng() < 0.6 ? 'flop' : 'turn');
  let outs = Number(par.outs) || 0;
  let x = null;
  if (!outs && (par.carte === true || (par.carte !== false && rng() < 0.5))) x = progettoCasuale(rng, strada, scegli(rng, DRAW));
  if (x) outs = x.outs.tutte.length;
  if (!outs) outs = intero(rng, 2, 15);
  const molt = strada === 'flop' ? 4 : 2;
  const regola = outs * molt;
  const esatta = strada === 'flop' ? probOuts(outs, 47, 2) : probOuts(outs, 46, 1);
  const toll = Math.max(2, Math.ceil(Math.abs(regola - esatta * 100)) + 1);
  const quando = strada === 'flop' ? 'al flop, con turn e river ancora da vedere' : 'al turn, con solo il river da vedere';
  const regolaTesto = `${strada === 'flop' ? 'Con due carte da vedere moltiplichi per 4' : 'Con una carta da vedere moltiplichi per 2'}: ${outs} × ${molt} = ${regola}%. Il conto esatto dà ${pct(esatta, 1)}: la regola è un\u2019ottima stima veloce${outs >= 12 && strada === 'flop' ? ', un po\u2019 ottimista con tanti outs' : ''}.`;
  if (x) {
    return {
      tipo: 'numero', concetto: par.concetto || 'regola-2-4', pronto: true,
      domanda: par.domanda || `Sei all-in ${quando}: hai ${NOMI_PROGETTO[x.tipo]}. Con la regola del 2 e del 4, che probabilità hai di chiuderlo?`,
      visuale: { carte: x.mie, board: x.board },
      risposta: regola, tolleranza: toll, unita: '%',
      spiegazione: spiegaOuts(x) + ' ' + regolaTesto,
    };
  }
  return {
    tipo: 'numero', concetto: par.concetto || 'regola-2-4', pronto: true,
    domanda: par.domanda || `Hai ${outs} outs ${quando}. Con la regola del 2 e del 4, che probabilità hai di chiudere il progetto?`,
    visuale: { numeri: [{ etichetta: 'Outs', valore: String(outs) }, { etichetta: 'Strada', valore: strada === 'flop' ? 'Flop' : 'Turn' }] },
    risposta: regola, tolleranza: toll, unita: '%',
    spiegazione: regolaTesto,
  };
}

// --- Matematica del piatto ---------------------------------------------------------------
const PIATTI = [4, 5, 6, 8, 10, 12, 15, 20, 24, 30, 40];
const FRAZIONI = [0.25, 0.33, 0.5, 0.66, 0.75, 1, 1.5];
function piattoEPuntata(rng, par) {
  const P = Number(par.piatto) || scegli(rng, PIATTI);
  const f = Number(par.frazione) || scegli(rng, FRAZIONI);
  const B = Number(par.puntata) || Math.max(1, Math.round(P * f * 2) / 2);
  return { P, B };
}

function genPotOdds(rng, par = {}) {
  const { P, B } = piattoEPuntata(rng, par);
  const variante = par.variante || (rng() < 0.6 ? 'rapporto' : 'percentuale');
  const tot = P + B;
  const serve = B / (P + 2 * B);
  const visuale = { numeri: [{ etichetta: 'Piatto', valore: bb(P) }, { etichetta: 'Puntata', valore: bb(B) }] };
  const base = `Nel piatto ci sono ${bb(P)} e l\u2019avversario punta ${bb(B)}: in mezzo ci sono ${bb(tot)} e tu devi mettere ${bb(B)}.`;
  if (variante === 'percentuale') {
    return {
      tipo: 'numero', concetto: par.concetto || 'pot-odds', pronto: true,
      domanda: par.domanda || `Piatto ${bb(P)}, l\u2019avversario punta ${bb(B)}. Che equity ti serve per chiamare?`,
      visuale, risposta: Math.round(serve * 1000) / 10, tolleranza: 2, unita: '%',
      spiegazione: `${base} Dopo il call il piatto è ${bb(P + 2 * B)}: ti serve ${fmt(B)} / ${fmt(P + 2 * B)} = ${pct(serve, 1)} di equity.`,
    };
  }
  const r = tot / B;
  const testo = (x) => fmt(x, 1) + ' a 1';
  const candidati = [r, P / B, (P + 2 * B) / B, r + 1, Math.max(1.1, r - 1)];
  const opzioni = [];
  const visti = new Set();
  for (const [i, x] of candidati.entries()) {
    const t = testo(x);
    if (visti.has(t)) continue;
    visti.add(t);
    opzioni.push({ testo: t, giusta: i === 0, perche: i === 1 ? 'Hai dimenticato di contare la puntata dell\u2019avversario nel piatto.' : i === 2 ? 'Hai contato anche il tuo call: il rapporto si fa prima di chiamare.' : undefined });
    if (opzioni.length >= 4) break;
  }
  return {
    tipo: 'scelta', concetto: par.concetto || 'pot-odds', pronto: true,
    domanda: par.domanda || `Piatto ${bb(P)}, l\u2019avversario punta ${bb(B)}. Che quota ti offre il piatto?`,
    visuale, opzioni: mescolata(opzioni, rng),
    spiegazione: `${base} La quota è ${fmt(tot)} a ${fmt(B)}, cioè ${testo(r)}. Vuol dire che ti serve almeno il ${pct(serve, 1)} di equity per chiamare.`,
  };
}

function genEquityNecessaria(rng, par = {}) {
  const variante = par.variante || (rng() < 0.55 ? 'numero' : 'chiami');
  if (variante === 'chiami') {
    for (let t = 0; t < 100; t++) {
      const { P, B } = piattoEPuntata(rng, {});
      const outs = scegli(rng, [4, 6, 8, 9, 12, 15]);
      const eq = outs / 46;
      const serve = B / (P + 2 * B);
      if (Math.abs(eq - serve) < 0.035) continue;
      const chiama = eq > serve;
      return {
        tipo: 'scelta', concetto: par.concetto || 'equity-necessaria', pronto: true,
        domanda: par.domanda || `Al turn hai ${outs} outs e nient\u2019altro. Piatto ${bb(P)}, l\u2019avversario punta ${bb(B)} ed è all-in. Chiami o foldi?`,
        visuale: { numeri: [{ etichetta: 'Piatto', valore: bb(P) }, { etichetta: 'Puntata', valore: bb(B) }, { etichetta: 'Outs', valore: String(outs) }] },
        opzioni: [
          { testo: 'Chiamo', giusta: chiama },
          { testo: 'Foldo', giusta: !chiama },
        ],
        ordineFisso: true,
        spiegazione: `Ti serve ${fmt(B)} / ${fmt(P + 2 * B)} = ${pct(serve, 1)} di equity. Con ${outs} outs e una carta da vedere ne hai circa ${outs} × 2 = ${outs * 2}% (esatto: ${pct(eq, 1)}). ${chiama ? 'Hai più del necessario: il call guadagna.' : 'Non basta: il call perde soldi, meglio foldare.'}`,
      };
    }
  }
  const { P, B } = piattoEPuntata(rng, par);
  const serve = B / (P + 2 * B);
  return {
    tipo: 'numero', concetto: par.concetto || 'equity-necessaria', pronto: true,
    domanda: par.domanda || `Piatto ${bb(P)}, l\u2019avversario punta ${bb(B)}. Quanta equity ti serve, almeno, per chiamare?`,
    visuale: { numeri: [{ etichetta: 'Piatto', valore: bb(P) }, { etichetta: 'Puntata', valore: bb(B) }] },
    risposta: Math.round(serve * 1000) / 10, tolleranza: 2, unita: '%',
    spiegazione: `Paghi ${bb(B)} per vincere un piatto finale di ${bb(P + 2 * B)}: ${fmt(B)} / ${fmt(P + 2 * B)} = ${pct(serve, 1)}. Con più equity di così il call guadagna nel lungo periodo.`,
  };
}

function genFoldEquity(rng, par = {}) {
  const { P, B } = piattoEPuntata(rng, par);
  const serve = B / (P + B);
  const variante = par.variante || (rng() < 0.6 ? 'numero' : 'conviene');
  if (variante === 'conviene') {
    let x;
    for (let t = 0; t < 50; t++) {
      x = intero(rng, 10, 80) / 100;
      if (Math.abs(x - serve) >= 0.08) break;
    }
    const conviene = x > serve;
    const ev = x * P - (1 - x) * B;
    return {
      tipo: 'scelta', concetto: par.concetto || 'fold-equity', pronto: true,
      domanda: par.domanda || `Al river hai mancato tutto. Piatto ${bb(P)}: se punti ${bb(B)}, l\u2019avversario folda il ${pct(x)} delle volte. Il bluff conviene?`,
      visuale: { numeri: [{ etichetta: 'Piatto', valore: bb(P) }, { etichetta: 'Bluff', valore: bb(B) }, { etichetta: 'Fold', valore: pct(x) }] },
      opzioni: [
        { testo: 'Sì, conviene bluffare', giusta: conviene },
        { testo: 'No, meglio il check', giusta: !conviene },
      ],
      ordineFisso: true,
      spiegazione: `Il bluff rischia ${bb(B)} per vincere ${bb(P)}: deve funzionare almeno ${fmt(B)} / ${fmt(P + B)} = ${pct(serve, 1)} delle volte. Con il ${pct(x)} di fold ${conviene ? 'guadagni' : 'perdi'}: in media ${ev >= 0 ? '+' : ''}${bb(ev)} a bluff.`,
    };
  }
  return {
    tipo: 'numero', concetto: par.concetto || 'fold-equity', pronto: true,
    domanda: par.domanda || `Piatto ${bb(P)}. Vuoi bluffare puntando ${bb(B)} con una mano che non vince mai se chiamata. Quante volte deve foldare l\u2019avversario, almeno, perché il bluff vada in pari?`,
    visuale: { numeri: [{ etichetta: 'Piatto', valore: bb(P) }, { etichetta: 'Bluff', valore: bb(B) }] },
    risposta: Math.round(serve * 1000) / 10, tolleranza: 2, unita: '%',
    spiegazione: `Rischi ${bb(B)} per vincere ${bb(P)}: il bluff va in pari se l\u2019avversario folda ${fmt(B)} / (${fmt(P)} + ${fmt(B)}) = ${pct(serve, 1)} delle volte. Più grande la puntata, più fold servono.`,
  };
}

function genMdf(rng, par = {}) {
  const { P, B } = piattoEPuntata(rng, par);
  const mdf = P / (P + B);
  return {
    tipo: 'numero', concetto: par.concetto || 'mdf', pronto: true,
    domanda: par.domanda || `Piatto ${bb(P)}, l\u2019avversario punta ${bb(B)}. Con che parte del tuo range devi continuare, almeno, perché un suo bluff non guadagni a colpo sicuro?`,
    visuale: { numeri: [{ etichetta: 'Piatto', valore: bb(P) }, { etichetta: 'Puntata', valore: bb(B) }] },
    risposta: Math.round(mdf * 1000) / 10, tolleranza: 2, unita: '%',
    spiegazione: `MDF = piatto / (piatto + puntata) = ${fmt(P)} / ${fmt(P + B)} = ${pct(mdf, 1)}. Se foldi più del ${pct(1 - mdf, 1)} delle volte, l\u2019avversario guadagna bluffando con qualsiasi mano.`,
  };
}

function genSpr(rng, par = {}) {
  const P = Number(par.piatto) || intero(rng, 8, 60) / 2;
  const S = Number(par.stack) || intero(rng, 3, 40) * 5;
  const spr = S / P;
  const toll = Math.max(0.3, Math.round(spr * 0.1 * 10) / 10);
  const lettura = spr < 4 ? 'basso: con una top pair buona sei pronto a mettere tutto' : spr <= 10 ? 'medio: con top pair stai attento a gonfiare troppo il piatto' : 'alto: per andare all-in serve una mano molto forte';
  return {
    tipo: 'numero', concetto: par.concetto || 'spr', pronto: true,
    domanda: par.domanda || `Al flop il piatto è ${bb(P)} e lo stack effettivo è ${bb(S)}. Quanto vale lo SPR?`,
    visuale: { numeri: [{ etichetta: 'Piatto', valore: bb(P) }, { etichetta: 'Stack', valore: bb(S) }] },
    risposta: Math.round(spr * 10) / 10, tolleranza: toll, unita: '',
    spiegazione: `SPR = stack / piatto = ${fmt(S)} / ${fmt(P)} ≈ ${fmt(spr)}. È ${lettura}.`,
  };
}

// --- Texture del flop --------------------------------------------------------------------
export function classeFlop(board) {
  const r = board.map((c) => RANGHI.indexOf(c[0]));
  const s = board.map((c) => c[1]);
  if (new Set(s).size === 1) return 'monocolore';
  if (new Set(r).size < 3) return 'accoppiato';
  // valori con l'Asso anche basso
  const v = [...new Set(r.flatMap((x) => (x === 12 ? [12, -1] : [x])))].sort((a, b) => a - b);
  let connesso = false;
  for (let i = 0; i + 2 < v.length; i++) if (v[i + 2] - v[i] <= 4) connesso = true;
  const ordinati = r.slice().sort((a, b) => a - b);
  const distanzaMin = Math.min(ordinati[1] - ordinati[0], ordinati[2] - ordinati[1], r.includes(12) ? Math.min(...r.filter((x) => x !== 12)) + 1 : 99);
  const arcobaleno = new Set(s).size === 3;
  if (connesso) return 'coordinato';
  if (arcobaleno && distanzaMin >= 3) return 'secco';
  return null; // a metà strada: non si usa per l'esercizio
}

const TESTI_FLOP = {
  secco: { testo: 'Secco', perche: 'Semi tutti diversi e carte lontane: pochi progetti possibili.' },
  coordinato: { testo: 'Coordinato (bagnato)', perche: 'Tre carte vicine: tante scale e progetti di scala possibili.' },
  monocolore: { testo: 'Monocolore', perche: 'Tre carte dello stesso seme: chi ha due carte di quel seme ha già colore.' },
  accoppiato: { testo: 'Accoppiato', perche: 'Due carte dello stesso valore sul tavolo.' },
};

function genTexture(rng, par = {}) {
  const voluta = par.classe && TESTI_FLOP[par.classe] ? par.classe : scegli(rng, Object.keys(TESTI_FLOP));
  let board = null;
  for (let t = 0; t < 2000; t++) {
    const b = pescaCarte(rng, 3);
    if (classeFlop(b) === voluta) { board = b; break; }
  }
  if (!board) board = voluta === 'monocolore' ? ['Kh', '8h', '3h'] : voluta === 'accoppiato' ? ['9s', '9d', '4c'] : voluta === 'coordinato' ? ['9h', '8d', '6c'] : ['Ks', '7d', '2c'];
  const opzioni = Object.entries(TESTI_FLOP).map(([k, v]) => ({ testo: v.testo, giusta: k === voluta, perche: v.perche }));
  return {
    tipo: 'scelta', concetto: par.concetto || 'texture-flop', pronto: true, ordineFisso: true,
    domanda: par.domanda || 'Com\u2019è questo flop?',
    visuale: { board },
    opzioni,
    spiegazione: `${carteTesto(board)}: ${TESTI_FLOP[voluta].perche} Su un flop ${voluta === 'secco' ? 'secco chi ha rilanciato preflop può puntare spesso e piccolo' : voluta === 'accoppiato' ? 'accoppiato è difficile che qualcuno abbia il tris: si punta spesso e piccolo' : 'con tanti progetti le mani cambiano valore da una carta all\u2019altra: si punta meno spesso, ma più grande'}.`,
  };
}

// --- Equity mano contro mano --------------------------------------------------------------
export function equityManoVsMano(a, b, board = [], iterazioni = 4000, rng = Math.random) {
  const usate = [...a, ...b, ...board];
  const mazzo = mazzoSenza(usate).map(codice);
  const ca = a.map(codice), cb = b.map(codice), cBoard = board.map(codice);
  const manca = 5 - board.length;
  const A = new Array(7), B = new Array(7);
  A[0] = ca[0]; A[1] = ca[1]; B[0] = cb[0]; B[1] = cb[1];
  for (let i = 0; i < cBoard.length; i++) { A[2 + i] = cBoard[i]; B[2 + i] = cBoard[i]; }
  let punti = 0;
  const m = mazzo.slice();
  for (let it = 0; it < iterazioni; it++) {
    for (let i = 0; i < manca; i++) {
      const j = i + Math.floor(rng() * (m.length - i));
      const t = m[i]; m[i] = m[j]; m[j] = t;
      A[2 + cBoard.length + i] = m[i];
      B[2 + cBoard.length + i] = m[i];
    }
    const va = valutaCodici(A, 7), vb = valutaCodici(B, 7);
    punti += va > vb ? 1 : va === vb ? 0.5 : 0;
  }
  return punti / iterazioni;
}

const SFIDE = [
  { nome: 'coppia contro due carte più alte', mani: [['88', 'pocket'], ['AK', 'alte']] },
  { nome: 'coppia alta contro coppia bassa', mani: [['QQ', 'pocket'], ['66', 'pocket']] },
  { nome: 'mano dominata', mani: [['AK', 'off'], ['AQ', 'off']] },
  { nome: 'coppia contro carte più basse', mani: [['JJ', 'pocket'], ['T9', 'suited']] },
  { nome: 'due carte alte contro due medie', mani: [['AJ', 'off'], ['87', 'suited']] },
  { nome: 'mano dominata', mani: [['KQ', 'off'], ['KJ', 'off']] },
];

function cartePer([ranghi, tipo], rng, usate) {
  for (let t = 0; t < 50; t++) {
    const s1 = scegli(rng, SEMI.split(''));
    let s2 = tipo === 'suited' ? s1 : scegli(rng, SEMI.split(''));
    if ((tipo === 'off' || tipo === 'pocket' || tipo === 'alte') && s2 === s1) continue;
    const c = [ranghi[0] + s1, ranghi[1] + s2];
    if (c[0] === c[1] || c.some((x) => usate.includes(x))) continue;
    return c;
  }
  return null;
}

function genEquityMano(rng, par = {}) {
  for (let t = 0; t < 30; t++) {
    const sfida = scegli(rng, SFIDE);
    const [ma, mb] = rng() < 0.5 ? sfida.mani : sfida.mani.slice().reverse();
    const tu = cartePer(ma, rng, []);
    if (!tu) continue;
    const lui = cartePer(mb, rng, tu);
    if (!lui) continue;
    const eq = equityManoVsMano(tu, lui, [], 5000, rng);
    if (Math.abs(eq - 0.5) < 0.04) continue;
    const variante = par.variante || (rng() < 0.5 ? 'favorito' : 'numero');
    const nome = scegli(rng, NOMI_GIOCATORI);
    const spieg = `Tu ${carteTesto(tu)} contro ${nome} ${carteTesto(lui)}: ${sfida.nome}. Con tutte e cinque le carte da girare vinci circa il ${pct(eq)} delle volte, ${nome} il ${pct(1 - eq)}.`;
    if (variante === 'numero') {
      return {
        tipo: 'numero', concetto: par.concetto || 'equity', pronto: true,
        domanda: par.domanda || `Siete all-in prima del flop. Che equity ha la tua mano, più o meno?`,
        visuale: { mani: [{ nome: 'Tu', carte: tu }, { nome, carte: lui }] },
        risposta: Math.round(eq * 100), tolleranza: 6, unita: '%',
        spiegazione: spieg,
      };
    }
    return {
      tipo: 'scelta', concetto: par.concetto || 'equity', pronto: true, ordineFisso: true,
      domanda: par.domanda || 'Siete all-in prima del flop. Chi è favorito?',
      visuale: { mani: [{ nome: 'Tu', carte: tu }, { nome, carte: lui }] },
      opzioni: [{ testo: 'Tu', giusta: eq > 0.5 }, { testo: nome, giusta: eq < 0.5 }],
      spiegazione: spieg,
    };
  }
  return genPotOdds(rng, {});
}

// --- Decisioni col motore dell'app ---------------------------------------------------------
const TIPI_PREFLOP = ['rfi', 'vsOpen', 'vs3bet', 'vs4bet', 'squeeze', 'vsSqueeze'];

function spotPreflopCompatibili(s) {
  const stack = leggiStack(s.stack) ?? STACK_DEFAULT;
  const tutti = spotDelloStack(stack);
  const tipo = TIPI_PREFLOP.includes(s.tipo) ? s.tipo : 'rfi';
  const filtri = [
    (x) => x.tipo === tipo && (!s.hero || x.hero === s.hero) && (!s.villain || x.villain === s.villain) && (!s.caller || x.caller === s.caller) && (!s.altro || x.altro === s.altro) && (!s.ruolo || x.ruolo === s.ruolo),
    (x) => x.tipo === tipo && (!s.hero || x.hero === s.hero),
    (x) => x.tipo === tipo,
  ];
  for (const f of filtri) {
    const l = tutti.filter(f);
    if (l.length) return l;
  }
  return tutti.filter((x) => x.tipo === 'rfi');
}

// sceglie una mano: facile = azione netta, difficile = al bordo del range o mista
function scegliMano(spot, rng, { difficolta = 'media', azione = null } = {}) {
  const strat = strategiaCache(spot);
  let arrivo = null;
  try { arrivo = rangeDiArrivo(spot); } catch (e) { arrivo = null; }
  const mani = [], pesi = [];
  for (const m of TUTTE_LE_MANI) {
    const pArrivo = arrivo ? arrivo[m] || 0 : 1;
    if (pArrivo <= 0) continue;
    const f = strat.freq[m] || {};
    const fMax = Math.max(...strat.azioni.map((a) => f[a] || 0));
    const b = bordo(strat, m);
    let interesse;
    if (difficolta === 'facile') interesse = fMax >= 0.9 ? 1 : 0.03;
    else if (difficolta === 'difficile') interesse = 0.05 + 1.4 * b + 1.2 * (1 - fMax);
    else interesse = 0.35 + b + (1 - fMax);
    if (azione) interesse *= 0.1 + (f[azione] || 0);
    mani.push(m);
    pesi.push(numeroCombo(m) * pArrivo * interesse);
  }
  return mani.length ? pescaPesata(mani, pesi, rng) : 'AA';
}

function testoFreq(azioni, freq) {
  return azioni.filter((a) => (freq[a.id] || 0) >= 0.005).sort((a, b) => freq[b.id] - freq[a.id])
    .map((a) => `${a.etichetta} ${pct(freq[a.id])}`).join(', ');
}

function decisionePreflop(es, rng) {
  const s = es.spot || {};
  const lista = spotPreflopCompatibili(s);
  const base = scegli(rng, lista);
  const spot = { ...base };
  const stack = leggiStack(s.stack) ?? STACK_DEFAULT;
  if (stack !== STACK_DEFAULT) spot.stack = stack;
  let mano = s.mano;
  if (Array.isArray(s.mani) && s.mani.length) mano = scegli(rng, s.mani);
  if (!mano || !TUTTE_LE_MANI.includes(mano)) mano = scegliMano(spot, rng, { difficolta: s.difficolta, azione: s.azione });
  let carte = Array.isArray(s.carte) && s.carte.length === 2 ? s.carte : comboACaso(mano, [], rng);
  const c = creaSpot(spot, mano, carte);
  const { posti, pot } = postiPreflop(c.spot);
  return {
    ...es,
    tipo: 'decisione', pronto: true, modo: 'preflop',
    concetto: es.concetto || 'preflop',
    situazione: c.descrizione,
    domanda: es.domanda || `${c.descrizione}. Hai ${mano}: cosa fai?`,
    visuale: { ...(es.visuale || {}), carte: c.carte, tavolo: { heroPos: c.spot.hero, pot, posti } },
    azioni: c.azioni,
    freq: c.freq,
    mano,
    spotMotore: c.spot,
    categoria: c.categoria,
    spiegazioneMotore: c.spiegazione,
    spiegazione: [es.spiegazione, c.spiegazione, 'Strategia GTO: ' + testoFreq(c.azioni, c.freq) + '.'].filter(Boolean).join(' '),
  };
}

function stradaDaBoard(board) {
  return board?.length === 5 ? 'river' : board?.length === 4 ? 'turn' : 'flop';
}

// modo 'multiway': piatto a tre (generaSpotMultiway + strategiaMultiway), stesso formato
function decisionePostflop(es, rng) {
  const s = es.spot || {};
  const multi = s.modo === 'multiway';
  const filtro = { ...(s.filtro || {}) };
  const carteDate = Array.isArray(s.carte) && s.carte.length === 2 ? s.carte : null;
  const boardDato = Array.isArray(s.board) && s.board.length >= 3 && s.board.length <= 5 ? s.board : null;
  if (boardDato) filtro.strada = stradaDaBoard(boardDato);
  const vuolePuntata = typeof filtro.puntata === 'boolean' ? filtro.puntata : typeof s.puntata === 'boolean' ? s.puntata : null;
  delete filtro.puntata;
  let g = null;
  for (let t = 0; t < 25; t++) {
    g = null;
    if (multi) { try { g = generaSpotMultiway(rng, filtro); } catch (e) { g = null; } }
    if (!g) g = generaSpotPostflop(rng, { ...filtro, heroPos: undefined });
    if (vuolePuntata === null || (g.sit.daPagare > 0) === vuolePuntata) break;
  }
  let sit = g.sit;
  let situazione = g.descrizione;
  if (carteDate || boardDato) {
    const mie = carteDate || sit.mie;
    let board = boardDato || sit.board;
    if (new Set([...mie, ...board]).size === mie.length + board.length) {
      sit = { ...sit, mie, board };
      const pos = `${g.heroPos} contro ${g.villainPos}`;
      situazione = `${pos}, ${sit.strada} ${carteTesto(board)}. Piatto ${bb(sit.pot)}${sit.daPagare > 0 ? `, l\u2019avversario punta ${bb(sit.daPagare)}` : ''}.`;
    }
  }
  const mw = (g.numeroGiocatori || 2) > 2;
  const strat = mw ? strategiaMultiway(sit, { veloce: false, rng }) : strategiaPostflop(sit, { veloce: false, rng });
  const inGioco = g.posizioniInGioco || [g.heroPos, g.villainPos];
  const posti = POSIZIONI.map((pos) => ({
    pos,
    stato: pos === g.heroPos ? 'hero' : inGioco.includes(pos) ? 'attivo' : 'fold',
    puntata: mw ? (sit.avversari?.find((a) => a.pos === pos)?.puntata || 0) : pos === g.villainPos ? sit.daPagare || 0 : 0,
  }));
  const numeri = [{ etichetta: 'Piatto', valore: bb(sit.pot) }, { etichetta: 'Stack', valore: bb(sit.stack) }];
  if (sit.daPagare > 0) numeri.push({ etichetta: 'Da pagare', valore: bb(sit.daPagare) });
  return {
    ...es,
    tipo: 'decisione', pronto: true, modo: mw ? 'multiway' : 'postflop', numeroGiocatori: g.numeroGiocatori || 2,
    concetto: es.concetto || 'postflop',
    situazione,
    domanda: es.domanda || `${situazione} Cosa fai?`,
    visuale: { ...(es.visuale || {}), carte: sit.mie, board: sit.board, tavolo: { heroPos: g.heroPos, pot: sit.pot, posti }, numeri },
    azioni: strat.azioni.map((a) => ({ id: a.id, etichetta: a.etichetta })),
    freq: strat.freq,
    strada: sit.strada,
    categoria: `post:${sit.strada}:${sit.ruolo}:${sit.inPosizione ? 'ip' : 'oop'}${mw ? ':mw' : ''}`,
    storia: g.storia,
    spiegazioneMotore: strat.spiegazione,
    spiegazione: [es.spiegazione, strat.spiegazione, 'Strategia GTO: ' + testoFreq(strat.azioni, strat.freq) + '.'].filter(Boolean).join(' '),
  };
}

export function preparaDecisione(es, rng = Math.random) {
  const modo = es.spot?.modo;
  return modo === 'postflop' || modo === 'multiway' ? decisionePostflop(es, rng) : decisionePreflop(es, rng);
}

const APERTURE = ['UTG', 'HJ', 'CO', 'BTN', 'SB'];

function genPreflopApertura(rng, par = {}) {
  const hero = APERTURE.includes(par.hero) ? par.hero : scegli(rng, APERTURE);
  return preparaDecisione({
    tipo: 'decisione', concetto: par.concetto || 'apertura',
    domanda: par.domanda,
    spot: { modo: 'preflop', tipo: 'rfi', hero, mano: par.mano, stack: par.stack, difficolta: par.difficolta },
  }, rng);
}

// --- Posti e aperture ------------------------------------------------------------------------
const POSTI_APERTURA = ['UTG', 'HJ', 'CO', 'BTN'];
const ORDINE_POSTFLOP = ['SB', 'BB', 'UTG', 'HJ', 'CO', 'BTN'];
const SEGNO = { s: '♠', h: '♥', d: '♦', c: '♣' };
const manoScritta = (mano, rng) => comboACaso(mano, [], rng).map((c) => c[0] + SEGNO[c[1]]).join(' ') + ` (${mano})`;
const alzaDa = (pos, mano) => strategiaCache({ tipo: 'rfi', hero: pos }).freq[mano].raise;

// primo posto da cui una mano si apre ('UTG'…'BTN'), 'mai', o null se da qualche parte è mista
export function primoPostoDiApertura(mano) {
  const f = POSTI_APERTURA.map((p) => alzaDa(p, mano));
  if (f.some((x) => x > 0.02 && x < 0.98)) return null;
  const i = f.findIndex((x) => x >= 0.98);
  if (i < 0) return 'mai';
  return f.slice(i).every((x) => x >= 0.98) ? POSTI_APERTURA[i] : null;
}

const PERCHE_POSTO = {
  UTG: 'È abbastanza solida anche con cinque avversari dietro.',
  HJ: 'Da UTG è appena fuori: serve almeno un avversario in meno.',
  CO: 'Prima ci sono troppi avversari dietro; al CO ne restano tre e solo il BTN parla dopo di te.',
  BTN: 'Ha bisogno di tutti e due i vantaggi del bottone: due soli avversari e la posizione garantita.',
  mai: 'Nemmeno il bottone basta: è troppo debole per aprire.',
};
const DA_DOVE = { UTG: 'Già da UTG', HJ: 'Da HJ in poi', CO: 'Dal CO in poi', BTN: 'Solo dal BTN', mai: 'Da nessuno di questi' };

// "Da quale posto in poi si apre questa mano?"
function genDaDoveSiApre(rng, par = {}) {
  const posti = Array.isArray(par.posti) && par.posti.length ? par.posti : [...POSTI_APERTURA, 'mai'];
  const primo = scegli(rng, posti);
  const mani = TUTTE_LE_MANI.filter((m) => primoPostoDiApertura(m) === primo);
  // le mani scontate (AA da UTG, 72o mai) insegnano poco: si scelgono quelle vicine al confine
  const spot = { tipo: 'rfi', hero: primo === 'mai' ? 'BTN' : primo };
  const vicine = mani.filter((m) => bordo(strategiaCache(spot), m) > 0);
  const mano = scegli(rng, vicine.length ? vicine : mani);
  return {
    tipo: 'scelta', concetto: par.concetto || 'range-posizione', pronto: true, ordineFisso: true,
    domanda: par.domanda || `Tutti foldano fino a te. Da quale posto si comincia ad aprire ${mano}?`,
    visuale: { carte: comboACaso(mano, [], rng) },
    opzioni: Object.entries(DA_DOVE).map(([k, testo]) => ({ testo, giusta: k === primo })),
    spiegazione: `${mano}: ${DA_DOVE[primo].charAt(0).toLowerCase() + DA_DOVE[primo].slice(1)}. ${PERCHE_POSTO[primo]}`,
    chiavi: ['mano:' + mano, 'da-dove:' + primo],
  };
}

// "Sei in UTG: quale di queste mani si apre?" Una sola si apre, le altre sono appena fuori
function genQualeManoApri(rng, par = {}) {
  const hero = APERTURE.includes(par.hero) ? par.hero : scegli(rng, APERTURE);
  const strat = strategiaCache({ tipo: 'rfi', hero });
  const f = (m) => strat.freq[m].raise;
  const alBordo = (si) => {
    const tutte = TUTTE_LE_MANI.filter((m) => (si ? f(m) >= 0.98 : f(m) <= 0.02));
    const v = tutte.filter((m) => bordo(strat, m) > 0);
    return v.length >= 4 ? v : tutte;
  };
  const buona = scegli(rng, alBordo(true));
  const fuori = mescolata(alBordo(false), rng).slice(0, 3);
  const dove = (m) => {
    const p = primoPostoDiApertura(m);
    return p === 'mai' ? `${m} non si apre nemmeno dal BTN` : p && POSTI_APERTURA.indexOf(p) > POSTI_APERTURA.indexOf(hero) && hero !== 'SB' ? `${m} si apre ${p === 'BTN' ? 'solo dal BTN' : p === 'CO' ? 'dal CO in poi' : 'da HJ in poi'}` : null;
  };
  const note = fuori.map(dove).filter(Boolean);
  return {
    tipo: 'scelta', concetto: par.concetto || 'apertura', pronto: true,
    domanda: par.domanda || `Sei ${hero === 'BTN' || hero === 'CO' ? 'al' : 'in'} ${hero} e tutti hanno foldato. Quale di queste mani si apre?`,
    opzioni: mescolata([{ testo: manoScritta(buona, rng), giusta: true }, ...fuori.map((m) => ({ testo: manoScritta(m, rng), giusta: false }))], rng),
    spiegazione: `Da ${hero} si apre ${buona}.${note.length ? ' ' + note.join('; ') + '.' : ' Le altre da qui si buttano.'}`,
    chiavi: ['mano:' + buona, `quale:${hero}:${buona}`],
  };
}

// Chi è in posizione dopo il flop: due o tre giocatori rimasti
function genInPosizione(rng, par = {}) {
  const nG = Number(par.giocatori) || 2;
  const dentro = mescolata(ORDINE_POSTFLOP, rng).slice(0, nG);
  const ordine = ORDINE_POSTFLOP.filter((p) => dentro.includes(p));
  const hero = scegli(rng, dentro);
  const ultimo = ordine[ordine.length - 1];
  const pot = 2.5 * nG + (dentro.includes('SB') ? 0 : 0.5) + (dentro.includes('BB') ? 0 : 1);
  const tavolo = { heroPos: hero, pot, posti: POSIZIONI.map((pos) => ({ pos, stato: pos === hero ? 'hero' : dentro.includes(pos) ? 'attivo' : 'fold' })) };
  const fila = `Dal flop in poi l\u2019ordine è ${ordine.join(', ')}`;
  const chiavi = ['posti:' + ordine.join('-')];
  if (nG > 2) {
    return {
      tipo: 'scelta', concetto: par.concetto || 'in-posizione', pronto: true, ordineFisso: true,
      domanda: par.domanda || `Al flop restano ${POSIZIONI.filter((p) => dentro.includes(p)).join(', ')}. Chi ha la posizione su tutti gli altri?`,
      visuale: { tavolo },
      opzioni: POSIZIONI.filter((p) => dentro.includes(p)).map((p) => ({ testo: p, giusta: p === ultimo })),
      spiegazione: `${fila}: ${ultimo} parla per ultimo e vede cosa fanno tutti gli altri.`,
      chiavi,
    };
  }
  const altro = dentro.find((p) => p !== hero);
  const ip = hero === ultimo;
  return {
    tipo: 'scelta', concetto: par.concetto || 'in-posizione', pronto: true, ordineFisso: true,
    domanda: par.domanda || `Tu sei ${hero}, l\u2019avversario è ${altro}. Dopo il flop come stai?`,
    visuale: { tavolo },
    opzioni: [{ testo: 'In posizione', giusta: ip }, { testo: 'Fuori posizione', giusta: !ip }],
    spiegazione: `${fila}: ${ip ? 'parli tu per ultimo, sei in posizione' : 'parli prima tu, sei fuori posizione'}.`,
    chiavi,
  };
}

function genPreflopDifesaBB(rng, par = {}) {
  const villain = APERTURE.includes(par.villain) ? par.villain : scegli(rng, APERTURE);
  return preparaDecisione({
    tipo: 'decisione', concetto: par.concetto || 'difesa-bb',
    domanda: par.domanda,
    spot: { modo: 'preflop', tipo: 'vsOpen', hero: 'BB', villain, mano: par.mano, stack: par.stack, difficolta: par.difficolta },
  }, rng);
}

function genPreflop3bet(rng, par = {}) {
  const variante = par.variante || (rng() < 0.65 ? 'fare' : 'contro');
  if (variante === 'contro') {
    return preparaDecisione({
      tipo: 'decisione', concetto: par.concetto || '3bet',
      domanda: par.domanda,
      spot: { modo: 'preflop', tipo: 'vs3bet', hero: par.hero, villain: par.villain, mano: par.mano, stack: par.stack, difficolta: par.difficolta },
    }, rng);
  }
  return preparaDecisione({
    tipo: 'decisione', concetto: par.concetto || '3bet',
    domanda: par.domanda,
    spot: { modo: 'preflop', tipo: 'vsOpen', hero: par.hero, villain: par.villain, mano: par.mano, stack: par.stack, azione: par.mano ? null : 'raise', difficolta: par.difficolta },
  }, rng);
}

function genPreflop(rng, par = {}) {
  return preparaDecisione({
    tipo: 'decisione', concetto: par.concetto || 'preflop', domanda: par.domanda,
    spot: { modo: 'preflop', tipo: par.tipo || scegli(rng, ['rfi', 'vsOpen', 'vs3bet']), hero: par.hero, villain: par.villain, mano: par.mano, stack: par.stack, difficolta: par.difficolta },
  }, rng);
}

function genCbet(rng, par = {}) {
  return preparaDecisione({
    tipo: 'decisione', concetto: par.concetto || 'cbet', domanda: par.domanda,
    spot: { modo: 'postflop', filtro: { strada: 'flop', ruolo: 'aggressore', stack: par.stack, inPosizione: par.inPosizione, tipoPiatto: par.tipoPiatto }, puntata: false },
  }, rng);
}

function genDifesaCbet(rng, par = {}) {
  return preparaDecisione({
    tipo: 'decisione', concetto: par.concetto || 'difesa-cbet', domanda: par.domanda,
    spot: { modo: 'postflop', filtro: { strada: 'flop', ruolo: 'difensore', stack: par.stack, inPosizione: par.inPosizione }, puntata: true },
  }, rng);
}

function genPostflop(rng, par = {}) {
  const filtro = { ...(par.filtro || {}) };
  for (const k of ['strada', 'ruolo', 'stack', 'rilancio', 'inPosizione', 'tipoPiatto']) if (par[k] !== undefined && filtro[k] === undefined) filtro[k] = par[k];
  return preparaDecisione({
    tipo: 'decisione', concetto: par.concetto || 'postflop', domanda: par.domanda,
    spot: { modo: 'postflop', filtro, puntata: typeof par.puntata === 'boolean' ? par.puntata : undefined },
  }, rng);
}

function genMultiway(rng, par = {}) {
  const filtro = { ...(par.filtro || {}) };
  for (const k of ['strada', 'ruolo', 'stack', 'heroPos', 'tipoPiatto']) if (par[k] !== undefined && filtro[k] === undefined) filtro[k] = par[k];
  return preparaDecisione({
    tipo: 'decisione', concetto: par.concetto || 'multiway', domanda: par.domanda,
    spot: { modo: 'multiway', filtro, puntata: typeof par.puntata === 'boolean' ? par.puntata : undefined },
  }, rng);
}

// --- Elenco -------------------------------------------------------------------------------
export const GENERATORI = {
  'vincitore-casuale': genVincitore,
  'combinazione-casuale': genCombinazione,
  kicker: genKicker,
  'ordina-combinazioni': genOrdinaCombinazioni,
  outs: genOuts,
  'regola-2-4': genRegola24,
  'pot-odds': genPotOdds,
  'equity-necessaria': genEquityNecessaria,
  'equity-mano': genEquityMano,
  'preflop-apertura': genPreflopApertura,
  'da-dove-si-apre': genDaDoveSiApre,
  'quale-mano-apri': genQualeManoApri,
  'in-posizione': genInPosizione,
  'preflop-difesa-bb': genPreflopDifesaBB,
  'preflop-3bet': genPreflop3bet,
  preflop: genPreflop,
  'texture-flop': genTexture,
  cbet: genCbet,
  'difesa-cbet': genDifesaCbet,
  postflop: genPostflop,
  multiway: genMultiway,
  'fold-equity': genFoldEquity,
  mdf: genMdf,
  spr: genSpr,
};

// --- Preparazione di un esercizio qualsiasi --------------------------------------------------
// Restituisce sempre un esercizio nuovo (l'originale dei contenuti non si tocca).
// Se un generatore non esiste: si usa es.ripiego (un esercizio fisso) se c'è, altrimenti
// 'vincitore-casuale', e l'esercizio porta `avviso` col nome mancante.
export function prepara(es, rng = Math.random) {
  if (!es || typeof es !== 'object') throw new Error('Esercizio non valido');
  if (es.pronto) return es;
  if (es.tipo === 'generato') {
    const g = GENERATORI[es.generatore];
    let out;
    if (g) out = g(rng, es.parametri || {});
    else if (es.ripiego) out = { ...prepara(es.ripiego, rng), avviso: `Generatore mancante: ${es.generatore}` };
    else out = { ...GENERATORI['vincitore-casuale'](rng, {}), avviso: `Generatore mancante: ${es.generatore}` };
    // i campi scritti nei contenuti (concetto, spiegazione in più, domanda) vincono sui default
    if (es.concetto) out.concetto = es.concetto;
    if (es.domanda && !out.avviso) out.domanda = es.domanda;
    if (es.spiegazione) out.spiegazione = [es.spiegazione, out.spiegazione].filter(Boolean).join(' ');
    if (es.personaggio) out.personaggio = es.personaggio;
    out.generatore = es.generatore;
    return { ...out, pronto: true };
  }
  if (es.tipo === 'vincitore') {
    const r = risolviVincitore(es.mani, es.board);
    const opzioni = [...es.mani.map((m) => m.nome), PAREGGIO];
    return {
      ...es, pronto: true,
      domanda: es.domanda || 'Chi vince la mano?',
      opzioni,
      risposta: r.risposta,
      vincitori: r.vincitori,
      descrizioni: r.descrizioni,
      spiegazioneMotore: r.spiegazione,
      spiegazione: [r.spiegazione, es.spiegazione].filter(Boolean).join(' '),
      visuale: { ...(es.visuale || {}), mani: es.mani, board: es.board },
    };
  }
  if (es.tipo === 'combinazione') {
    const carte = es.carte;
    const v = valuta(carte);
    const nome = NOMI_CATEGORIE[v >> 20];
    const cinque = migliori5(carte);
    return {
      ...es, pronto: true,
      domanda: es.domanda || 'Che combinazione hai?',
      opzioni: es.opzioni || opzioniCombinazione(carte, rng),
      risposta: nome,
      cinque,
      descrizione: descriviValore(v),
      spiegazioneMotore: `Le cinque carte migliori: ${carteTesto(cinque)}. È ${descriviValore(v).charAt(0).toLowerCase() + descriviValore(v).slice(1)}.`,
      spiegazione: [`Le cinque carte migliori: ${carteTesto(cinque)}. È ${descriviValore(v).charAt(0).toLowerCase() + descriviValore(v).slice(1)}.`, es.spiegazione].filter(Boolean).join(' '),
      visuale: { ...(es.visuale || {}), carte: carte.slice(0, 2), board: carte.slice(2) },
    };
  }
  if (es.tipo === 'decisione') return preparaDecisione(es, rng);
  if (es.tipo === 'scelta' && !es.ordineFisso) {
    // le opzioni si mescolano, tranne quelle che parlano delle altre ("tutte le precedenti")
    const fisse = es.opzioni?.some((o) => /precedent|nessuna delle|tutte le|entramb/i.test(o.testo || ''));
    return { ...es, pronto: true, opzioni: fisse ? es.opzioni : mescolata(es.opzioni || [], rng) };
  }
  return { ...es, pronto: true };
}
