// Valutatore di mani (5, 6 o 7 carte), equity Monte Carlo e classificazione
// della mano sul board. Internamente una carta è un intero 0..51 = rango*4 + seme
// (rango 0 = '2' ... 12 = 'A').
//
// Il valore restituito da valuta() è un intero: categoria << 20 più i ranghi
// che contano, a gruppi di 4 bit dal più importante. Più alto = mano migliore.

import { RANGHI, SEMI, comboDi } from './carte.js';

// ---------------------------------------------------------------------------
// Tabelle precalcolate sulle maschere di 13 bit dei ranghi.

const CONTA_BIT = new Uint8Array(8192);
const SCALA_ALTA = new Int8Array(8192); // rango della carta alta della scala, o -1
for (let m = 0; m < 8192; m++) {
  let c = 0;
  for (let b = 0; b < 13; b++) if (m & (1 << b)) c++;
  CONTA_BIT[m] = c;
  // bit 0 = Asso basso, bit 1..13 = ranghi 2..A
  const e = (m << 1) | ((m >> 12) & 1);
  const s = e & (e >> 1) & (e >> 2) & (e >> 3) & (e >> 4);
  SCALA_ALTA[m] = s ? 31 - Math.clz32(s) + 3 : -1;
}

const CODICE = {};
for (let r = 0; r < 13; r++) {
  for (let s = 0; s < 4; s++) CODICE[RANGHI[r] + SEMI[s]] = r * 4 + s;
}

export function codice(carta) {
  const c = CODICE[carta];
  if (c === undefined) throw new Error('Carta non valida: ' + carta);
  return c;
}

export function cartaDaCodice(c) {
  return RANGHI[c >> 2] + SEMI[c & 3];
}

// I k ranghi più alti della maschera, impacchettati a 4 bit (il primo è il più alto).
function alti(maschera, k) {
  let v = 0, n = 0;
  for (let r = 12; r >= 0 && n < k; r--) {
    if (maschera & (1 << r)) { v = (v << 4) | r; n++; }
  }
  return v << (4 * (k - n));
}

const CONTEGGI = new Uint8Array(13);

// Valuta n carte già convertite in codici (array o typed array).
export function valutaCodici(cod, n = cod.length) {
  let tutti = 0, s0 = 0, s1 = 0, s2 = 0, s3 = 0;
  CONTEGGI.fill(0);
  for (let i = 0; i < n; i++) {
    const c = cod[i];
    const r = c >> 2;
    const b = 1 << r;
    CONTEGGI[r]++;
    tutti |= b;
    switch (c & 3) {
      case 0: s0 |= b; break;
      case 1: s1 |= b; break;
      case 2: s2 |= b; break;
      default: s3 |= b;
    }
  }

  let colore = 0;
  if (CONTA_BIT[s0] >= 5) colore = s0;
  else if (CONTA_BIT[s1] >= 5) colore = s1;
  else if (CONTA_BIT[s2] >= 5) colore = s2;
  else if (CONTA_BIT[s3] >= 5) colore = s3;
  if (colore) {
    const sc = SCALA_ALTA[colore];
    if (sc >= 0) return (8 << 20) | (sc << 16);
  }

  let q = -1, t1 = -1, t2 = -1, p1 = -1, p2 = -1;
  for (let r = 12; r >= 0; r--) {
    const k = CONTEGGI[r];
    if (k < 2) continue;
    if (k === 4) q = r;
    else if (k === 3) { if (t1 < 0) t1 = r; else if (t2 < 0) t2 = r; }
    else { if (p1 < 0) p1 = r; else if (p2 < 0) p2 = r; }
  }

  if (q >= 0) return (7 << 20) | (q << 16) | (alti(tutti & ~(1 << q), 1) << 12);
  if (t1 >= 0 && (t2 >= 0 || p1 >= 0)) {
    const coppia = t2 > p1 ? t2 : p1;
    return (6 << 20) | (t1 << 16) | (coppia << 12);
  }
  if (colore) return (5 << 20) | alti(colore, 5);
  const sc = SCALA_ALTA[tutti];
  if (sc >= 0) return (4 << 20) | (sc << 16);
  if (t1 >= 0) return (3 << 20) | (t1 << 16) | (alti(tutti & ~(1 << t1), 2) << 8);
  if (p2 >= 0) {
    return (2 << 20) | (p1 << 16) | (p2 << 12) |
      (alti(tutti & ~(1 << p1) & ~(1 << p2), 1) << 8);
  }
  if (p1 >= 0) return (1 << 20) | (p1 << 16) | (alti(tutti & ~(1 << p1), 3) << 4);
  return alti(tutti, 5);
}

