// Configurazione del solver preflop: taglie per profondità di stack, rake e
// modello di realizzazione dell'equity. Tutte le cifre in bb (totali, non aggiunte).
//
// Le taglie per stack stanno in src/motore/taglie.js (le usa anche l'app).

import { STACK_DISPONIBILI, TAGLIE_PER_STACK } from '../../src/motore/taglie.js';

export { STACK_DISPONIBILI };
export const TAGLIE_STACK = TAGLIE_PER_STACK;

// Rake: 5% del piatto con tetto a 1bb, solo se si vede il flop (no flop, no drop).
export const RAKE = { quota: 0.05, tetto: 1 };

// ----------------------------------------------------------------------------
// MODELLO DI REALIZZAZIONE DELL'EQUITY (la parte più delicata: vedi README.md).
//
// Al flop il piatto non si divide secondo l'equity all-in: chi è in posizione,
// chi ha l'iniziativa e le mani che giocano bene (suited, connesse, coppie)
// ne portano a casa di più, e le mani deboli realizzano meno della loro equity
// (foldano spesso prima dello showdown). Per una coppia di mani h (giocatore p) e
// j (giocatore q) con equity all-in e = E[h][j]:
//
//   R_p = 1 + (pos_p * mano(h) + iniziativa_p - 1) * g(SPR)
//   R_q = 1 + (pos_q * mano(j) + iniziativa_q - 1) * g(SPR)
//   gam = 1 + (GAMMA - 1) * g(SPR)
//   quota di p = e^gam * R_p / (e^gam * R_p + (1-e)^gam * R_q)
//
// così le due quote sommano a 1 (il piatto si divide sempre tutto).
//  - pos: in posizione POS_IP, fuori posizione POS_OOP (a coppie: in un piatto a
//    tre ognuno è IP o OOP rispetto a ciascun altro).
//  - mano(h): giocabilità della mano (vedi fattoreMano); 1 = media.
//  - GAMMA > 1 "affila" l'equity: chi è avanti realizza più della sua equity, chi
//    è indietro meno (in logit: quota = GAMMA*logit(e) + ln(R_p/R_q)).
//  - iniziativa: chi ha fatto l'ultimo rilancio preflop ha un piccolo vantaggio.
//  - g(SPR) = SPR / (SPR + SPR_MEZZO): con stack corti rispetto al piatto la
//    realizzazione tende a 1 (si va all-in presto, conta l'equity nuda).
//  - nei piatti a tre o quattro la quota di ciascuno è il prodotto delle quote
//    a coppie, normalizzato perché le quote medie sommino a 1.
// Un all-in chiamato si divide con l'equity nuda (SPR = 0).
//
// Valori tarati il 21-12-2026 a 100bb contro i benchmark (vedi README.md): con
// questi numeri un pareggio di equity vale ~55/45 per chi è in posizione nei
// piatti singoli, una suited connessa ~+10% di quota rispetto a una offsuit
// sbilanciata con la stessa equity.

export const MODELLO = {
  POS_IP: 1.18,
  POS_OOP: 0.91,
  GAMMA: 1.2,
  LAMBDA: 0,           // termine lineare in (e - 0.5) (non usato: c'è GAMMA)
  INIZIATIVA: 0.03,
  SPR_MEZZO: 1,
  COLD_JAM: 1,         // 0 = chi sta dietro a una 3bet folda sempre (come la mano completa)
  // fattoreMano
  SUITED: 0.14,        // le suited +SUITED/2, le offsuit -SUITED/2
  CONNESSIONE: [0.14, 0.10, 0.05, 0.01, -0.02], // suited: per gap 0,1,2,3,4+
  OFF_GAP: [0.02, 0, -0.02, -0.05, -0.09],      // offsuit: per gap 0,1,2,3,4+
  ALTE: 0,             // escursione dovuta all'altezza delle carte (da -ALTE/2 a +ALTE/2)
  COPPIA_BASE: 1.03,   // coppie: 22 vale COPPIA_BASE, poi +COPPIA_PASSO per rango
  COPPIA_PASSO: 0.002,
};

const RANGHI = '23456789TJQKA';

// Giocabilità postflop di una mano a 169 (moltiplica il fattore di posizione).
export function fattoreMano(mano, M = MODELLO) {
  const a = RANGHI.indexOf(mano[0]), b = RANGHI.indexOf(mano[1]);
  if (a === b) return M.COPPIA_BASE + M.COPPIA_PASSO * a;
  const suited = mano[2] === 's';
  const alto = Math.max(a, b), basso = Math.min(a, b);
  let gap = alto - basso - 1;
  // con l'asso suited le scale basse (A2s-A5s) contano come mezze connesse
  if (suited && alto === 12 && basso <= 3) gap = Math.min(gap, 2);
  const g = Math.min(gap, 4);
  const conn = suited ? M.CONNESSIONE[g] : M.OFF_GAP[g];
  const altezza = ((alto + basso) / 23 - 0.5) * M.ALTE;
  return 1 + (suited ? M.SUITED / 2 : -M.SUITED / 2) + conn + altezza;
}

export function gSpr(spr, M = MODELLO) {
  if (!(spr > 0)) return 0;
  return spr / (spr + M.SPR_MEZZO);
}
