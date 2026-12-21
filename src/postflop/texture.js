// Texture del board: quanto è "secco" o "bagnato", alto o basso, accoppiato, a colore.
// Funziona su 3, 4 o 5 carte. Niente DOM: gira anche in Node.

const RANGHI = '23456789TJQKA';
const SIMBOLI = { s: '♠', h: '♥', d: '♦', c: '♣' };

/** Valore numerico del rango: 2..14 (A = 14). */
export function valoreRango(r) {
  return RANGHI.indexOf(r) + 2;
}

/** 'Ks' -> 'K♠' */
export function cartaBella(c) {
  return c[0] + (SIMBOLI[c[1]] || c[1]);
}

/**
 * Per ogni finestra di 5 ranghi consecutivi (A-2-3-4-5 ... T-J-Q-K-A) conta quanti ranghi
 * distinti del board ci cadono dentro. Serve a capire quante scale sono possibili.
 */
export function finestreScala(valori) {
  const set = new Set(valori);
  if (set.has(14)) set.add(1); // l'asso conta anche come 1
  const conteggi = [];
  for (let basso = 1; basso <= 10; basso++) {
    let n = 0;
    for (let v = basso; v < basso + 5; v++) if (set.has(v)) n++;
    conteggi.push(n);
  }
  return conteggi;
}

export function texture(board) {
  const valori = board.map(c => valoreRango(c[0]));
  const semi = board.map(c => c[1]);
  const n = board.length;

  const contaRanghi = {};
  for (const v of valori) contaRanghi[v] = (contaRanghi[v] || 0) + 1;
  const maxStessoRango = Math.max(...Object.values(contaRanghi));
  const contaSemi = {};
  for (const s of semi) contaSemi[s] = (contaSemi[s] || 0) + 1;
  let semeDominante = semi[0];
  for (const s in contaSemi) if (contaSemi[s] > contaSemi[semeDominante]) semeDominante = s;
  const maxStessoSeme = contaSemi[semeDominante];

  const max = Math.max(...valori);
  const ordinati = [...new Set(valori)].sort((a, b) => b - a);

  const finestre = finestreScala(valori);
  const maxFinestra = Math.max(...finestre);
  const finestreDa3 = finestre.filter(x => x >= 3).length;

  const alta = max >= 12; // Q, K o A
  const bassa = max <= 9;
  const accoppiato = maxStessoRango >= 2;
  const monotone = maxStessoSeme >= 3; // colore possibile (al flop: tutte dello stesso seme)
  const quattroColore = maxStessoSeme >= 4;
  // sul river un board bicolore non conta più: i progetti sono finiti
  const duecolori = !monotone && maxStessoSeme === 2 && n < 5;
  const connesso = maxFinestra >= 3; // con due carte giuste si fa scala
  const quasiConnesso = maxFinestra === 2;

  // Umidità 0..1: quanti progetti e mani forti "nascoste" permette il board.
  let umido = 0;
  if (monotone) umido += 0.45;
  else if (duecolori) umido += 0.22;
  if (connesso) umido += 0.3 + 0.07 * Math.min(3, finestreDa3 - 1);
  else if (quasiConnesso) {
    // due carte vicine (es. J-T o 9-7): un po' di progetti di scala
    let vicine = false;
    for (let i = 0; i < ordinati.length - 1; i++) if (ordinati[i] - ordinati[i + 1] <= 3) vicine = true;
    if (vicine) umido += 0.12;
  }
  if (maxFinestra >= 4) umido += 0.12;
  if (accoppiato) umido -= 0.1;
  if (quattroColore) umido += 0.1;
  umido = Math.max(0, Math.min(1, umido));
  const bagnato = umido >= 0.4;
  const secco = umido < 0.2;

  // descrizione breve per l'utente
  const parti = [];
  if (secco) parti.push('secco');
  else if (bagnato) parti.push('bagnato');
  else parti.push('semi-bagnato');
  if (maxStessoRango >= 3) parti.push('con tris sul board');
  else if (accoppiato) parti.push('accoppiato');
  if (quattroColore) parti.push('quattro carte a ' + SIMBOLI[semeDominante]);
  else if (monotone) parti.push(n === 3 ? 'monotone ' + SIMBOLI[semeDominante] : 'tre carte a ' + SIMBOLI[semeDominante]);
  else if (duecolori) parti.push('bicolore');
  else if (n === 3) parti.push('arcobaleno');
  if (maxFinestra >= 4) parti.push('scale facili');
  else if (connesso) parti.push('connesso');
  const nomeAlta = board[valori.indexOf(max)][0];
  if (alta) parti.push('carta alta ' + nomeAlta);
  else if (bassa) parti.push('basso');
  else parti.push('medio, carta alta ' + nomeAlta);

  return {
    alta,
    bassa,
    accoppiato,
    monotone,
    duecolori,
    connesso,
    bagnato,
    secco,
    umido,
    quattroColore,
    semeDominante,
    maxStessoSeme,
    maxFinestra,
    cartaAlta: max,
    secondaCarta: ordinati[1] || 0,
    descrizione: parti.join(', '),
  };
}