export function valuta(carte) {
  const cod = new Array(carte.length);
  for (let i = 0; i < carte.length; i++) cod[i] = codice(carte[i]);
  return valutaCodici(cod, cod.length);
}

const NOMI_CATEGORIE = [
  'Carta alta', 'Coppia', 'Doppia coppia', 'Tris', 'Scala',
  'Colore', 'Full', 'Poker', 'Scala colore',
];

export function categoria(carte) {
  const n = valuta(carte) >> 20;
  return { n, nome: NOMI_CATEGORIE[n] };
}

// ---------------------------------------------------------------------------
// Equity Monte Carlo

// Combo in codici di ogni mano a 169, calcolate una volta sola.
const CACHE_COMBO = new Map();
function comboCodici(mano) {
  let v = CACHE_COMBO.get(mano);
  if (!v) {
    v = comboDi(mano).map(([a, b]) => [codice(a), codice(b)]);
    CACHE_COMBO.set(mano, v);
  }
  return v;
}

// Lista pesata delle combo di un range, escluse le carte morte.
function comboPesate(range, morte) {
  const combo = [];
  const cumulata = [];
  let totale = 0;
  for (const mano in range) {
    const p = range[mano];
    if (!(p > 0)) continue;
    for (const [a, b] of comboCodici(mano)) {
      if (morte[a] || morte[b]) continue;
      combo.push(a, b);
      totale += p;
      cumulata.push(totale);
    }
  }
  return { combo, cumulata, totale };
}

function pescaIndice(cumulata, x) {
  let lo = 0, hi = cumulata.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cumulata[mid] > x) hi = mid; else lo = mid + 1;
  }
  return lo;
}

export function equity(mie, rangeAvversario, board = [], iterazioni = 1500, rng = Math.random) {
  const morte = new Uint8Array(52);
  const h0 = codice(mie[0]), h1 = codice(mie[1]);
  morte[h0] = 1; morte[h1] = 1;
  const b = board.map(codice);
  for (const c of b) morte[c] = 1;

  const { combo, cumulata, totale } = comboPesate(rangeAvversario, morte);
  if (!cumulata.length) return 0.5;

  const mazzo = [];
  for (let c = 0; c < 52; c++) if (!morte[c]) mazzo.push(c);
  const nm = mazzo.length;
  const manca = 5 - b.length;

  const io = new Uint8Array(7), lui = new Uint8Array(7);
  io[0] = h0; io[1] = h1;
  for (let i = 0; i < b.length; i++) { io[2 + i] = b[i]; lui[2 + i] = b[i]; }
  const segno = new Uint32Array(52);
  let timbro = 0, punti = 0;

  for (let it = 0; it < iterazioni; it++) {
    const k = pescaIndice(cumulata, rng() * totale);
    const v1 = combo[2 * k], v2 = combo[2 * k + 1];
    timbro++;
    segno[v1] = timbro; segno[v2] = timbro;
    lui[0] = v1; lui[1] = v2;
    for (let i = 0; i < manca; i++) {
      let c;
      do { c = mazzo[(rng() * nm) | 0]; } while (segno[c] === timbro);
      segno[c] = timbro;
      io[2 + b.length + i] = c;
      lui[2 + b.length + i] = c;
    }
    const a = valutaCodici(io, 7), w = valutaCodici(lui, 7);
    punti += a > w ? 1 : a === w ? 0.5 : 0;
  }
  return punti / iterazioni;
}

