// Sessioni a punti: blocchi da 20 decisioni con un voto finale. Modulo puro.
//
// Il voto nasce da due misure del blocco:
//  - precisione = media dei punteggi (0..1, 1 = l'azione preferita dal solver);
//  - perdita    = media dei bb persi a decisione rispetto alla scelta migliore.
// Ognuna dà un voto da sola (tabella SOGLIE); il voto finale è la media dei due,
// arrotondata verso il basso. Così per la S servono entrambe eccellenti, e chi gioca
// spesso l'azione "minore" di un mix (precisione bassa ma perdita quasi zero) non finisce in D.
//
//   voto   precisione >=   perdita <=
//   S          0.95          0.08 bb
//   A          0.85          0.25 bb
//   B          0.72          0.50 bb
//   C          0.58          0.85 bb
//   D          sotto         sopra
//
// Calibrate sui giocatori simulati in test/missioni.test.mjs: sempre la migliore → S,
// a caso → D, "buono" (migliore 4 volte su 5) → A o B.

export const DIMENSIONE = 20;
export const VOTI = ['D', 'C', 'B', 'A', 'S'];
export const BONUS_XP = { S: 80, A: 50, B: 30, C: 15, D: 5 };
export const SOGLIE = [
  // dal migliore al peggiore: [voto, precisione minima, perdita massima]
  ['S', 0.95, 0.08],
  ['A', 0.85, 0.25],
  ['B', 0.72, 0.5],
  ['C', 0.58, 0.85],
];

const PERDITA_DA_ESITO = { perfetto: 0, corretto: 0.2, impreciso: 0.6, errore: 1.5 };
const PUNTI_DA_ESITO = { perfetto: 1, corretto: 0.8, impreciso: 0.4, errore: 0 };

function indice(valore, colonna, maggiore) {
  for (const riga of SOGLIE) {
    if (maggiore ? valore >= riga[colonna] - 1e-9 : valore <= riga[colonna] + 1e-9) return VOTI.indexOf(riga[0]);
  }
  return 0;
}

export function votoDa(precisione, perditaMedia) {
  const ip = indice(precisione, 1, true);
  const il = indice(perditaMedia, 2, false);
  return VOTI[Math.floor((ip + il) / 2)];
}

export function nuovaSessione(dimensione = DIMENSIONE) {
  return { decisioni: [], dimensione, blocchi: 0, ultimo: null };
}

// A che punto è il blocco in corso (per la barra in partita).
export function statoSessione(s) {
  const n = s.decisioni.length;
  const precisione = n ? s.decisioni.reduce((a, d) => a + d.punteggio, 0) / n : null;
  return { n, su: s.dimensione || DIMENSIONE, precisione };
}

// Aggiunge una decisione. Restituisce null, oppure a blocco finito il risultato
// { voto, precisione, perditaMedia, bonusXp, migliore, peggiore, n } e riparte da zero.
export function aggiungiASessione(s, evento) {
  if (!evento || evento.tipo !== 'decisione') return null;
  const punteggio = Number.isFinite(evento.punteggio) ? evento.punteggio : PUNTI_DA_ESITO[evento.esito] ?? 0;
  const perditaBb = Number.isFinite(evento.perditaBb) ? Math.max(0, evento.perditaBb) : PERDITA_DA_ESITO[evento.esito] ?? 1;
  const g = evento.gruppo && typeof evento.gruppo === 'object' ? evento.gruppo.id : evento.gruppo;
  s.decisioni.push({
    modo: evento.modo, categoria: evento.categoria, gruppo: g ?? null,
    esito: evento.esito, punteggio, perditaBb,
  });
  if (s.decisioni.length < (s.dimensione || DIMENSIONE)) return null;

  const ds = s.decisioni;
  const n = ds.length;
  const precisione = ds.reduce((a, d) => a + d.punteggio, 0) / n;
  const perditaMedia = ds.reduce((a, d) => a + d.perditaBb, 0) / n;
  let migliore = ds[0], peggiore = ds[0];
  for (const d of ds) {
    if (d.perditaBb < migliore.perditaBb) migliore = d;
    if (d.perditaBb > peggiore.perditaBb) peggiore = d;
  }
  const voto = votoDa(precisione, perditaMedia);
  const risultato = {
    voto, precisione: +precisione.toFixed(3), perditaMedia: +perditaMedia.toFixed(3),
    bonusXp: BONUS_XP[voto], migliore: { ...migliore }, peggiore: { ...peggiore }, n,
  };
  s.decisioni = [];
  s.blocchi = (s.blocchi || 0) + 1;
  s.ultimo = risultato;
  return risultato;
}
