// Taglie preflop (in bb, totali) per profondità di stack. Le usano sia l'app
// (src/motore/range.js) sia il solver che ha calcolato i range (tools/preflop).
//
//  - 100bb: apertura 2.5 (SB 3), 3bet IP 7.5, OOP 10, BB contro SB 9, 4bet 22 IP /
//    24 OOP, 5bet all-in; squeeze 11 da CO/BTN, 13 dallo SB, 12 dal BB; 4bet
//    contro squeeze 25 IP / 27 OOP (vedi TAGLIE_SQUEEZE in range.js).
//  - 150bb: con più stack dietro si rilancia un filo più grosso, soprattutto
//    fuori posizione: 3bet 8 / 11 (BB contro SB 10), 4bet 25 / 27, squeeze
//    12 / 14 / 13, 4bet contro squeeze 28 / 30, 5bet all-in a 150.
//  - 60bb: apertura 2.2 (SB 2.7), 3bet 6.5 / 8.5 (BB contro SB 8), 4bet 16 / 17
//    (lascia ~43bb dietro: poi c'è solo l'all-in), squeeze 9.5 / 10.5 / 10;
//    contro uno squeeze la 4bet è direttamente all-in.
//  - 40bb: apertura 2.1 (SB 2.5), 3bet 5.5 / 7 (BB contro SB 6.5), squeeze
//    8 / 9 / 8.5. Niente 4bet piccole: dopo una 3bet o uno squeeze il rilancio è
//    all-in e chi aveva rilanciato può solo foldare o chiamare.

export const STACK_DISPONIBILI = [40, 60, 100, 150];
export const STACK_DEFAULT = 100;

export const TAGLIE_PER_STACK = {
  40: {
    open: 2.1, openSB: 2.5, treBetIP: 5.5, treBetOOP: 7, treBetBBvsSB: 6.5,
    quattroBetIP: 40, quattroBetOOP: 40, allIn: 40,
    squeezeIP: 8, squeezeSB: 9, squeezeBB: 8.5,
    quattroBetVsSqueezeIP: 40, quattroBetVsSqueezeOOP: 40,
  },
  60: {
    open: 2.2, openSB: 2.7, treBetIP: 6.5, treBetOOP: 8.5, treBetBBvsSB: 8,
    quattroBetIP: 16, quattroBetOOP: 17, allIn: 60,
    squeezeIP: 9.5, squeezeSB: 10.5, squeezeBB: 10,
    quattroBetVsSqueezeIP: 60, quattroBetVsSqueezeOOP: 60,
  },
  100: {
    open: 2.5, openSB: 3, treBetIP: 7.5, treBetOOP: 10, treBetBBvsSB: 9,
    quattroBetIP: 22, quattroBetOOP: 24, allIn: 100,
    squeezeIP: 11, squeezeSB: 13, squeezeBB: 12,
    quattroBetVsSqueezeIP: 25, quattroBetVsSqueezeOOP: 27,
  },
  150: {
    open: 2.5, openSB: 3, treBetIP: 8, treBetOOP: 11, treBetBBvsSB: 10,
    quattroBetIP: 25, quattroBetOOP: 27, allIn: 150,
    squeezeIP: 12, squeezeSB: 14, squeezeBB: 13,
    quattroBetVsSqueezeIP: 28, quattroBetVsSqueezeOOP: 30,
  },
};