export function equityRangeVsRange(rangeA, rangeB, board = [], iterazioni = 800, rng = Math.random) {
  const morte = new Uint8Array(52);
  const b = board.map(codice);
  for (const c of b) morte[c] = 1;
  const A = comboPesate(rangeA, morte);
  const B = comboPesate(rangeB, morte);
  if (!A.cumulata.length || !B.cumulata.length) return 0.5;

  const mazzo = [];
  for (let c = 0; c < 52; c++) if (!morte[c]) mazzo.push(c);
  const nm = mazzo.length;
  const manca = 5 - b.length;
  const ma = new Uint8Array(7), mb = new Uint8Array(7);
  for (let i = 0; i < b.length; i++) { ma[2 + i] = b[i]; mb[2 + i] = b[i]; }
  const segno = new Uint32Array(52);
  let timbro = 0, punti = 0, contate = 0;

  for (let it = 0; it < iterazioni; it++) {
    const ka = pescaIndice(A.cumulata, rng() * A.totale);
    const a1 = A.combo[2 * ka], a2 = A.combo[2 * ka + 1];
    let b1 = -1, b2 = -1;
    for (let t = 0; t < 30; t++) {
      const kb = pescaIndice(B.cumulata, rng() * B.totale);
      const x = B.combo[2 * kb], y = B.combo[2 * kb + 1];
      if (x !== a1 && x !== a2 && y !== a1 && y !== a2) { b1 = x; b2 = y; break; }
    }
    if (b1 < 0) continue;
    timbro++;
    segno[a1] = segno[a2] = segno[b1] = segno[b2] = timbro;
    ma[0] = a1; ma[1] = a2; mb[0] = b1; mb[1] = b2;
    for (let i = 0; i < manca; i++) {
      let c;
      do { c = mazzo[(rng() * nm) | 0]; } while (segno[c] === timbro);
      segno[c] = timbro;
      ma[2 + b.length + i] = c;
      mb[2 + b.length + i] = c;
    }
    const va = valutaCodici(ma, 7), vb = valutaCodici(mb, 7);
    punti += va > vb ? 1 : va === vb ? 0.5 : 0;
    contate++;
  }
  return contate ? punti / contate : 0.5;
}

// ---------------------------------------------------------------------------
// Classificazione della mano sul board (flop, turn, river)

// Quanti bit "principali" contano per dire se la mano privata migliora il board
// a parità di categoria (i kicker non contano).
const SPOSTA_PRINCIPALE = [0, 16, 12, 16, 16, 0, 12, 16, 16];

const FORZA = {
  scala_colore: 1, poker: 0.98, full: 0.95, colore: 0.88, scala: 0.84,
  doppia: 0.7, overpair: 0.62, seconda_coppia: 0.38,
  coppia_bassa: 0.3, sottocoppia: 0.26, coppia_del_board: 0.12, asso_alto: 0.1, niente: 0.05,
};
const NOME_FATTA = ['niente', 'coppia', 'doppia', 'tris', 'scala', 'colore', 'full', 'poker', 'scala_colore'];

export function classificaMano(mie, board) {
  const h = mie.map(codice);
  const b = board.map(codice);
  const tutte = h.concat(b);
  const vTutte = valutaCodici(tutte, tutte.length);
  const vBoard = valutaCodici(b, b.length);
  const cat = vTutte >> 20;
  const catBoard = vBoard >> 20;
  const sh = SPOSTA_PRINCIPALE[cat];
  const contribuisce = cat > catBoard || (vTutte >> sh) > (vBoard >> sh);

  const r1 = Math.max(h[0] >> 2, h[1] >> 2);
  const r2 = Math.min(h[0] >> 2, h[1] >> 2);
  const pocket = r1 === r2;
  let mascheraBoard = 0;
  for (const c of b) mascheraBoard |= 1 << (c >> 2);
  const ranghiBoard = []; // distinti, dal più alto
  for (let r = 12; r >= 0; r--) if (mascheraBoard & (1 << r)) ranghiBoard.push(r);
  const altaBoard = ranghiBoard[0];

  // usaEntrambe: la categoria con tutte e due le carte è migliore che con una sola
  const v1 = valutaCodici([h[0], ...b], b.length + 1);
  const v2 = valutaCodici([h[1], ...b], b.length + 1);
  const usaEntrambe = cat > Math.max(v1 >> 20, v2 >> 20);

  const risultato = {
    fatta: 'niente', forza: 0.05,
    progetti: { colore: null, coloreNut: false, scala: null },
    overcard: (r1 > altaBoard ? 1 : 0) + (r2 > altaBoard ? 1 : 0),
    usaEntrambe,
  };

  // Classifica una coppia dell'eroe (pocket o abbinata a una carta del board).
  const classificaCoppia = () => {
    if (pocket) {
      if (r1 > ranghiBoard[0]) return { fatta: 'overpair', forza: FORZA.overpair + r1 * 0.003 };
      if (ranghiBoard.length > 1 && r1 > ranghiBoard[1]) return { fatta: 'seconda_coppia', forza: FORZA.seconda_coppia };
      return { fatta: 'sottocoppia', forza: FORZA.sottocoppia };
    }
    // carta privata che si abbina al board: la più alta fra quelle abbinate
    const abbinata = (mascheraBoard & (1 << r1)) ? r1 : r2;
    const altra = abbinata === r1 ? r2 : r1;
    const idx = ranghiBoard.indexOf(abbinata);
    if (idx === 0) {
      // posizione del kicker fra i ranghi ancora disponibili
      let pos = 0;
      for (let r = 12; r > altra; r--) {
        if (r !== abbinata && !(mascheraBoard & (1 << r))) pos++;
      }
      const kicker = pos <= 1 ? 'alto' : pos <= 4 ? 'medio' : 'basso';
      const forza = kicker === 'alto' ? 0.56 : kicker === 'medio' ? 0.5 : 0.45;
      return { fatta: 'top_pair', kicker, forza };
    }
    if (idx === 1) return { fatta: 'seconda_coppia', forza: FORZA.seconda_coppia };
    return { fatta: 'coppia_bassa', forza: FORZA.coppia_bassa };
  };

  if (!contribuisce && catBoard >= 1) {
    if (catBoard <= 2) {
      risultato.fatta = 'coppia_del_board';
      risultato.forza = FORZA.coppia_del_board + (r1 === 12 ? 0.02 : 0);
    } else {
      // il board fa già la mano (tris, scala, colore...) e le carte private non migliorano
      risultato.fatta = NOME_FATTA[cat];
      risultato.delBoard = true;
      risultato.forza = 0.12 + (r1 === 12 ? 0.03 : 0);
      if (cat === 3) risultato.set = false;
    }
  } else if (cat >= 4) {
    risultato.fatta = NOME_FATTA[cat];
    risultato.forza = FORZA[risultato.fatta];
  } else if (cat === 3) {
    risultato.fatta = 'tris';
    risultato.set = pocket && !!(mascheraBoard & (1 << r1));
    risultato.forza = risultato.set ? 0.8 : 0.75;
  } else if (cat === 2) {
    if (catBoard === 0) {
      risultato.fatta = 'doppia';
      risultato.forza = FORZA.doppia;
    } else {
      Object.assign(risultato, classificaCoppia());
    }
  } else if (cat === 1) {
    Object.assign(risultato, classificaCoppia());
  } else {
    risultato.fatta = r1 === 12 ? 'asso_alto' : 'niente';
    risultato.forza = r1 === 12 ? FORZA.asso_alto : FORZA.niente + r1 * 0.003;
  }

  if (b.length < 5) calcolaProgetti(h, b, mascheraBoard, risultato.progetti);
  return risultato;
}

