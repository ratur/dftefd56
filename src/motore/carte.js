// Carte, mazzo e notazione delle mani a 169 (griglia 13x13).
// Una carta è una stringa di 2 caratteri: rango + seme, es. 'As', 'Td', '2c'.

export const RANGHI = '23456789TJQKA';
export const SEMI = 'shdc';

// Ordine della griglia: dall'Asso al 2.
const ORDINE_GRIGLIA = 'AKQJT98765432';

export function nuovoMazzo() {
  const mazzo = [];
  for (const r of RANGHI) for (const s of SEMI) mazzo.push(r + s);
  return mazzo;
}

// Fisher-Yates sul posto.
export function mescola(arr, rng = Math.random) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
  return arr;
}

// 'As','Kd' -> 'AKo'; 'Ah','Kh' -> 'AKs'; 'Qs','Qd' -> 'QQ'.
export function nomeMano(c1, c2) {
  let r1 = RANGHI.indexOf(c1[0]);
  let r2 = RANGHI.indexOf(c2[0]);
  if (r1 === r2) return c1[0] + c2[0];
  const alta = r1 > r2 ? c1[0] : c2[0];
  const bassa = r1 > r2 ? c2[0] : c1[0];
  return alta + bassa + (c1[1] === c2[1] ? 's' : 'o');
}

// GRIGLIA[riga][colonna]: sopra la diagonale suited, sotto offsuit, diagonale coppie.
export const GRIGLIA = [];
const POSIZIONE_IN_GRIGLIA = {};
for (let i = 0; i < 13; i++) {
  const riga = [];
  for (let j = 0; j < 13; j++) {
    let nome;
    if (i === j) nome = ORDINE_GRIGLIA[i] + ORDINE_GRIGLIA[j];
    else if (i < j) nome = ORDINE_GRIGLIA[i] + ORDINE_GRIGLIA[j] + 's';
    else nome = ORDINE_GRIGLIA[j] + ORDINE_GRIGLIA[i] + 'o';
    riga.push(nome);
    POSIZIONE_IN_GRIGLIA[nome] = [i, j];
  }
  GRIGLIA.push(riga);
}

export const TUTTE_LE_MANI = GRIGLIA.flat();

export function numeroCombo(mano) {
  if (mano.length === 2) return 6;
  return mano[2] === 's' ? 4 : 12;
}

// Tutte le combo [c1, c2] di una mano a 169, escluse le carte morte.
export function comboDi(mano, morte = []) {
  const a = mano[0], b = mano[1], tipo = mano[2];
  const fuori = (c) => morte.includes(c);
  const lista = [];
  if (a === b) {
    for (let i = 0; i < 4; i++) {
      for (let j = i + 1; j < 4; j++) {
        const c1 = a + SEMI[i], c2 = b + SEMI[j];
        if (!fuori(c1) && !fuori(c2)) lista.push([c1, c2]);
      }
    }
  } else if (tipo === 's') {
    for (let i = 0; i < 4; i++) {
      const c1 = a + SEMI[i], c2 = b + SEMI[i];
      if (!fuori(c1) && !fuori(c2)) lista.push([c1, c2]);
    }
  } else {
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        if (i === j) continue;
        const c1 = a + SEMI[i], c2 = b + SEMI[j];
        if (!fuori(c1) && !fuori(c2)) lista.push([c1, c2]);
      }
    }
  }
  return lista;
}

export function comboACaso(mano, morte = [], rng = Math.random) {
  const lista = comboDi(mano, morte);
  if (!lista.length) return null;
  return lista[Math.floor(rng() * lista.length)];
}

// Le celle adiacenti in griglia (8-vicinato).
export function vicini(mano) {
  const pos = POSIZIONE_IN_GRIGLIA[mano];
  if (!pos) return [];
  const [i, j] = pos;
  const out = [];
  for (let di = -1; di <= 1; di++) {
    for (let dj = -1; dj <= 1; dj++) {
      if (!di && !dj) continue;
      const ni = i + di, nj = j + dj;
      if (ni >= 0 && ni < 13 && nj >= 0 && nj < 13) out.push(GRIGLIA[ni][nj]);
    }
  }
  return out;
}