function calcolaProgetti(h, b, mascheraBoard, progetti) {
  // Colore
  let migliore = null;
  for (let s = 0; s < 4; s++) {
    let nh = 0, nb = 0;
    for (const c of h) if ((c & 3) === s) nh++;
    for (const c of b) if ((c & 3) === s) nb++;
    if (nh === 0) continue;
    let tipo = null;
    if (nh + nb === 4) tipo = 'diretto';
    else if (nh + nb === 3 && b.length === 3) tipo = 'backdoor';
    if (!tipo) continue;
    // carta più alta del seme che non è sul board
    let nut = false;
    for (let r = 12; r >= 0; r--) {
      const c = r * 4 + s;
      if (b.includes(c)) continue;
      nut = h.includes(c);
      break;
    }
    if (!migliore || (tipo === 'diretto' && migliore.tipo !== 'diretto') ||
        (tipo === migliore.tipo && nut && !migliore.nut)) {
      migliore = { tipo, nut };
    }
  }
  if (migliore) { progetti.colore = migliore.tipo; progetti.coloreNut = migliore.nut; }

  // Scala (solo se non è già fatta)
  let maschera = mascheraBoard;
  for (const c of h) maschera |= 1 << (c >> 2);
  if (SCALA_ALTA[maschera] >= 0) return;
  let uscite = 0;
  for (let r = 0; r < 13; r++) {
    const bit = 1 << r;
    if (maschera & bit) continue;
    const s = SCALA_ALTA[maschera | bit];
    if (s >= 0 && s > SCALA_ALTA[mascheraBoard | bit]) uscite++;
  }
  if (uscite >= 2) { progetti.scala = 'bilaterale'; return; }
  if (uscite === 1) { progetti.scala = 'interna'; return; }
  if (b.length === 3) {
    for (let r = 0; r < 13; r++) {
      if (maschera & (1 << r)) continue;
      for (let t = r + 1; t < 13; t++) {
        if (maschera & (1 << t)) continue;
        const bits = (1 << r) | (1 << t);
        const s = SCALA_ALTA[maschera | bits];
        if (s >= 0 && s > SCALA_ALTA[mascheraBoard | bits]) { progetti.scala = 'backdoor'; return; }
      }
    }
  }
}
