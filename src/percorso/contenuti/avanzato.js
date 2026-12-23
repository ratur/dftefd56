// Percorso, contenuti avanzati: unità 10-15 (fold equity, valore e bluff, turn e river,
// stack e SPR, piatti a più giocatori, GTO e sfruttamento). Formato in docs/percorso-contratto.md.
//
// Campo in più rispetto al contratto: `calcolo` negli esercizi con un conto (numero, e qualche
// scelta). Il motore può ignorarlo: serve al test (test/percorso-avanzato.test.mjs), che rifà il
// conto e controlla la risposta. Formule (percentuali da 0 a 100, importi in bb):
//   fe            { rischio, piatto }              fold necessari = rischio / (rischio + piatto)
//   mdf           { piatto, puntata }              difesa minima  = piatto / (piatto + puntata)
//   pot-odds      { piatto, puntata }              equity per chiamare = puntata / (piatto + 2·puntata)
//   bluff-quota   { piatto, puntata }              bluff in un range polarizzato (stessa formula)
//   spr           { stack, piatto }                stack effettivo / piatto
//   ev-bluff      { piatto, puntata, fold }        fold·piatto − (1 − fold)·puntata
//   ev-semibluff  { piatto, puntata, fold, equity } fold·piatto + (1 − fold)·(equity·(piatto + 2·puntata) − puntata)
//   ev-call       { piatto, puntata, bluff }       bluff·(piatto + puntata) − (1 − bluff)·puntata
//   fold-tutti    { fold: [a, b, …] }              probabilità che foldino tutti (indipendenti)
//   fold-ciascuno { rischio, piatto, giocatori }   quanto deve foldare ciascuno: fe^(1/giocatori)
//   chiamata      { piatto, chiamata }             equity per chiamare: chiamata / (piatto + chiamata),
//                                                  piatto = tutto quello che c'è già dentro
//   combo         { mano: 'AA'|'AK'|'AKs'|…, morte: [carte] }  combinazioni rimaste all'avversario
//   differenza    { migliore, scelta }             EV perso scegliendo l'azione peggiore
// Nelle scelte con `calcolo`, `conviene` dice se il bluff (o il call) guadagna: l'opzione giusta
// comincia con "Sì" se conviene, con "No" se no. `valore`, se c'è, è il risultato atteso del conto.
// Lo SPR è un rapporto: i suoi esercizi `numero` hanno unita ''.

// --- Piccoli aiuti per scrivere gli oggetti del contratto ---------------------------------------
const sc = (personaggio, espressione, testo, visuale) =>
  (visuale ? { personaggio, espressione, testo, visuale } : { personaggio, espressione, testo });
const si = (testo, perche) => (perche ? { testo, giusta: true, perche } : { testo, giusta: true });
const no = (testo, perche) => (perche ? { testo, giusta: false, perche } : { testo, giusta: false });
const n = (etichetta, valore) => ({ etichetta, valore });

function scelta(concetto, domanda, opzioni, spiegazione, extra = {}) {
  return { tipo: 'scelta', concetto, domanda, ...extra, opzioni, spiegazione };
}
function vf(concetto, affermazione, giusta, spiegazione, extra = {}) {
  return { tipo: 'vero-falso', concetto, affermazione, ...extra, giusta, spiegazione };
}
function numero(concetto, domanda, risposta, tolleranza, unita, spiegazione, extra = {}) {
  return { tipo: 'numero', concetto, domanda, ...extra, risposta, tolleranza, unita, spiegazione };
}
function decisione(concetto, spot, domanda, spiegazione) {
  return { tipo: 'decisione', concetto, domanda, spot, spiegazione };
}
const gen = (generatore, concetto, parametri) =>
  (parametri ? { tipo: 'generato', generatore, concetto, parametri } : { tipo: 'generato', generatore, concetto });
const post = (filtro) => ({ modo: 'postflop', filtro });
// piatto a tre (generaSpotMultiway): filtro { strada, ruolo, heroPos, tipoPiatto, stack };
// puntata true = l'eroe ha una puntata da pagare, false = nessuno ha ancora puntato
const mw = (filtro, puntata) => (typeof puntata === 'boolean' ? { modo: 'multiway', filtro, puntata } : { modo: 'multiway', filtro });
// carte: le due carte precise quando il testo le nomina (es. K♠J♠), altrimenti il motore ne sceglie due della mano
const pre = (tipo, hero, villain, mano, stack, carte) => {
  const s = { modo: 'preflop', tipo, hero };
  if (villain) s.villain = villain;
  if (mano) s.mano = mano;
  if (stack) s.stack = stack;
  if (carte) s.carte = carte;
  return s;
};

// =================================================================================================
// Unità 10: fold equity e bluff
// =================================================================================================
const U10 = {
  id: 'u10', numero: 10, titolo: 'Fold equity e bluff',
  descrizione: 'Vincere senza la mano migliore: quando un bluff conviene',
  colore: '#2f8f5b', icona: '🃏', personaggio: 'jack',
  adesivo: 'jack-occhiolino',
  lezioni: [
    {
      id: 'u10-l1', titolo: 'Cos\'è la fold equity', tipo: 'teoria',
      schede: [
        sc('jack', 'normale', 'Ciao, sono il Jack di Fiori. Il mio trucco preferito? Vincere piatti senza avere la mano migliore.'),
        sc('jack', 'pensa', 'Un piatto si vince in due modi: con la mano migliore allo showdown, oppure facendo foldare tutti prima.',
          { numeri: [n('Showdown', 'serve la mano'), n('Fold', 'serve una puntata')] }),
        sc('regina', 'normale', 'La parte di valore che viene dai fold si chiama fold equity. C\'è solo se sei tu a puntare o rilanciare: chi fa call non fa foldare nessuno.'),
        sc('jack', 'felice', 'E dipende da chi hai davanti. Contro chi non folda mai la fold equity è zero, e il bluff diventa un regalo.'),
      ],
      esercizi: [
        vf('fold-equity', 'Facendo call puoi costringere l\'avversario a foldare.', false,
          'Con un call metti fiches senza chiedere niente: nessuno deve decidere se foldare. La fold equity nasce solo da puntate e rilanci.'),
        scelta('fold-equity', 'Quando hai fold equity?', [
          no('Quando fai check'),
          si('Quando punti o rilanci'),
          no('Quando chiami una puntata'),
          no('Solo quando hai la mano più forte possibile'),
        ], 'Serve una tua puntata o un tuo rilancio: è lì che l\'avversario può arrendersi.'),
        scelta('fold-equity', 'Contro chi un bluff ha meno fold equity?', [
          no('Sara, che folda se non ha almeno una coppia'),
          no('Luca, prudente, che gioca poche mani'),
          si('Marco, che paga sempre fino al river', 'Se non folda mai, il bluff non ha niente da vincere.'),
          no('Giulia, che lascia spesso i piatti grossi'),
        ], 'La fold equity è la probabilità che l\'altro lasci: con chi paga tutto sparisce.'),
        vf('fold-equity', 'Grazie alla fold equity puoi vincere un piatto anche con la mano peggiore.', true,
          'Se l\'avversario folda, il piatto è tuo qualunque carta tu abbia.'),
        scelta('fold-equity', 'River: hai 6♠5♠ senza niente. Come puoi vincere questo piatto?', [
          si('Solo puntando, se l\'avversario folda'),
          no('Facendo check e sperando nello showdown', 'Con il 6 alto allo showdown perdi quasi sempre.'),
          no('Chiamando la sua puntata'),
        ], 'Con una mano che non vince mai allo showdown l\'unica strada è la fold equity.',
        { visuale: { carte: ['6s', '5s'], board: ['Ah', 'Kd', '7c', '2s', '9d'] } }),
        vf('fold-equity', 'Più spesso l\'avversario folda, più vale il tuo bluff.', true,
          'Ogni fold in più è un piatto vinto in più senza showdown.'),
      ],
    },
    {
      id: 'u10-l2', titolo: 'Quanto deve foldare?', tipo: 'teoria',
      schede: [
        sc('re', 'normale', 'Sono il Re di Quadri: facciamo i conti. Un bluff rischia la puntata per vincere il piatto che c\'è già.'),
        sc('re', 'pensa', 'Il bluff va in pari quando l\'avversario folda questa quota: rischio ÷ (rischio + piatto).',
          { numeri: [n('Rischio', '5bb'), n('Piatto', '10bb'), n('Fold necessari', '33%')] }),
        sc('re', 'normale', 'Esempio: piatto da 10bb e punti 10bb. Rischi 10 per vincerne 10: basta che folda una volta su due, il 50%.',
          { numeri: [n('Rischio', '10bb'), n('Piatto', '10bb'), n('Fold necessari', '50%')] }),
        sc('jack', 'felice', 'Il trucco: più piccola è la puntata, meno spesso deve funzionare. Un bluff da un terzo di piatto basta che passi una volta su quattro.'),
      ],
      esercizi: [
        numero('fold-equity', 'Piatto 10bb, bluffi 5bb. Quante volte su 100 deve foldare l\'avversario per andare in pari?', 33, 2, '%',
          '5 ÷ (5 + 10) = 0.33: serve almeno il 33% di fold.',
          { visuale: { numeri: [n('Piatto', '10bb'), n('Puntata', '5bb')] }, calcolo: { formula: 'fe', rischio: 5, piatto: 10 } }),
        numero('fold-equity', 'Piatto 12bb, punti tutto il piatto: 12bb. Quanti fold servono?', 50, 2, '%',
          '12 ÷ (12 + 12) = 0.5: rischi quanto vinci, quindi serve un fold su due.',
          { visuale: { numeri: [n('Piatto', '12bb'), n('Puntata', '12bb')] }, calcolo: { formula: 'fe', rischio: 12, piatto: 12 } }),
        numero('fold-equity', 'Piatto 9bb, bluff piccolo da 3bb. Quanti fold servono?', 25, 2, '%',
          '3 ÷ (3 + 9) = 0.25: un terzo di piatto deve funzionare solo una volta su quattro.',
          { visuale: { numeri: [n('Piatto', '9bb'), n('Puntata', '3bb')] }, calcolo: { formula: 'fe', rischio: 3, piatto: 9 } }),
        numero('fold-equity', 'Piatto 10bb, overbet da 20bb. Quanti fold servono?', 67, 2, '%',
          '20 ÷ (20 + 10) = 0.67: una puntata enorme deve far foldare due volte su tre.',
          { visuale: { numeri: [n('Piatto', '10bb'), n('Puntata', '20bb')] }, calcolo: { formula: 'fe', rischio: 20, piatto: 10 } }),
        scelta('fold-equity', 'Quale bluff deve funzionare meno spesso per andare in pari?', [
          no('Piatto intero'),
          no('Metà piatto'),
          si('Un terzo di piatto'),
          no('Il doppio del piatto'),
        ], 'Rischi meno per vincere lo stesso piatto: un terzo di piatto chiede il 25% di fold, metà piatto il 33%, il piatto intero il 50%.'),
        vf('fold-equity', 'Se punti metà piatto, l\'avversario deve foldare almeno il 50% perché il bluff guadagni.', false,
          'Metà piatto: rischi 1 per vincerne 2, quindi 1 ÷ 3 = 33%. Il 50% serve per una puntata da piatto intero.'),
        gen('fold-equity', 'fold-equity'),
      ],
    },
    {
      id: 'u10-l3', titolo: 'Semi-bluff e quando non bluffare', tipo: 'teoria',
      schede: [
        sc('jack', 'normale', 'Il semi-bluff è una puntata con una mano che adesso è dietro ma può migliorare: un progetto di colore o di scala.'),
        sc('jack', 'pensa', 'Con J♥T♥ su 9♥8♣2♥ hai progetto di colore e scala aperta: tante carte ti danno la mano migliore.',
          { carte: ['Jh', 'Th'], board: ['9h', '8c', '2h'] }),
        sc('re', 'normale', 'Il semi-bluff vince in due modi: subito, se l\'altro folda, o più avanti, se chiama e chiudi il progetto. Per questo gli basta meno fold equity di un bluff puro.'),
        sc('regina', 'pensa', 'Quando non bluffare: contro chi paga tutto, in piatti con tanti giocatori, e con mani che vincono già qualche volta facendo check.'),
        sc('jack', 'triste', 'E sul river i progetti non esistono più: se non sei arrivato, la tua puntata è un bluff puro.'),
      ],
      esercizi: [
        scelta('semi-bluff', 'Perché un semi-bluff ha bisogno di meno fold di un bluff puro?', [
          no('Perché le puntate sono più piccole'),
          si('Perché, se ti chiamano, puoi ancora migliorare e vincere'),
          no('Perché l\'avversario folda di più contro i progetti'),
          no('Perché sei sempre in posizione'),
        ], 'Quando ti chiamano non hai perso tutto: le tue outs ti fanno vincere una parte di quei piatti.'),
        scelta('semi-bluff', 'Flop K♠8♠3♦. Quale mano è un semi-bluff?', [
          no('A♣K♣', 'Coppia massima con l\'asso: punti per valore.'),
          si('Q♠J♠', 'Progetto di colore: oggi sei dietro, ma molte carte ti fanno vincere.'),
          no('7♥2♣', 'Nessun progetto vero: sarebbe un bluff puro.'),
          no('3♣3♥', 'Hai un tris: è valore puro.'),
        ], 'Il semi-bluff è una mano dietro con buone possibilità di migliorare: il progetto di colore è l\'esempio classico.',
        { visuale: { board: ['Ks', '8s', '3d'] } }),
        vf('semi-bluff', 'Un semi-bluff guadagna anche quando l\'avversario chiama e poi chiudi il progetto.', true,
          'È proprio la sua forza: due modi per vincere invece di uno.'),
        vf('semi-bluff', 'Sul river un progetto mancato può ancora fare un semi-bluff.', false,
          'Non ci sono più carte da girare: senza mano, la puntata al river è un bluff puro.'),
        scelta('quando-non-bluffare', 'Quale è il momento peggiore per un bluff?', [
          no('Heads-up contro un giocatore prudente'),
          si('Contro un giocatore che chiama tutto'),
          no('Con un progetto di colore sul flop'),
          no('Quando la puntata è piccola'),
        ], 'Il bluff vive di fold: contro chi non folda mai perde soldi a ogni tentativo.'),
        vf('quando-non-bluffare', 'Più giocatori ci sono nel piatto, più è facile bluffare.', false,
          'Devono foldare tutti: ogni giocatore in più è un\'occasione in più che qualcuno chiami.'),
        scelta('quando-non-bluffare', 'River, hai 9♣9♦. L\'avversario fa check. Cosa fai di solito?', [
          no('Punti grosso per farlo foldare', 'Foldano solo le mani peggiori, pagano solo le migliori: il bluff non ha senso.'),
          si('Check: la tua mano vince già qualche volta allo showdown'),
          no('Punti per avere informazioni'),
        ], 'Una coppia media ha valore allo showdown: trasformarla in bluff fa foldare proprio le mani che batti.',
        { visuale: { carte: ['9c', '9d'], board: ['Ks', 'Jh', '4d', '2c', '6s'] } }),
      ],
    },
    {
      id: 'u10-l4', titolo: 'Bluff al tavolo', tipo: 'pratica',
      schede: [],
      esercizi: [
        scelta('fold-equity', 'River, piatto 20bb. Vuoi bluffare con 10bb. Paolo a puntate così folda il 40% delle volte. Bluffi?', [
          si('Sì: servono solo il 33% di fold'),
          no('No: servirebbe il 50% di fold'),
          no('No: non si bluffa mai al river'),
        ], '10 ÷ (10 + 20) = 33%. Paolo folda il 40%, più del necessario: il bluff guadagna.',
        { visuale: { numeri: [n('Piatto', '20bb'), n('Puntata', '10bb'), n('Fold di Paolo', '40%')] },
          calcolo: { formula: 'fe', rischio: 10, piatto: 20, fold: 40, conviene: true } }),
        scelta('fold-equity', 'Stessa scena, ma stavolta vuoi puntare 20bb, tutto il piatto. Paolo folda ancora il 40%. Bluffi?', [
          no('Sì: folda abbastanza spesso'),
          si('No: con una puntata da piatto servono il 50% di fold'),
        ], '20 ÷ (20 + 20) = 50%: il 40% non basta. Con la puntata più piccola invece il bluff funzionava.',
        { visuale: { numeri: [n('Piatto', '20bb'), n('Puntata', '20bb'), n('Fold di Paolo', '40%')] },
          calcolo: { formula: 'fe', rischio: 20, piatto: 20, fold: 40, conviene: false } }),
        vf('fold-equity', 'Piatto 15bb, bluffi 5bb e l\'avversario folda il 25% delle volte: il bluff va più o meno in pari.', true,
          '5 ÷ (5 + 15) = 25%: folda esattamente quanto serve, quindi il bluff vale circa zero.',
          { calcolo: { formula: 'fe', rischio: 5, piatto: 15 } }),
        scelta('semi-bluff', 'Turn K♦6♥5♣2♥. Quale mano è la migliore per un semi-bluff?', [
          no('Q♠J♦', 'Nessun progetto: sarebbe un bluff puro.'),
          si('8♥7♥', 'Scala aperta (4 o 9) e progetto di colore: tantissime outs.'),
          no('K♣Q♣', 'Coppia massima: questa è una puntata per valore.'),
          no('6♣6♦', 'Tris: valore puro.'),
        ], 'Il semi-bluff migliore è la mano con più outs: se ti chiamano, vinci ancora spesso al river.',
        { visuale: { board: ['Kd', '6h', '5c', '2h'] } }),
        decisione('fold-equity', post({ strada: 'river', ruolo: 'aggressore' }),
          'River, hai rilanciato tu preflop. Punti o fai check? Chiediti quante mani migliori può foldare.',
          'Al river le mani senza showdown value puntano come bluff se l\'avversario ha abbastanza mani da foldare; quelle medie spesso fanno check. Guarda come il solver mescola le due cose.'),
        gen('fold-equity', 'fold-equity'),
        decisione('semi-bluff', post({ strada: 'flop', ruolo: 'aggressore' }),
          'Flop: sei l\'aggressore preflop. Con i progetti, la fold equity rende la puntata più interessante.',
          'Le mani con progetti puntano spesso: vincono subito quando l\'altro folda e migliorano quando chiama. Le mani senza niente e senza outs puntano meno.'),
        gen('cbet', 'cbet'),
      ],
    },
    {
      id: 'u10-l5', titolo: 'Ripasso: bluff e fold', tipo: 'ripasso',
      schede: [],
      esercizi: [
        gen('fold-equity', 'fold-equity'),
        numero('fold-equity', 'Piatto 8bb, punti 6bb. Quanti fold servono?', 43, 2, '%',
          '6 ÷ (6 + 8) = 0.43: circa 43 volte su 100.',
          { visuale: { numeri: [n('Piatto', '8bb'), n('Puntata', '6bb')] }, calcolo: { formula: 'fe', rischio: 6, piatto: 8 } }),
        vf('fold-equity', 'Chi fa sempre check e call non ha mai fold equity.', true,
          'Senza puntate e rilanci non chiede mai all\'avversario di foldare.'),
        scelta('semi-bluff', 'Cosa rende il semi-bluff più forte di un bluff puro?', [
          no('Costa meno'),
          no('Fa foldare di più'),
          si('Ha due modi per vincere: il fold e le carte che arrivano'),
        ], 'Fold equity più equity: anche quando ti chiamano non è finita.'),
        scelta('quando-non-bluffare', 'Piatto a quattro giocatori sul flop. Hai il 7 alto senza progetti. Cosa fai?', [
          si('Check: devono foldare in tre, troppo difficile'),
          no('Bluff grosso: più gente c\'è, più soldi vinci'),
          no('Bluff piccolo: costa poco'),
        ], 'Con tanti avversari la probabilità che foldino tutti crolla. Si bluffa poco nei piatti affollati.'),
        gen('pot-odds', 'pot-odds'),
        scelta('fold-equity', 'Il tuo avversario folda il 30% delle volte alle puntate da metà piatto. Cosa conviene?', [
          no('Sì al bluff: il 30% è tanto'),
          si('No al bluff: a metà piatto servono il 33% di fold'),
        ], 'Metà piatto chiede il 33% di fold: il 30% è appena sotto, quindi il bluff perde un po\'.',
        { calcolo: { formula: 'fe', rischio: 1, piatto: 2, fold: 30, conviene: false } }),
      ],
    },
    {
      id: 'u10-l6', titolo: 'Sfida del Jack', tipo: 'sfida',
      schede: [],
      esercizi: [
        numero('fold-equity', 'Piatto 30bb, bluffi 20bb. Quanti fold servono?', 40, 2, '%',
          '20 ÷ (20 + 30) = 0.4: due terzi di piatto chiedono il 40% di fold.',
          { visuale: { numeri: [n('Piatto', '30bb'), n('Puntata', '20bb')] }, calcolo: { formula: 'fe', rischio: 20, piatto: 30 } }),
        numero('fold-equity', 'Il bluff da 10bb in un piatto da 10bb passa il 70% delle volte. Quanto guadagni in media a ogni bluff?', 4, 0.3, 'bb',
          'Vinci 10 sette volte su dieci (+7) e perdi 10 tre volte su dieci (−3): 7 − 3 = +4bb a bluff.',
          { visuale: { numeri: [n('Piatto', '10bb'), n('Puntata', '10bb'), n('Fold', '70%')] }, calcolo: { formula: 'ev-bluff', piatto: 10, puntata: 10, fold: 70 } }),
        numero('semi-bluff', 'Flop, piatto 10bb: vai all-in con 10bb e un progetto. Lui folda il 40%; se chiama vinci il 35% delle volte. Quanto vale in media la mossa?', 4.3, 0.3, 'bb',
          'Fold: 0.4 × 10 = 4. Call: 0.6 × (0.35 × 30 − 10) = 0.6 × 0.5 = 0.3. Totale circa +4.3bb.',
          { visuale: { numeri: [n('Piatto', '10bb'), n('All-in', '10bb'), n('Fold', '40%'), n('Equity se chiama', '35%')] },
            calcolo: { formula: 'ev-semibluff', piatto: 10, puntata: 10, fold: 40, equity: 35 } }),
        decisione('fold-equity', post({ strada: 'river', ruolo: 'aggressore', inPosizione: true }),
          'River, parli per ultimo: bluff, valore o check?',
          'Le mani migliori puntano per valore, quelle senza showdown value bluffano a volte, le medie fanno check. La misura decide quanti fold servono.'),
        decisione('semi-bluff', post({ strada: 'turn', ruolo: 'aggressore' }),
          'Turn da aggressore: la tua mano ha abbastanza outs o fold equity per continuare?',
          'Sul turn si continua volentieri con valore e progetti forti; le mani senza outs e senza showdown value tirano più spesso i remi in barca.'),
        scelta('quando-non-bluffare', 'Marco ha pagato flop e turn e non lascia mai una coppia. River: hai mancato il progetto. Che fai?', [
          no('Bluff grosso: così si spaventa'),
          si('Check e lasci il piatto'),
          no('Bluff piccolo: costa poco'),
        ], 'Contro chi non folda le coppie i bluff perdono, piccoli o grandi. Risparmia le fiches.'),
        scelta('fold-equity', 'Puntata da un terzo di piatto: Luca folda il 30%. Conviene bluffare?', [
          si('Sì: servono solo il 25% di fold'),
          no('No: servono il 33% di fold'),
        ], 'Un terzo di piatto: 1 ÷ (1 + 3) = 25%. Il 30% di Luca basta.',
        { calcolo: { formula: 'fe', rischio: 1, piatto: 3, fold: 30, conviene: true } }),
        gen('fold-equity', 'fold-equity'),
      ],
    },
  ],
  test: [
    numero('fold-equity', 'Piatto 10bb, bluffi 10bb. Quante volte su 100 deve foldare l\'avversario per andare in pari?', 50, 2, '%',
      '10 ÷ (10 + 10) = 50%.', { calcolo: { formula: 'fe', rischio: 10, piatto: 10 } }),
    vf('semi-bluff', 'Un semi-bluff è una puntata con una mano che adesso è dietro ma ha buone possibilità di migliorare.', true,
      'Esatto: fold equity adesso, equity dopo.'),
    scelta('fold-equity', 'Quale bluff deve funzionare più spesso per andare in pari?', [
      no('Un terzo di piatto'),
      no('Metà piatto'),
      si('Il doppio del piatto'),
    ], 'Più rischi, più spesso deve foldare: il doppio del piatto chiede due fold su tre.'),
  ],
};

// =================================================================================================
// Unità 11: valore e bluff
// =================================================================================================
const U11 = {
  id: 'u11', numero: 11, titolo: 'Valore e bluff',
  descrizione: 'Chi ti paga, quanto puntare, quanto difendere',
  colore: '#c0392b', icona: '⚖️', personaggio: 're',
  adesivo: 're-bilancia',
  lezioni: [
    {
      id: 'u11-l1', titolo: 'Puntare per valore', tipo: 'teoria',
      schede: [
        sc('regina', 'normale', 'Puntare per valore vuol dire puntare sperando di essere pagati da mani peggiori. La domanda giusta è una sola: chi mi paga?'),
        sc('regina', 'pensa', 'Con A♠K♦ su K♣9♥4♠ ti pagano K più deboli, 9, coppie medie, progetti. Punta: ci sono tante mani peggiori che chiamano.',
          { carte: ['As', 'Kd'], board: ['Kc', '9h', '4s'] }),
        sc('re', 'normale', 'Se invece le uniche mani che chiamano ti battono, e quelle peggiori foldano tutte, la puntata non è più per valore.'),
        sc('asso', 'felice', 'Una buona puntata per valore viene pagata da più mani peggiori che migliori. Facile, no?'),
      ],
      esercizi: [
        scelta('valore', 'Cosa vuol dire puntare per valore?', [
          no('Puntare per far foldare le mani migliori'),
          si('Puntare per farsi pagare da mani peggiori'),
          no('Puntare per vedere cosa fa l\'avversario'),
          no('Puntare sempre quando si ha una coppia'),
        ], 'Il valore viene da chi chiama con meno di te.'),
        scelta('valore', 'Hai A♠K♦ su K♣9♥4♠. Quale mano dell\'avversario ti paga e ti fa guadagnare?', [
          no('K♥9♣', 'Ti batte con la doppia coppia.'),
          si('Q♠9♠', 'Ha una coppia di 9: chiama ed è dietro.'),
          no('4♥4♦', 'Ha un tris: ti batte.'),
        ], 'La mano che chiama ed è dietro è quella che rende la puntata per valore.',
        { visuale: { carte: ['As', 'Kd'], board: ['Kc', '9h', '4s'] } }),
        vf('valore', 'Se chiamano solo mani migliori della tua, la puntata non è per valore.', true,
          'Ti pagano solo quando perdi: meglio check.'),
        scelta('valore', 'River: hai la scala massima. Il tuo avversario è uno che paga tanto. Cosa fai?', [
          si('Punti grosso: ti paga con molte mani peggiori'),
          no('Check: magari bluffa lui'),
          no('Punti piccolissimo per non spaventarlo'),
        ], 'Contro chi chiama tanto il valore si fa con puntate grosse.'),
        vf('valore', 'Con il punto massimo al river conviene sempre fare check per "nasconderlo".', false,
          'Chi fa check con la mano migliore lascia soldi sul tavolo: punta e fatti pagare.'),
        scelta('valore', 'Flop K♣9♥4♠, hai 5♠5♦. Perché una puntata qui non è un granché per valore?', [
          no('Perché i 5 sono una coppia troppo forte'),
          si('Perché pagano soprattutto mani che ti battono'),
          no('Perché sul flop non si punta mai'),
        ], 'Un K, un 9, un 4 o una coppia più alta chiamano; le mani peggiori della tua quasi sempre foldano.',
        { visuale: { carte: ['5s', '5d'], board: ['Kc', '9h', '4s'] } }),
      ],
    },
    {
      id: 'u11-l2', titolo: 'Range polarizzato o lineare', tipo: 'teoria',
      schede: [
        sc('re', 'normale', 'Quando punti non punti una mano sola: punti con un insieme di mani, il tuo range di puntata.'),
        sc('re', 'pensa', 'Range polarizzato: mani fortissime e bluff, niente in mezzo. Va con puntate grosse.',
          { numeri: [n('Polarizzato', 'nuts + bluff'), n('Misura', 'grossa')] }),
        sc('re', 'normale', 'Range lineare: mani forti e medie, che sperano di essere pagate da mani appena peggiori. Va con puntate piccole.',
          { numeri: [n('Lineare', 'forti + medie'), n('Misura', 'piccola')] }),
        sc('jack', 'felice', 'Al river, in un range polarizzato, quanti bluff metto? La quota giusta è puntata ÷ (piatto + 2 × puntata). Con una puntata da piatto, un bluff ogni tre puntate.'),
      ],
      esercizi: [
        scelta('polarizzato', 'Cosa c\'è in un range polarizzato?', [
          si('Mani fortissime e bluff'),
          no('Solo mani medie'),
          no('Tutte le coppie'),
          no('Solo i progetti'),
        ], 'Polarizzato = i due estremi: il meglio e il niente.'),
        scelta('polarizzato', 'Che misura usa di solito un range lineare?', [
          no('Overbet'),
          si('Puntate piccole'),
          no('All-in'),
        ], 'Le mani medie vogliono essere pagate da mani appena peggiori: serve una puntata che quelle mani possano chiamare.'),
        vf('polarizzato', 'Con un range polarizzato le puntate grosse funzionano bene.', true,
          'Le mani forti vogliono tante fiches, i bluff vogliono tanta pressione: la puntata grossa serve a entrambi.'),
        numero('bluff-quota', 'River, piatto 10bb, punti 10bb con un range polarizzato. Che parte delle tue puntate dovrebbero essere bluff?', 33, 2, '%',
          '10 ÷ (10 + 20) = 33%: così chi ti chiama va esattamente in pari con le mani da bluff catcher.',
          { visuale: { numeri: [n('Piatto', '10bb'), n('Puntata', '10bb')] }, calcolo: { formula: 'bluff-quota', piatto: 10, puntata: 10 } }),
        numero('bluff-quota', 'River, piatto 10bb, punti 5bb. Che parte delle tue puntate dovrebbero essere bluff?', 25, 2, '%',
          '5 ÷ (10 + 10) = 25%: con una puntata più piccola servono meno bluff.',
          { visuale: { numeri: [n('Piatto', '10bb'), n('Puntata', '5bb')] }, calcolo: { formula: 'bluff-quota', piatto: 10, puntata: 5 } }),
        vf('polarizzato', 'Più grande è la puntata al river, più bluff puoi metterci dentro.', true,
          'Una puntata più grossa offre un prezzo peggiore a chi chiama: puoi permetterti più bluff.'),
      ],
    },
    {
      id: 'u11-l3', titolo: 'Difesa minima e bluff catcher', tipo: 'teoria',
      schede: [
        sc('re', 'normale', 'Ora sei tu che subisci la puntata. Se folda troppo spesso, l\'avversario può bluffare con qualsiasi cosa e guadagnare.'),
        sc('re', 'pensa', 'La difesa minima (MDF) è la parte del range che devi continuare: piatto ÷ (piatto + puntata).',
          { numeri: [n('Piatto', '10bb'), n('Puntata', '5bb'), n('MDF', '67%')] }),
        sc('regina', 'normale', 'Un bluff catcher è una mano che batte solo i bluff: contro il valore perde sempre. È la mano tipica con cui si decide se difendere.'),
        sc('regina', 'pensa', 'La MDF è un punto di partenza contro chi gioca bilanciato. Contro chi non bluffa mai puoi foldare di più; contro chi bluffa troppo, chiami di più.'),
      ],
      esercizi: [
        numero('mdf', 'Piatto 10bb, l\'avversario punta 5bb. Quale parte del tuo range devi difendere almeno?', 67, 2, '%',
          '10 ÷ (10 + 5) = 0.67: almeno due mani su tre continuano.',
          { visuale: { numeri: [n('Piatto', '10bb'), n('Puntata', '5bb')] }, calcolo: { formula: 'mdf', piatto: 10, puntata: 5 } }),
        numero('mdf', 'Piatto 10bb, puntata da 10bb. Quanto devi difendere?', 50, 2, '%',
          '10 ÷ (10 + 10) = 50%.',
          { visuale: { numeri: [n('Piatto', '10bb'), n('Puntata', '10bb')] }, calcolo: { formula: 'mdf', piatto: 10, puntata: 10 } }),
        numero('mdf', 'Piatto 9bb, puntata piccola da 3bb. Quanto devi difendere?', 75, 2, '%',
          '9 ÷ (9 + 3) = 0.75: contro le puntate piccole si folda poco.',
          { visuale: { numeri: [n('Piatto', '9bb'), n('Puntata', '3bb')] }, calcolo: { formula: 'mdf', piatto: 9, puntata: 3 } }),
        scelta('bluff-catcher', 'Cos\'è un bluff catcher?', [
          no('Una mano che batte tutto'),
          si('Una mano che batte i bluff ma perde contro il valore'),
          no('Un progetto di colore'),
          no('Una mano che bluffa spesso'),
        ], 'Batte solo i bluff: per questo chiamare o no dipende da quanti bluff ha l\'avversario.'),
        vf('mdf', 'Contro un giocatore che non bluffa mai conviene difendere esattamente la MDF.', false,
          'La MDF serve contro chi può bluffare. Se non bluffa mai, il bluff catcher perde sempre: folda di più.'),
        numero('bluff-catcher', 'Piatto 10bb, ti puntano 10bb. Credi che bluffi il 40% delle volte. Quanto vale chiamare con un bluff catcher?', 2, 0.3, 'bb',
          'Vinci 20 il 40% delle volte (+8), perdi 10 il 60% (−6): +2bb. Il call guadagna.',
          { visuale: { numeri: [n('Piatto', '10bb'), n('Puntata', '10bb'), n('Bluff', '40%')] }, calcolo: { formula: 'ev-call', piatto: 10, puntata: 10, bluff: 40 } }),
      ],
    },
    {
      id: 'u11-l4', titolo: 'Valore e difesa al tavolo', tipo: 'pratica',
      schede: [],
      esercizi: [
        gen('mdf', 'mdf'),
        decisione('valore', post({ strada: 'river', ruolo: 'aggressore' }),
          'River: prima di puntare chiediti chi ti paga.',
          'Le mani che battono gran parte di quelle che chiamano puntano per valore; quelle che vengono pagate solo da mani migliori fanno check.'),
        decisione('bluff-catcher', post({ strada: 'river', ruolo: 'difensore' }),
          'River: se ti puntano, la tua mano batte solo i bluff? Quanti ne può avere?',
          'Contro una puntata al river si difende con abbastanza mani per non regalare bluff: le migliori fra i bluff catcher chiamano, le peggiori lasciano.'),
        scelta('bluff-catcher', 'Piatto 10bb, ti puntano 5bb. L\'avversario bluffa il 10% delle volte. Chiami con un bluff catcher?', [
          no('Sì: è una puntata piccola'),
          si('No: con così pochi bluff il call perde'),
        ], 'Vinci 15 il 10% (+1.5) e perdi 5 il 90% (−4.5): −3bb. Serve almeno il 25% di bluff.',
        { visuale: { numeri: [n('Piatto', '10bb'), n('Puntata', '5bb'), n('Bluff', '10%')] }, calcolo: { formula: 'ev-call', piatto: 10, puntata: 5, bluff: 10, conviene: false } }),
        scelta('bluff-catcher', 'Piatto 10bb, ti puntano 10bb. Questo avversario bluffa la metà delle volte. Chiami con un bluff catcher?', [
          si('Sì: vinci in media 5bb'),
          no('No: è troppo cara'),
        ], 'Vinci 20 il 50% (+10) e perdi 10 il 50% (−5): +5bb. Contro tanti bluff si chiama.',
        { calcolo: { formula: 'ev-call', piatto: 10, puntata: 10, bluff: 50, conviene: true } }),
        scelta('polarizzato', 'River: il tuo range di puntata è fatto di scale e di progetti mancati. Che misura scegli?', [
          si('Grossa: il range è polarizzato'),
          no('Piccola: così ti pagano tutti'),
        ], 'Nuts e bluff, niente in mezzo: le scale vogliono tante fiches e i bluff tanta pressione.'),
        gen('mdf', 'mdf'),
        decisione('valore', post({ strada: 'turn', ruolo: 'aggressore' }),
          'Turn: punti per valore, per protezione o come bluff? Oppure check?',
          'Sul turn il valore punta, i progetti spesso pure; le mani medie che non vengono pagate da peggio preferiscono check.'),
      ],
    },
    {
      id: 'u11-l5', titolo: 'Ripasso: valore e difesa', tipo: 'ripasso',
      schede: [],
      esercizi: [
        numero('mdf', 'Piatto 12bb, puntata da 8bb. Quanto devi difendere?', 60, 2, '%',
          '12 ÷ (12 + 8) = 60%.', { visuale: { numeri: [n('Piatto', '12bb'), n('Puntata', '8bb')] }, calcolo: { formula: 'mdf', piatto: 12, puntata: 8 } }),
        numero('fold-equity', 'Piatto 12bb, bluffi 8bb. Quanti fold servono?', 40, 2, '%',
          '8 ÷ (8 + 12) = 40%. Nota: fold necessari + MDF = 100%.', { calcolo: { formula: 'fe', rischio: 8, piatto: 12 } }),
        vf('mdf', 'MDF e fold necessari al bluff, con la stessa puntata, sommano sempre a 100%.', true,
          'Sono due facce della stessa moneta: se difendi meno della MDF, il bluff dell\'altro guadagna.'),
        scelta('valore', 'Quale mano punta per valore al river su A♥Q♦8♣5♠2♥?', [
          si('A♣J♣', 'Coppia d\'assi buona: ti pagano Q, 8 e assi peggiori.'),
          no('7♦6♦', 'Nessuna coppia: questa al massimo è un bluff.'),
          no('3♣3♦', 'Una coppia piccola: pagano solo mani migliori.'),
        ], 'Il valore è la mano che batte molte di quelle che chiamano.',
        { visuale: { board: ['Ah', 'Qd', '8c', '5s', '2h'] } }),
        gen('mdf', 'mdf'),
        gen('fold-equity', 'fold-equity'),
        scelta('polarizzato', 'Ti punto piccolo, un terzo di piatto. Che range ti aspetti?', [
          no('Solo nuts e bluff'),
          si('Tante mani, anche medie: un range lineare'),
        ], 'Le puntate piccole vanno spesso con range larghi e lineari.'),
      ],
    },
    {
      id: 'u11-l6', titolo: 'Sfida del Re', tipo: 'sfida',
      schede: [],
      esercizi: [
        numero('bluff-quota', 'River, piatto 20bb, punti 40bb (overbet). Quale quota delle tue puntate può essere bluff?', 40, 2, '%',
          '40 ÷ (20 + 80) = 40%: le overbet possono contenere molti bluff.',
          { visuale: { numeri: [n('Piatto', '20bb'), n('Puntata', '40bb')] }, calcolo: { formula: 'bluff-quota', piatto: 20, puntata: 40 } }),
        numero('mdf', 'Piatto 20bb, l\'avversario va all-in per 40bb. Quanto dovresti difendere?', 33, 2, '%',
          '20 ÷ (20 + 40) = 33%: contro le overbet la difesa minima scende.',
          { calcolo: { formula: 'mdf', piatto: 20, puntata: 40 } }),
        numero('bluff-catcher', 'Piatto 15bb, ti puntano 15bb. Credi che bluffi il 20%. Quanto vale il call?', -6, 0.5, 'bb',
          'Vinci 30 il 20% (+6), perdi 15 l\'80% (−12): −6bb. Fold.',
          { visuale: { numeri: [n('Piatto', '15bb'), n('Puntata', '15bb'), n('Bluff', '20%')] }, calcolo: { formula: 'ev-call', piatto: 15, puntata: 15, bluff: 20 } }),
        decisione('bluff-catcher', post({ strada: 'river', ruolo: 'difensore' }),
          'River: la tua mano è un bluff catcher? Chiami, foldi o rilanci?',
          'Si difende con le mani che battono i bluff e bloccano il valore; si folda con quelle che non battono nemmeno i bluff.'),
        decisione('valore', post({ strada: 'river', ruolo: 'aggressore', inPosizione: false }),
          'River, parli per primo: punti o lasci la parola?',
          'Il range che punta al river mescola mani forti e bluff; le mani medie fanno check e arrivano allo showdown.'),
        vf('bluff-catcher', 'Se l\'avversario bluffa più del giusto, i tuoi bluff catcher devono chiamare di più.', true,
          'Ogni bluff in più rende il call più redditizio.'),
        scelta('polarizzato', 'Perché in un range polarizzato al river non ci sono mani medie?', [
          si('Perché le mani medie preferiscono check: puntando le pagano solo mani migliori'),
          no('Perché le mani medie foldano sempre'),
          no('Perché non si possono puntare'),
        ], 'Con una puntata grossa una mano media fa foldare tutto ciò che batte e viene pagata da ciò che la batte.'),
        gen('mdf', 'mdf'),
      ],
    },
  ],
  test: [
    numero('mdf', 'Piatto 10bb, ti puntano 10bb. Quale parte del tuo range devi difendere almeno?', 50, 2, '%',
      '10 ÷ (10 + 10) = 50%.', { calcolo: { formula: 'mdf', piatto: 10, puntata: 10 } }),
    scelta('polarizzato', 'Un range polarizzato contiene…', [
      no('Mani medie'),
      si('Mani fortissime e bluff'),
      no('Solo progetti'),
    ], 'I due estremi, niente in mezzo.'),
    vf('bluff-catcher', 'Un bluff catcher batte le mani per valore dell\'avversario.', false,
      'Batte solo i bluff: contro il valore perde.'),
  ],
};

// =================================================================================================
// Unità 12: turn e river
// =================================================================================================
const U12 = {
  id: 'u12', numero: 12, titolo: 'Turn e river',
  descrizione: 'Secondo barrel, blocker, thin value, quando lasciare',
  colore: '#6c4bb4', icona: '🌊', personaggio: 'regina',
  adesivo: 'regina-tre-barili',
  lezioni: [
    {
      id: 'u12-l1', titolo: 'Il secondo barrel', tipo: 'teoria',
      schede: [
        sc('regina', 'normale', 'Hai puntato il flop e l\'avversario ha chiamato. Arriva il turn: punti ancora? Quella seconda puntata si chiama secondo barrel.'),
        sc('regina', 'pensa', 'Conta la carta del turn. Un asso o un re di solito aiuta chi ha rilanciato preflop: nel suo range ci sono più assi e re forti.',
          { board: ['8d', '5c', '2s', 'Ah'] }),
        sc('jack', 'normale', 'Una carta bassa che si collega al board, come un 6 su 8♦5♣2♠, aiuta di più chi ha difeso dal big blind: lui ha tante mani piccole e collegate.',
          { board: ['8d', '5c', '2s', '6h'] }),
        sc('regina', 'normale', 'Il secondo barrel si fa con il valore, con i progetti buoni e con i bluff che hanno qualcosa: outs o blocker. Senza niente, su una carta che aiuta lui, spesso ci si ferma.'),
      ],
      esercizi: [
        scelta('secondo-barrel', 'Hai aperto dal BTN, il BB ha chiamato. Flop 8♦5♣2♠: punti e lui chiama. Quale turn ti aiuta di più?', [
          si('A♥', 'Nel tuo range ci sono molti più assi forti che nel suo.'),
          no('6♥', 'Una carta bassa che collega: aiuta lui.'),
          no('4♣', 'Completa scale con mani piccole come 76, 63 e A3: buona per chi difende.'),
        ], 'Le carte alte favoriscono chi ha rilanciato preflop; quelle basse e collegate chi ha difeso.',
        { visuale: { board: ['8d', '5c', '2s'] } }),
        vf('secondo-barrel', 'Le carte basse che collegano il board aiutano di solito chi ha difeso dal big blind.', true,
          'Il BB difende con tanti connettori e mani basse: queste carte gli fanno scale e doppie coppie.'),
        scelta('secondo-barrel', 'Turn J♥8♥3♣2♦. Quale mano è un buon semi-bluff per il secondo barrel?', [
          no('K♣Q♣', 'Solo due carte alte: poche outs pulite.'),
          si('A♥5♥', 'Progetto al colore massimo e scala a incastro con il 4: tante outs.'),
          no('6♠4♠', 'Solo una scala a incastro: troppo poco.'),
        ], 'Il bluff migliore al turn è quello che può ancora vincere al river se viene chiamato.',
        { visuale: { board: ['Jh', '8h', '3c', '2d'] } }),
        vf('secondo-barrel', 'Se il turn aiuta il range dell\'avversario, conviene continuare a bluffare con tutte le mani.', false,
          'Su una carta che aiuta lui la fold equity scende: si continua con il valore e i progetti buoni, si lasciano le mani senza niente.'),
        scelta('secondo-barrel', 'Perché un asso al turn spesso aiuta chi ha rilanciato preflop?', [
          si('Perché ha nel range molti più assi forti'),
          no('Perché l\'asso è sempre una carta di picche'),
          no('Perché chi difende folda sempre gli assi'),
        ], 'Chi rilancia preflop ha AK, AQ, AJ e simili molto più spesso di chi chiama dal big blind.'),
        decisione('secondo-barrel', post({ strada: 'turn', ruolo: 'aggressore' }),
          'Turn: hai puntato il flop. Secondo barrel o check?',
          'Si continua con il valore, i progetti buoni e qualche bluff con outs; le mani medie e quelle senza niente spesso fanno check.'),
      ],
    },
    {
      id: 'u12-l2', titolo: 'I blocker', tipo: 'teoria',
      schede: [
        sc('jack', 'normale', 'Un blocker è una carta nella tua mano che toglie combinazioni all\'avversario. Se hai l\'A♠, lui non può averlo.'),
        sc('jack', 'pensa', 'River con tre picche sul board: con A♠Q♦ non hai niente, ma blocchi il colore all\'asso. Per lui diventa più difficile avere la mano che chiama tutto.',
          { carte: ['As', 'Qd'], board: ['Ks', '9s', '4d', '2c', '7s'] }),
        sc('re', 'normale', 'Le combinazioni: una coppia come AA ne ha 6. Se hai un asso in mano, ne restano solo 3.',
          { numeri: [n('AA', '6 combo'), n('AA con un tuo asso', '3 combo')] }),
        sc('regina', 'normale', 'Regola: quando bluffi vuoi bloccare le mani con cui lui chiama. Quando chiami vuoi bloccare il suo valore, non i suoi bluff.'),
      ],
      esercizi: [
        scelta('blocker', 'River K♠9♠4♦2♣7♠. Devi scegliere un bluff. Quale mano è la migliore?', [
          no('Q♦J♦', 'Nessuna carta importante: non blocca niente.'),
          si('A♠Q♦', 'Blocca il colore all\'asso, una delle mani con cui lui non folda mai.'),
          no('6♥5♥', 'Scala mancata, ma nessun blocker utile.'),
        ], 'A parità di forza, si bluffa con la mano che toglie all\'avversario le mani forti.',
        { visuale: { board: ['Ks', '9s', '4d', '2c', '7s'] } }),
        vf('blocker', 'Con l\'A♠ in mano e tre picche sul board (senza l\'asso), l\'avversario non può avere il colore all\'asso.', true,
          'Il colore all\'asso di picche richiede proprio quella carta: ce l\'hai tu.'),
        numero('blocker', 'Quante combinazioni di AA esistono in tutto?', 6, 0, 'combo',
          'Quattro assi, presi a due a due: 4 × 3 ÷ 2 = 6.', { calcolo: { formula: 'combo', mano: 'AA', morte: [] } }),
        numero('blocker', 'Hai l\'A♠ in mano. Quante combinazioni di AA può avere ancora l\'avversario?', 3, 0, 'combo',
          'Restano tre assi: 3 × 2 ÷ 2 = 3. Un solo asso dimezza le sue coppie d\'assi.',
          { visuale: { carte: ['As', '7d'] }, calcolo: { formula: 'combo', mano: 'AA', morte: ['As', '7d'] } }),
        numero('blocker', 'Hai A♠Q♦. Quante combinazioni di AK (di qualsiasi seme) può avere l\'avversario?', 12, 0, 'combo',
          'Normalmente sono 4 × 4 = 16. Con un asso in meno: 3 × 4 = 12.',
          { visuale: { carte: ['As', 'Qd'] }, calcolo: { formula: 'combo', mano: 'AK', morte: ['As', 'Qd'] } }),
        vf('blocker', 'Quando chiami, è meglio avere carte che bloccano i bluff dell\'avversario.', false,
          'Al contrario: se blocchi i suoi bluff gli restano più mani di valore. Quando chiami vuoi bloccare il valore.'),
        scelta('blocker', 'Quando bluffi, quali mani dell\'avversario vuoi bloccare?', [
          si('Quelle con cui chiama'),
          no('Quelle con cui folda'),
          no('Nessuna: i blocker non contano'),
        ], 'Se togli le mani che chiamano, restano più mani che foldano: il bluff passa più spesso.'),
      ],
    },
    {
      id: 'u12-l3', titolo: 'Thin value e quando lasciare', tipo: 'teoria',
      schede: [
        sc('regina', 'normale', 'Thin value è una puntata per valore "sottile": con una mano buona ma non fortissima, che batte di poco quelle che chiamano.'),
        sc('regina', 'pensa', 'Con Q♣9♣ su Q♦8♣5♥3♠2♣ una puntata piccola può farti pagare da donne peggiori, 8 e 5. Con una grossa pagherebbero solo le mani migliori.',
          { carte: ['Qc', '9c'], board: ['Qd', '8c', '5h', '3s', '2c'] }),
        sc('re', 'normale', 'Il conto è sempre lo stesso: fra le mani che ti pagano, sono di più quelle peggiori o quelle migliori della tua?'),
        sc('regina', 'triste', 'Lasciare fa parte del gioco. Hai bluffato flop e turn, al river non hai niente e lui non molla: a volte il check è la scelta giusta.'),
        sc('re', 'pensa', 'Le fiches già nel piatto non sono più tue. Conta solo cosa guadagni da qui in avanti.'),
      ],
      esercizi: [
        scelta('thin-value', 'River Q♦8♣5♥3♠2♣, hai Q♣9♣. L\'avversario fa check. Quale idea è più sensata?', [
          si('Una puntata piccola: pagano donne peggiori, 8 e 5'),
          no('All-in: così vinci di più'),
          no('Puntata enorme per farlo foldare'),
        ], 'Una buona coppia non massima vuole essere pagata da mani appena peggiori: la puntata piccola le tiene dentro.',
        { visuale: { carte: ['Qc', '9c'], board: ['Qd', '8c', '5h', '3s', '2c'] } }),
        vf('thin-value', 'Una puntata per valore sottile di solito funziona meglio se è piccola.', true,
          'Le mani appena peggiori della tua chiamano una puntata piccola, ma foldano contro una grossa.'),
        vf('lasciare', 'Le fiches che hai già messo nel piatto sono un buon motivo per continuare a puntare.', false,
          'Quelle fiches sono già andate: conta solo se la prossima puntata guadagna.'),
        scelta('lasciare', 'Hai bluffato flop e turn con un progetto. River mancato. L\'avversario ha chiamato due volte e non lascia mai una coppia. Cosa fai?', [
          no('Terzo barrel: ormai sei dentro'),
          si('Check e lasci il piatto'),
          no('Puntata piccola per vedere'),
        ], 'Contro chi non molla le coppie il terzo bluff perde. Le puntate di prima non cambiano il conto.'),
        scelta('thin-value', 'Quale è un buon motivo per una puntata di thin value?', [
          si('L\'avversario chiama spesso con mani peggiori della tua'),
          no('Vuoi far foldare le mani migliori'),
          no('Hai già puntato flop e turn'),
        ], 'Il thin value guadagna solo se pagano mani peggiori.'),
        vf('thin-value', 'Contro un avversario che chiama poco, le puntate di thin value rendono di più.', false,
          'Se chiama poco, paga quasi solo con mani migliori: il thin value funziona contro chi chiama tanto.'),
      ],
    },
    {
      id: 'u12-l4', titolo: 'Turn e river al tavolo', tipo: 'pratica',
      schede: [],
      esercizi: [
        decisione('secondo-barrel', post({ strada: 'turn', ruolo: 'aggressore' }),
          'Turn: hai puntato il flop. Pensa a chi aiuta questa carta.',
          'Su carte che aiutano il tuo range si punta di più; su carte che aiutano chi difende si fa più check e si continua soprattutto con valore e progetti.'),
        decisione('secondo-barrel', post({ strada: 'turn', ruolo: 'difensore' }),
          'Turn: hai difeso il flop. Il turn ti ha aiutato?',
          'Chi difende continua con le coppie buone e i progetti, e lascia le mani che non hanno più outs né showdown value.'),
        scelta('blocker', 'River A♦J♥7♥4♥2♣. Devi bluffare con una di queste. Quale?', [
          si('K♥Q♠', 'Il K♥ blocca colori forti, come K♥X♥, con cui lui non folda.'),
          no('Q♠T♠', 'Nessun blocker utile per questo board.'),
          no('6♣5♣', 'Nessun blocker utile per questo board.'),
        ], 'Con tre cuori sul board, avere una cuore alta toglie all\'avversario alcuni colori forti.',
        { visuale: { board: ['Ad', 'Jh', '7h', '4h', '2c'] } }),
        decisione('thin-value', post({ strada: 'river', ruolo: 'aggressore' }),
          'River: punti per valore anche con una mano media?',
          'Il thin value funziona se le mani che pagano sono più spesso peggiori; altrimenti il check porta la mano allo showdown senza rischi.'),
        gen('mdf', 'mdf'),
        decisione('lasciare', post({ strada: 'river', ruolo: 'difensore' }),
          'River: l\'avversario ha puntato tre volte o ti chiede una decisione. Chiami o lasci?',
          'Si chiama con abbastanza bluff catcher da non regalare bluff; le mani più deboli lasciano, anche se hai già messo tanto nel piatto.'),
        gen('fold-equity', 'fold-equity'),
      ],
    },
    {
      id: 'u12-l5', titolo: 'Ripasso: turn e river', tipo: 'ripasso',
      schede: [],
      esercizi: [
        vf('secondo-barrel', 'Un re al turn di solito aiuta chi ha rilanciato preflop più di chi ha difeso dal big blind.', true,
          'Chi rilancia preflop ha più KK, AK, KQ forti.'),
        numero('blocker', 'Hai K♠K♦. Quante combinazioni di KK può avere l\'avversario?', 1, 0, 'combo',
          'Restano solo K♥ e K♣: una combinazione.',
          { visuale: { carte: ['Ks', 'Kd'] }, calcolo: { formula: 'combo', mano: 'KK', morte: ['Ks', 'Kd'] } }),
        numero('mdf', 'River, piatto 18bb, puntata 9bb. Quanto devi difendere?', 67, 2, '%',
          '18 ÷ (18 + 9) = 67%.', { calcolo: { formula: 'mdf', piatto: 18, puntata: 9 } }),
        scelta('thin-value', 'Quale puntata è più adatta al thin value?', [
          no('Overbet'),
          si('Un terzo di piatto'),
          no('All-in'),
        ], 'Una puntata piccola fa chiamare le mani appena peggiori.'),
        gen('fold-equity', 'fold-equity'),
        scelta('lasciare', 'Cosa conta per decidere se fare il terzo barrel?', [
          no('Quanto hai già puntato'),
          si('Quante volte folderà adesso, rispetto a quanto rischi'),
          no('Se hai bluffato anche la mano prima'),
        ], 'Il passato è nel piatto: decide solo il conto da qui in avanti.'),
        gen('pot-odds', 'pot-odds'),
      ],
    },
    {
      id: 'u12-l6', titolo: 'Sfida del river', tipo: 'sfida',
      schede: [],
      esercizi: [
        numero('blocker', 'Hai A♠K♠. Quante combinazioni di AK può avere l\'avversario?', 9, 0, 'combo',
          '3 assi × 3 re rimasti = 9 combinazioni.',
          { visuale: { carte: ['As', 'Ks'] }, calcolo: { formula: 'combo', mano: 'AK', morte: ['As', 'Ks'] } }),
        numero('bluff-quota', 'River, piatto 12bb, punti 6bb. Quale quota delle tue puntate dovrebbero essere bluff?', 25, 2, '%',
          '6 ÷ (12 + 12) = 25%.', { calcolo: { formula: 'bluff-quota', piatto: 12, puntata: 6 } }),
        decisione('secondo-barrel', post({ strada: 'turn', ruolo: 'aggressore' }),
          'Turn da aggressore: barrel o check?',
          'Valore e progetti forti continuano; le mani senza niente continuano solo se la carta aiuta il tuo range o hanno blocker buoni.'),
        decisione('thin-value', post({ strada: 'river', ruolo: 'aggressore' }),
          'River: valore, thin value, bluff o check?',
          'Le mani migliori puntano, quelle medie scelgono fra thin value e check, quelle senza niente bluffano solo una parte delle volte.'),
        decisione('lasciare', post({ strada: 'river', ruolo: 'difensore', tipoPiatto: '3bet' }),
          'Piatto 3bet, river da difensore: in mezzo ci sono già tante fiche. Che fai?',
          'Contro una puntata si difende con le mani migliori fra i bluff catcher; le altre lasciano, anche se il piatto è grande.'),
        scelta('blocker', 'River 9♣8♣3♦2♠K♣, ti puntano forte. Hai due bluff catcher: quale chiama meglio?', [
          si('K♥T♣', 'Il T♣ toglie all\'avversario alcuni colori, cioè parte del suo valore.'),
          no('K♦T♦', 'Stessa forza, ma non blocca nessun colore.'),
        ], 'Quando chiami vuoi bloccare il valore dell\'avversario: qui i colori di fiori.',
        { visuale: { board: ['9c', '8c', '3d', '2s', 'Kc'] } }),
        vf('thin-value', 'Il thin value è una puntata per valore con una mano che batte di poco le mani che chiamano.', true,
          'Esatto: valore sì, ma con un margine stretto.'),
        gen('mdf', 'mdf'),
      ],
    },
  ],
  test: [
    scelta('blocker', 'Quando bluffi al river, cosa vuoi bloccare?', [
      si('Le mani con cui l\'avversario chiama'),
      no('Le mani con cui l\'avversario folda'),
    ], 'Meno mani che chiamano, più fold.'),
    numero('blocker', 'Hai l\'A♥ in mano. Quante combinazioni di AA restano all\'avversario?', 3, 0, 'combo',
      'Tre assi rimasti: 3 combinazioni.', { calcolo: { formula: 'combo', mano: 'AA', morte: ['Ah'] } }),
    vf('secondo-barrel', 'Una carta bassa che collega il board aiuta di solito chi ha rilanciato preflop.', false,
      'Aiuta di più chi ha difeso dal big blind, che ha tante mani basse e collegate.'),
    vf('lasciare', 'Le fiches già messe nel piatto devono convincerti a continuare.', false,
      'Conta solo il conto da qui in avanti.'),
  ],
};

// =================================================================================================
// Unità 13: stack e SPR
// =================================================================================================
const U13 = {
  id: 'u13', numero: 13, titolo: 'Stack e SPR',
  descrizione: 'Quanto c\'è dietro: SPR, impegno, stack corti',
  colore: '#d68910', icona: '🪙', personaggio: 're',
  adesivo: 're-torre-fiches',
  lezioni: [
    {
      id: 'u13-l1', titolo: 'Lo SPR', tipo: 'teoria',
      schede: [
        sc('re', 'normale', 'SPR vuol dire stack-to-pot ratio: lo stack effettivo diviso il piatto, all\'inizio del flop.'),
        sc('re', 'pensa', 'Piatto di 10bb al flop, ti restano 40bb: SPR = 40 ÷ 10 = 4.',
          { numeri: [n('Stack', '40bb'), n('Piatto', '10bb'), n('SPR', '4')] }),
        sc('regina', 'normale', 'Lo stack effettivo è il più piccolo fra il tuo e quello dell\'avversario: più di così non puoi vincere né perdere contro di lui.'),
        sc('re', 'normale', 'SPR basso, sotto 3 o 4: una coppia buona spesso basta per mettere tutto. SPR alto, oltre 10: per andare all-in servono mani molto forti.'),
      ],
      esercizi: [
        numero('spr', 'Piatto 10bb al flop, stack effettivo 40bb. Quanto vale lo SPR?', 4, 0.2, '',
          '40 ÷ 10 = 4.', { visuale: { numeri: [n('Piatto', '10bb'), n('Stack', '40bb')] }, calcolo: { formula: 'spr', stack: 40, piatto: 10 } }),
        scelta('spr', 'Tu hai 120bb, l\'avversario 60bb. Qual è lo stack effettivo?', [
          si('60bb'),
          no('120bb'),
          no('180bb'),
          no('90bb'),
        ], 'Conta il più piccolo: lui non può perdere più di 60bb, e tu non puoi vincerne di più.'),
        numero('spr', 'Stack 100bb. Il BTN apre a 2.5bb e il BB chiama (lo SB folda). Quanto vale lo SPR al flop?', 17.7, 0.5, '',
          'Piatto: 2.5 + 2.5 + 0.5 dello SB = 5.5bb. Stack: 100 − 2.5 = 97.5bb. 97.5 ÷ 5.5 ≈ 17.7.',
          { visuale: { numeri: [n('Stack', '100bb'), n('Apertura', '2.5bb')] }, calcolo: { formula: 'spr', stack: 97.5, piatto: 5.5 } }),
        numero('spr', 'Stack 100bb. Il CO apre a 2.5bb, il BTN fa 3bet a 7.5bb, il CO chiama. Quanto vale lo SPR al flop?', 5.6, 0.3, '',
          'Piatto: 7.5 + 7.5 + 1.5 dei bui = 16.5bb. Stack: 100 − 7.5 = 92.5bb. 92.5 ÷ 16.5 ≈ 5.6.',
          { visuale: { numeri: [n('Stack', '100bb'), n('3bet', '7.5bb')] }, calcolo: { formula: 'spr', stack: 92.5, piatto: 16.5 } }),
        vf('spr', 'Con SPR 2 e coppia massima, di solito non si folda più.', true,
          'Con così poco dietro, la coppia massima vale abbastanza da mettere tutto.'),
        vf('spr', 'Nei piatti 3bet lo SPR è più basso che nei piatti con un solo rilancio.', true,
          'Il piatto è più grande e lo stack dietro più piccolo: lo SPR scende.'),
        gen('spr', 'spr'),
      ],
    },
    {
      id: 'u13-l2', titolo: 'Impegnati nel piatto', tipo: 'teoria',
      schede: [
        sc('re', 'normale', 'Quando nel piatto c\'è già tanto rispetto a quello che ti resta, foldare diventa caro: il prezzo per chiamare è ottimo.'),
        sc('re', 'pensa', 'Piatto 30bb, l\'avversario va all-in con gli ultimi 10bb. Chiami 10 per vincerne 40: ti basta il 20% di equity.',
          { numeri: [n('Piatto', '30bb'), n('All-in', '10bb'), n('Equity che serve', '20%')] }),
        sc('regina', 'normale', 'Per questo con poco stack si decide prima: se metti dentro un terzo del tuo stack, spesso tanto vale metterlo tutto.'),
        sc('jack', 'felice', 'Con stack corti l\'all-in è un\'arma semplice: sfrutta la fold equity subito e non lascia all\'avversario altre strade per giocarti contro.'),
      ],
      esercizi: [
        numero('impegno', 'Piatto 30bb, l\'avversario va all-in con 10bb. Che equity ti serve per chiamare?', 20, 2, '%',
          '10 ÷ (30 + 10 + 10) = 20%.',
          { visuale: { numeri: [n('Piatto', '30bb'), n('All-in', '10bb')] }, calcolo: { formula: 'pot-odds', piatto: 30, puntata: 10 } }),
        scelta('impegno', 'Piatto 20bb, l\'avversario va all-in con 20bb. Contro le sue mani la tua coppia vince il 45% delle volte. Che fai?', [
          si('Call: mi basta il 33%'),
          no('Fold: perdo più di metà delle volte', 'È vero, ma quando vinci prendi 40bb pagandone 20.'),
        ], '20 ÷ (20 + 20 + 20) = 33%. Puoi essere sfavorito e avere lo stesso un call che guadagna.',
        { visuale: { numeri: [n('Piatto', '20bb'), n('All-in', '20bb')] } }),
        vf('impegno', 'Le fiches nel piatto non sono più tue, ma rendono più conveniente chiamare.', true,
          'Non vanno "difese", ma fanno parte della vincita: più è grande il piatto, migliore il prezzo.'),
        scelta('impegno', 'Stack effettivo 20bb, piatto al flop 10bb. Hai coppia massima. Che piano ha senso?', [
          si('Puntare e, se rilanciano, mettere tutto'),
          no('Check, e fold se punta'),
          no('Puntata minima e fold al rilancio'),
        ], 'SPR 2: la coppia massima è abbastanza forte e il prezzo per chiamare un rilancio sarà ottimo.',
        { calcolo: { formula: 'spr', stack: 20, piatto: 10, valore: 2 } }),
        scelta('impegno', 'SPR 15. Sul turn l\'avversario va all-in. Hai coppia massima con kicker medio. Cosa pensi?', [
          no('Chiamo sempre: coppia massima'),
          si('Con SPR alto gli all-in arrivano da mani forti: la mia coppia vale poco'),
          no('Rilancio'),
        ], 'Con tanto stack dietro, chi mette tutto ha spesso mani migliori di una coppia.'),
        vf('impegno', 'Con stack profondi una coppia massima vale più che con stack corti.', false,
          'Vale di meno: con tanto stack in gioco le mani migliori (doppie coppie, tris, scale) contano di più.'),
      ],
    },
    {
      id: 'u13-l3', titolo: 'Preflop a 40bb', tipo: 'teoria',
      schede: [
        sc('regina', 'normale', 'L\'app ha i range per 40, 60, 100 e 150bb. Con stack diversi cambiano le misure e le mani da giocare.'),
        sc('re', 'pensa', 'A 40bb si apre più piccolo, a 2.1bb invece di 2.5bb. E dopo una 3bet, il rilancio successivo è direttamente all-in.',
          { numeri: [n('Apertura a 40bb', '2.1bb'), n('Apertura a 100bb', '2.5bb'), n('4bet a 40bb', 'all-in')] }),
        sc('jack', 'normale', 'Le mani che vivono di scale e colori, come i connettori dello stesso seme, perdono valore: c\'è meno da vincere quando chiudi il punto.',
          { carte: ['7s', '6s'] }),
        sc('regina', 'pensa', 'Contro un all-in servono mani più forti: K♠J♠, che a 100bb chiama una 4bet, a 40bb contro l\'all-in si folda.',
          { carte: ['Ks', 'Js'] }),
      ],
      esercizi: [
        scelta('stack-corti', 'A 40bb, a quanto apre l\'app (fuori dallo small blind)?', [
          si('2.1bb'),
          no('2.5bb'),
          no('3bb'),
          no('4bb'),
        ], 'Con stack corti si apre un po\' più piccolo: si rischia meno e si lascia più spazio dietro.'),
        vf('stack-corti', 'A 40bb, dopo una 3bet, il rilancio successivo nell\'app è all-in.', true,
          'Con 40bb una 4bet normale lascerebbe pochissimo dietro: si va direttamente all-in.'),
        decisione('stack-corti', pre('vs4bet', 'BTN', 'CO', 'KJs', 40, ['Ks', 'Js']),
          'Stack 40bb: hai fatto 3bet e il CO va all-in. Con K♠J♠?',
          'Contro un all-in la tua mano deve battere il suo range: K-J dello stesso seme è dietro a quasi tutte le mani che vanno all-in. A 40bb si folda.'),
        decisione('stack-corti', pre('vs4bet', 'BTN', 'CO', 'TT', 40),
          'Stack 40bb: hai fatto 3bet e il CO va all-in. Con una coppia di dieci?',
          'Le coppie alte hanno abbastanza equity contro un range di all-in, e il prezzo è buono: si chiama.'),
        decisione('stack-corti', pre('vsOpen', 'BTN', 'CO', '76s', 40),
          'Stack 40bb: il CO apre. Sei al BTN con 7-6 dello stesso seme.',
          'I connettori vivono di scale e colori pagati tanto: con stack corti c\'è poco da vincere e si folda. A 100bb invece si giocano spesso.'),
        scelta('stack-corti', 'Perché a 40bb il BB difende più mani contro il BTN che a 100bb?', [
          si('L\'apertura è più piccola: il prezzo per chiamare è migliore'),
          no('Il BB è in posizione'),
          no('A 40bb tutti bluffano sempre'),
        ], 'Contro un\'apertura a 2.1bb il BB paga poco per vedere il flop: nell\'app chiama con quasi il 70% delle mani, contro poco più del 40% a 100bb.'),
      ],
    },
    {
      id: 'u13-l4', titolo: 'Stack corti al tavolo', tipo: 'pratica',
      schede: [],
      esercizi: [
        gen('spr', 'spr'),
        decisione('stack-corti', pre('vs3bet', 'CO', 'BTN', 'A5s', 40, ['As', '5s']),
          'Stack 40bb: hai aperto dal CO e il BTN fa 3bet. Hai A♠5♠.',
          'Qui il solver va spesso all-in: l\'asso toglie all\'avversario AA e AK, e quando viene chiamato la mano ha ancora delle possibilità.'),
        decisione('stack-corti', pre('vs3bet', 'BTN', 'BB', 'TT', 40),
          'Stack 40bb: hai aperto dal BTN e il BB fa 3bet. Hai una coppia di dieci.',
          'A 40bb le coppie alte vanno all-in contro la 3bet: sono forti, hanno fold equity e non temono le carte dopo.'),
        decisione('spr', post({ strada: 'flop', ruolo: 'aggressore', stack: 40 }),
          'Stack 40bb, flop da aggressore. Lo SPR è basso: come cambia il tuo piano?',
          'Con SPR basso le mani buone puntano per mettere tutto entro il river; i bluff hanno meno spazio perché l\'avversario è più vicino all\'impegno.'),
        decisione('spr', post({ strada: 'flop', ruolo: 'difensore', stack: 40 }),
          'Stack 40bb, flop da difensore. Quanto vale la tua mano con poco stack dietro?',
          'Con SPR basso le coppie buone sono già mani da stack; i progetti deboli valgono meno, perché c\'è poco da vincere quando chiudono.'),
        decisione('stack-corti', pre('vsOpen', 'BB', 'BTN', 'A2s', 40, ['Ad', '2d']),
          'Stack 40bb: il BTN apre a 2.1bb. Sei al BB con A♦2♦.',
          'L\'apertura costa poco e la mano ha l\'asso e il colore possibile: si difende con un call.'),
        scelta('impegno', 'Stack 40bb, piatto 3bet al flop: piatto 12.5bb, ti restano 34.5bb. Hai una coppia più alta del board. Cosa fai?', [
          si('Punti e sei pronto a mettere tutto'),
          no('Check e fold a una puntata'),
        ], 'SPR circa 2.8: una overpair è una mano da all-in.',
        { calcolo: { formula: 'spr', stack: 34.5, piatto: 12.5, valore: 2.76 } }),
      ],
    },
    {
      id: 'u13-l5', titolo: 'Ripasso: stack', tipo: 'ripasso',
      schede: [],
      esercizi: [
        scelta('spr', 'Il BTN apre e il BB chiama. In quale partita lo SPR al flop è più basso?', [
          si('Con 40bb di stack'),
          no('Con 100bb di stack'),
          no('Con 150bb di stack'),
        ], 'Il piatto è quasi lo stesso, ma dietro resta molto meno: circa 8 a 40bb, quasi 18 a 100bb, 27 a 150bb.'),
        gen('spr', 'spr'),
        numero('impegno', 'Piatto 25bb, l\'avversario va all-in con 5bb. Che equity ti serve?', 14, 2, '%',
          '5 ÷ (25 + 5 + 5) = 14%: quasi qualsiasi mano chiama.',
          { calcolo: { formula: 'pot-odds', piatto: 25, puntata: 5 } }),
        vf('spr', 'Lo stack effettivo è il più grande fra i due stack.', false, 'È il più piccolo.'),
        gen('fold-equity', 'fold-equity'),
        decisione('stack-corti', pre('vs4bet', 'BTN', 'CO', 'AKo', 40),
          'Stack 40bb: hai fatto 3bet e il CO va all-in. Hai A-K.',
          'AK è fra le mani migliori contro un range di all-in: si chiama.'),
        gen('mdf', 'mdf'),
      ],
    },
    {
      id: 'u13-l6', titolo: 'Sfida delle fiches', tipo: 'sfida',
      schede: [],
      esercizi: [
        numero('spr', 'Stack 40bb. Il CO apre a 2.1bb, il BTN fa 3bet a 5.5bb, il CO chiama. Quanto vale lo SPR al flop?', 2.8, 0.2, '',
          'Piatto: 5.5 + 5.5 + 1.5 = 12.5bb. Stack: 40 − 5.5 = 34.5bb. 34.5 ÷ 12.5 ≈ 2.8.',
          { calcolo: { formula: 'spr', stack: 34.5, piatto: 12.5 } }),
        numero('spr', 'Stack 150bb. Il BTN apre a 2.5bb, il BB chiama. Quanto vale lo SPR al flop?', 26.8, 0.5, '',
          'Piatto 5.5bb, stack 147.5bb: 147.5 ÷ 5.5 ≈ 26.8. Con stack così profondi servono mani fortissime per mettere tutto.',
          { calcolo: { formula: 'spr', stack: 147.5, piatto: 5.5 } }),
        decisione('stack-corti', pre('vs3bet', 'CO', 'BTN', 'KQo', 40),
          'Stack 40bb: hai aperto dal CO a 2.1bb e il BTN fa 3bet a 5.5bb. Hai K-Q di semi diversi.',
          'La 3bet è piccola: paghi 3.4bb per un piatto di 9.1bb, ti serve circa il 27%. Con due carte alte si chiama.'),
        decisione('spr', post({ strada: 'turn', ruolo: 'aggressore', stack: 40 }),
          'Stack 40bb, turn: quanto stack resta rispetto al piatto?',
          'Sul turn con stack corti spesso resta circa un piatto: le mani forti mettono tutto, le altre scelgono se fermarsi.'),
        decisione('spr', post({ strada: 'flop', ruolo: 'aggressore', stack: 150 }),
          'Stack 150bb, flop: con tanto stack dietro, quanto vale una coppia?',
          'Con SPR alto le coppie singole fanno piatti piccoli; si gioca grosso con le mani molto forti e i progetti migliori.'),
        scelta('impegno', 'Stack 25bb al flop, piatto 15bb. Punti 8bb e l\'avversario va all-in. Ti mancano 17bb da mettere. Che equity ti serve?', [
          si('Circa il 26%'),
          no('Circa il 45%'),
          no('Circa il 60%'),
        ], 'Il piatto è 15 + 8 + 25 = 48bb, chiami 17: 17 ÷ (48 + 17) ≈ 26%. Con un terzo dello stack già dentro, si chiama largo.',
        { calcolo: { formula: 'chiamata', piatto: 48, chiamata: 17, valore: 26.15 } }),
        vf('stack-corti', 'Con stack corti i connettori dello stesso seme guadagnano valore.', false,
          'Ne perdono: c\'è meno stack da vincere quando chiudi scale e colori.'),
        gen('spr', 'spr'),
      ],
    },
  ],
  test: [
    numero('spr', 'Piatto 8bb al flop, stack effettivo 48bb. Quanto vale lo SPR?', 6, 0.2, '',
      '48 ÷ 8 = 6.', { calcolo: { formula: 'spr', stack: 48, piatto: 8 } }),
    vf('spr', 'Con SPR basso una coppia buona spesso basta per andare all-in.', true, 'Con poco stack dietro, il valore della coppia è sufficiente.'),
    scelta('stack-corti', 'A 40bb, nell\'app, cosa succede dopo una 3bet?', [
      si('Il rilancio successivo è all-in'),
      no('Si fa una 4bet piccola'),
      no('Non si può più rilanciare'),
    ], 'A 40bb la 4bet è direttamente all-in.'),
  ],
};

// =================================================================================================
// Unità 14: piatti a più giocatori
// =================================================================================================
const TAVOLO_A_TRE = {
  heroPos: 'BTN', pot: 8,
  posti: [
    { pos: 'UTG', stato: 'fold' }, { pos: 'HJ', stato: 'fold' }, { pos: 'CO', stato: 'attivo' },
    { pos: 'BTN', stato: 'hero' }, { pos: 'SB', stato: 'fold' }, { pos: 'BB', stato: 'attivo' },
  ],
};

const U14 = {
  id: 'u14', numero: 14, titolo: 'Piatti a più giocatori',
  descrizione: 'In tre o più: meno bluff, valore più forte, difesa divisa',
  colore: '#1f7a8c', icona: '👥', personaggio: 'regina',
  adesivo: 'regina-tavolo-pieno',
  lezioni: [
    {
      id: 'u14-l1', titolo: 'Più giocatori, meno bluff', tipo: 'teoria',
      schede: [
        sc('regina', 'normale', 'Quando nel piatto siete in tre o più cambia tutto: è molto più probabile che qualcuno abbia una mano forte.',
          { tavolo: TAVOLO_A_TRE }),
        sc('re', 'pensa', 'Se ognuno dei due avversari folda il 50% delle volte, foldano tutti e due solo il 25%: 0.5 × 0.5.',
          { numeri: [n('Fold del primo', '50%'), n('Fold del secondo', '50%'), n('Foldano entrambi', '25%')] }),
        sc('jack', 'triste', 'Quindi i miei bluff funzionano meno. In multiway si bluffa poco, e soprattutto con mani che hanno outs.'),
        sc('regina', 'normale', 'Anche le puntate per valore cambiano: si punta meno spesso e con mani più forti, perché qualcuno che ti batte c\'è più spesso.'),
      ],
      esercizi: [
        numero('multiway', 'Due avversari, ognuno folda il 50% delle volte. Quante volte su 100 foldano tutti e due?', 25, 2, '%',
          '0.5 × 0.5 = 0.25: un bluff passa una volta su quattro.',
          { calcolo: { formula: 'fold-tutti', fold: [50, 50] } }),
        numero('multiway', 'Due avversari, ognuno folda il 60%. Quante volte su 100 foldano tutti e due?', 36, 2, '%',
          '0.6 × 0.6 = 0.36.', { calcolo: { formula: 'fold-tutti', fold: [60, 60] } }),
        vf('multiway', 'In un piatto a tre si dovrebbe fare c-bet spesso come in un piatto heads-up.', false,
          'Con due avversari è più facile che uno dei due abbia preso qualcosa: la c-bet si fa meno spesso.'),
        scelta('multiway', 'Piatto a tre sul flop. Con quale mano preferisci bluffare?', [
          no('Aria pura, senza outs', 'Se chiama anche uno solo, hai perso.'),
          si('Un progetto di colore all\'asso', 'Se ti chiamano, hai ancora tante outs.'),
          no('Una coppia media', 'Ha valore allo showdown: meglio check.'),
        ], 'In multiway i bluff devono avere un piano B: le outs.'),
        scelta('multiway', 'Punti metà piatto contro due avversari: servono il 33% di fold in tutto. Ognuno folda il 60%. Il bluff conviene?', [
          si('Sì: foldano insieme il 36% delle volte'),
          no('No: con due avversari non si bluffa mai'),
        ], '0.6 × 0.6 = 36%, appena più del 33% che serve: il bluff guadagna, ma di poco.',
        { calcolo: { formula: 'fold-tutti', fold: [60, 60], rischio: 1, piatto: 2, conviene: true } }),
        vf('multiway', 'Con più avversari, la probabilità che almeno uno abbia una mano forte sale.', true,
          'Ogni giocatore in più è un range in più che può contenere mani forti.'),
        decisione('multiway', mw({ strada: 'flop', ruolo: 'aggressore', tipoPiatto: 'singolo' }, false),
          'Hai aperto e ti hanno chiamato in due. Sul flop nessuno ha puntato: fai c-bet?',
          'In un piatto a tre la c-bet si fa più di rado che heads-up: perché un bluff passi devono foldare tutti e due, e uno dei due ha preso qualcosa più spesso. Puntano volentieri le mani forti e i progetti con outs; con l\'aria spesso è meglio il check.'),
      ],
    },
    {
      id: 'u14-l2', titolo: 'La difesa si divide', tipo: 'teoria',
      schede: [
        sc('re', 'normale', 'Heads-up, contro una puntata devi difendere da solo la MDF. In tre, quel lavoro lo dividete in due.'),
        sc('re', 'pensa', 'Al bluff basta che uno di voi chiami. Se il bluff da piatto deve foldare tutti e due la metà delle volte, ognuno può foldare fino a circa il 71%.',
          { numeri: [n('Fold che servono', '50%'), n('Fold di ciascuno', '71%'), n('Perché', '0.71 × 0.71 ≈ 0.5')] }),
        sc('regina', 'pensa', 'Occhio a chi parla dopo di te: se chiami e dietro c\'è ancora qualcuno, puoi restare in mezzo a un rilancio. Chi sta in mezzo lascia più mani deboli.'),
        sc('asso', 'felice', 'In breve: meno bluff, valore più forte, e la difesa si fa in squadra!'),
      ],
      esercizi: [
        vf('difesa-divisa', 'In un piatto a tre ognuno deve difendere da solo tutta la MDF.', false,
          'Al bluff basta un call: la difesa si divide e ognuno può foldare un po\' di più.'),
        numero('difesa-divisa', 'Piatto 10bb, punti 10bb contro due avversari: il bluff va in pari se foldano tutti e due il 50% delle volte. Se ognuno folda allo stesso modo, quanto può foldare al massimo ciascuno?', 71, 2, '%',
          'Serve x × x = 0.5, quindi x ≈ 0.71: ognuno può foldare fino al 71% circa.',
          { calcolo: { formula: 'fold-ciascuno', rischio: 10, piatto: 10, giocatori: 2 } }),
        numero('difesa-divisa', 'Piatto 10bb, punti 5bb (metà piatto) contro due avversari: servono il 33% di fold di tutti. Se ognuno folda allo stesso modo, quanto può foldare al massimo ciascuno?', 58, 2, '%',
          'x × x = 0.33, quindi x ≈ 0.58.',
          { calcolo: { formula: 'fold-ciascuno', rischio: 5, piatto: 10, giocatori: 2 } }),
        scelta('difesa-divisa', 'Piatto a tre: punta il primo, tu sei in mezzo e dietro c\'è ancora un giocatore. Hai una coppia debole. Cosa fai di solito?', [
          si('Fold: in mezzo rischi un rilancio, e il terzo può avere di meglio'),
          no('Call: la MDF dice di difendere'),
          no('Rilancio per proteggerti'),
        ], 'Chi sta in mezzo difende con mani più solide: la difesa la completa anche chi parla dopo.'),
        scelta('difesa-divisa', 'Perché in un piatto a tre le puntate per valore devono essere più forti?', [
          si('Perché è più probabile che uno degli avversari abbia una mano buona'),
          no('Perché le puntate devono essere più grosse'),
          no('Perché nessuno chiama mai'),
        ], 'Più avversari, più mani forti possibili contro di te.'),
        vf('difesa-divisa', 'Chi parla per ultimo, dopo un call, trova un prezzo migliore per chiamare.', true,
          'Il piatto è cresciuto con il call dell\'altro, e dietro non c\'è nessuno che possa rilanciare.'),
        decisione('difesa-divisa', mw({ strada: 'flop', ruolo: 'difensore', tipoPiatto: 'singolo' }, true),
          'Piatto a tre e c\'è una puntata davanti a te. Difendi questa mano?',
          'In tre la difesa non tocca solo a te: la dividi con l\'altro giocatore. Se dietro c\'è ancora qualcuno tieni le mani più solide; se l\'azione si chiude con te puoi chiamare un po\' più largo, perché nessuno può rilanciare dopo.'),
      ],
    },
    {
      id: 'u14-l3', titolo: 'In tre al tavolo', tipo: 'pratica',
      schede: [],
      esercizi: [
        scelta('multiway', 'Il CO apre, tu chiami dal BTN, chiama anche il BB. Flop K♥7♦2♣. Tutti fanno check fino a te: hai 6♠5♠. Cosa fai?', [
          si('Check: in due devono foldare e non hai un vero progetto'),
          no('Puntata grossa: nessuno ha puntato, quindi sono deboli'),
        ], 'Con 6-5 qui hai solo possibilità lontane di scala. In multiway i bluff senza outs vere funzionano poco: anche dopo i check, uno dei due può avere un K o un 7.',
        { visuale: { carte: ['6s', '5s'], board: ['Kh', '7d', '2c'], tavolo: TAVOLO_A_TRE } }),
        scelta('multiway', 'Stessa mano, ma hai K♠Q♠. Tutti fanno check fino a te. Cosa fai?', [
          si('Punti per valore: batti tanti K peggiori e coppie più basse'),
          no('Check: in multiway non si punta mai'),
        ], 'Il valore resta valore: una coppia massima con buon kicker punta anche a tre.',
        { visuale: { carte: ['Ks', 'Qs'], board: ['Kh', '7d', '2c'], tavolo: TAVOLO_A_TRE } }),
        scelta('multiway', 'Un avversario folda il 60% delle volte. Se fossero in tre, tutti così, quante volte foldano insieme?', [
          si('Circa 22 su 100'),
          no('60 su 100, come prima'),
          no('Circa 36 su 100', 'Questo è con due avversari.'),
        ], '0.6 × 0.6 × 0.6 = 0.216. Ogni avversario in più fa crollare la fold equity: per questo in tanti si bluffa poco.'),
        scelta('multiway', 'Bluff da piatto contro due avversari: servono il 50% di fold. Uno folda il 70%, l\'altro il 60%. Conviene?', [
          no('Sì: tutti e due foldano spesso'),
          si('No: foldano insieme solo il 42%'),
        ], '0.7 × 0.6 = 0.42: meno del 50% che serve.',
        { calcolo: { formula: 'fold-tutti', fold: [70, 60], rischio: 1, piatto: 1, conviene: false } }),
        gen('fold-equity', 'fold-equity'),
        scelta('difesa-divisa', 'Sei al BB, ultimo a parlare. Il CO punta un terzo di piatto e il BTN chiama. Hai un progetto a scala aperta. Cosa fai di solito?', [
          si('Call: il prezzo è ottimo e nessuno può rilanciare dopo di te'),
          no('Fold: in tre non si gioca mai un progetto'),
        ], 'Chi chiude l\'azione dopo un call ha il prezzo migliore del tavolo: i progetti buoni vanno avanti.'),
        gen('mdf', 'mdf'),
        decisione('multiway', mw({ strada: 'flop', ruolo: 'aggressore', tipoPiatto: 'singolo' }, false),
          'Due avversari hanno chiamato la tua apertura. Tocca a te sul flop: punti o fai check?',
          'Prima di puntare chiediti contro chi: con due avversari il bluff deve passare due volte. Le mani forti puntano per valore, i progetti con outs possono puntare, le mani medie e l\'aria fanno check più spesso che heads-up.'),
        decisione('difesa-divisa', mw({ strada: 'flop', ruolo: 'difensore', heroPos: 'BB' }, true),
          'Sei al BB in un piatto a tre e c\'è una puntata. Cosa fai?',
          'Guarda chi parla ancora dopo di te. Se l\'azione si chiude con te il prezzo è il migliore del tavolo e i progetti buoni vanno avanti; se dietro c\'è ancora qualcuno servono mani più solide.'),
      ],
    },
    {
      id: 'u14-l4', titolo: 'Ripasso: in tre', tipo: 'ripasso',
      schede: [],
      esercizi: [
        numero('multiway', 'Due avversari, uno folda il 50% e l\'altro il 40%. Quante volte foldano tutti e due?', 20, 2, '%',
          '0.5 × 0.4 = 0.2.', { calcolo: { formula: 'fold-tutti', fold: [50, 40] } }),
        vf('multiway', 'In multiway i bluff migliori sono quelli con outs.', true, 'Se qualcuno chiama, puoi ancora vincere.'),
        gen('fold-equity', 'fold-equity'),
        vf('difesa-divisa', 'In un piatto a tre ogni giocatore può foldare un po\' di più che heads-up.', true,
          'La difesa si divide: basta che uno chiami.'),
        gen('spr', 'spr'),
        scelta('multiway', 'Cosa cambia nel valore in multiway?', [
          si('Serve una mano più forte per puntare per valore'),
          no('Si punta per valore con qualsiasi coppia'),
        ], 'Contro più avversari le mani medie vengono battute più spesso.'),
        gen('mdf', 'mdf'),
        gen('multiway', 'multiway', { strada: 'flop', ruolo: 'aggressore', puntata: false }),
        decisione('difesa-divisa', mw({ strada: 'turn', ruolo: 'difensore' }, true),
          'Turn in un piatto a tre: c\'è una puntata davanti a te. Cosa fai?',
          'Contro due avversari i bluff sono pochi, quindi una puntata al turn racconta spesso una mano vera. La difesa si divide: tieni le mani che reggono anche se il terzo giocatore resta nel piatto.'),
      ],
    },
    {
      id: 'u14-l5', titolo: 'Sfida del tavolo pieno', tipo: 'sfida',
      schede: [],
      esercizi: [
        numero('difesa-divisa', 'Piatto 30bb, punti 20bb (due terzi) contro due avversari: servono il 40% di fold di tutti. Quanto può foldare al massimo ciascuno?', 63, 2, '%',
          'x × x = 0.4, quindi x ≈ 0.63.', { calcolo: { formula: 'fold-ciascuno', rischio: 20, piatto: 30, giocatori: 2 } }),
        numero('multiway', 'Bluff da un terzo di piatto contro due avversari che foldano il 55% ciascuno. Quante volte foldano tutti e due?', 30, 2, '%',
          '0.55 × 0.55 ≈ 0.30: un terzo di piatto chiede il 25%, quindi qui il bluff guadagna.',
          { calcolo: { formula: 'fold-tutti', fold: [55, 55] } }),
        scelta('multiway', 'Piatto a tre, flop A♠T♦4♣. Hai A♦J♦. Il primo punta, il secondo chiama. Cosa vale di più?', [
          si('Call: la mano è buona ma qualcuno può avere un asso migliore o una doppia'),
          no('All-in: coppia d\'assi, non si può perdere'),
          no('Fold: in tre l\'asso non vale niente'),
        ], 'In multiway le coppie buone si giocano con più cautela: puntata e call insieme mostrano forza.',
        { visuale: { carte: ['Ad', 'Jd'], board: ['As', 'Td', '4c'] } }),
        vf('multiway', 'Con tre avversari che foldano ciascuno il 50%, un bluff passa una volta su otto.', true,
          '0.5 × 0.5 × 0.5 = 0.125, cioè una volta su otto.', { calcolo: { formula: 'fold-tutti', fold: [50, 50, 50], valore: 12.5 } }),
        gen('fold-equity', 'fold-equity'),
        scelta('difesa-divisa', 'Sei in mezzo: punta il primo, dietro c\'è il BB. Hai coppia media. Cosa cambia rispetto all\'heads-up?', [
          si('Difendi con meno mani: il BB completa la difesa'),
          no('Difendi con più mani: il piatto è più grande'),
        ], 'La difesa si divide: chi sta in mezzo lascia più mani deboli.'),
        gen('mdf', 'mdf'),
        decisione('multiway', mw({ strada: 'flop', ruolo: 'aggressore', tipoPiatto: '3bet' }, false),
          'Hai fatto squeeze e ti hanno chiamato in due. Sul flop nessuno ha puntato: cosa fai?',
          'In un piatto 3bet a tre il piatto è già grande rispetto agli stack: le mani forti puntano volentieri, ma un bluff deve far foldare due giocatori che hanno già pagato una 3bet. Se bluffi, fallo con outs.'),
        decisione('multiway', mw({ strada: 'turn' }),
          'Turn, piatto a tre. Tocca a te: cosa fai?',
          'Al turn chi è rimasto in un piatto a tre ha spesso qualcosa. Per valore servono mani forti, i bluff sono pochi e con outs, e contro una puntata la difesa si divide con l\'altro giocatore.'),
        gen('multiway', 'difesa-divisa', { ruolo: 'difensore', puntata: true }),
      ],
    },
  ],
  test: [
    numero('multiway', 'Due avversari foldano il 50% ciascuno. Quante volte foldano tutti e due?', 25, 2, '%',
      '0.5 × 0.5 = 25%.', { calcolo: { formula: 'fold-tutti', fold: [50, 50] } }),
    vf('multiway', 'Nei piatti a più giocatori si bluffa di più.', false, 'Di meno: devono foldare tutti.'),
    vf('difesa-divisa', 'In multiway la difesa contro una puntata si divide fra chi è rimasto.', true, 'Basta che uno chiami.'),
  ],
};

// =================================================================================================
// Unità 15: GTO e sfruttamento
// =================================================================================================
const U15 = {
  id: 'u15', numero: 15, titolo: 'GTO e sfruttamento',
  descrizione: 'Equilibrio, strategie miste, quando deviare',
  colore: '#34495e', icona: '🧠', personaggio: 'regina',
  adesivo: 'asso-corona-gto',
  lezioni: [
    {
      id: 'u15-l1', titolo: 'Cos\'è il GTO', tipo: 'teoria',
      schede: [
        sc('regina', 'normale', 'GTO vuol dire "game theory optimal": una strategia di equilibrio. Se la giochi, nessuno può batterti cambiando la sua.'),
        sc('re', 'pensa', 'Equilibrio: nessuno dei due guadagna cambiando strategia da solo. Non vuol dire vincere il massimo: vuol dire non poter essere sfruttati.'),
        sc('regina', 'pensa', 'Pensa a sasso, carta, forbice: l\'equilibrio è giocare ogni mossa un terzo delle volte. Non perdi contro nessuno, ma non batti nemmeno chi gioca sempre sasso.',
          { numeri: [n('Sasso', '33%'), n('Carta', '33%'), n('Forbice', '33%')] }),
        sc('jack', 'felice', 'Ecco perché esiste lo sfruttamento: contro chi sbaglia sempre allo stesso modo, ti sposti dall\'equilibrio e guadagni di più.'),
      ],
      esercizi: [
        scelta('gto', 'Cos\'è una strategia GTO?', [
          no('La strategia che vince il massimo contro chiunque'),
          si('Una strategia di equilibrio, che nessuno può sfruttare'),
          no('Una strategia che bluffa sempre'),
          no('La strategia dei giocatori più aggressivi'),
        ], 'GTO = non sfruttabile. Per vincere il massimo contro un avversario preciso serve sfruttarlo.'),
        vf('gto', 'Una strategia GTO vince il massimo possibile contro ogni avversario.', false,
          'Non perde, ma contro chi sbaglia si può vincere di più deviando.'),
        vf('gto', 'In equilibrio nessun giocatore migliora cambiando da solo la sua strategia.', true,
          'È proprio la definizione di equilibrio.'),
        scelta('gto', 'Sasso, carta, forbice: l\'avversario gioca sempre sasso. Cosa ti fa guadagnare di più?', [
          no('Un terzo per mossa'),
          si('Sempre carta'),
          no('Sempre forbice'),
        ], 'Contro un errore fisso, la risposta che lo punisce vale più dell\'equilibrio.'),
        scelta('gto', 'Da dove vengono i range preflop dell\'app?', [
          si('Per lo più da un solver che calcola un equilibrio, su un modello semplificato del gioco'),
          no('Dalle mani giocate da un campione'),
          no('Sono scelti a caso'),
        ], 'Un solver cerca l\'equilibrio: è un modello, ma è un ottimo punto di partenza.'),
      ],
    },
    {
      id: 'u15-l2', titolo: 'Strategie miste', tipo: 'teoria',
      schede: [
        sc('re', 'normale', 'A volte il solver dice: con questa mano punta il 40% e fai check il 60%. Non è indeciso: in equilibrio le due azioni valgono uguale.'),
        sc('re', 'pensa', 'Se una valesse di più la sceglieresti sempre. Il mix nasce proprio quando gli EV sono uguali.',
          { numeri: [n('Punta: 40%', 'EV 2.1bb'), n('Check: 60%', 'EV 2.1bb')] }),
        sc('jack', 'normale', 'Il mix serve anche a restare imprevedibile: se con una mano facessi sempre la stessa cosa, l\'avversario lo leggerebbe.'),
        sc('regina', 'felice', 'Nell\'app, un\'azione che il solver sceglie almeno una volta su quattro conta come giusta, anche se non è la più frequente.'),
      ],
      esercizi: [
        vf('mix', 'Se il solver mescola puntata e check, le due azioni hanno circa lo stesso EV.', true,
          'Se una valesse di più, il solver la sceglierebbe sempre.'),
        scelta('mix', 'Il solver: punta 40%, check 60%. Tu punti. Hai sbagliato?', [
          si('No: anche la puntata fa parte della strategia'),
          no('Sì: dovevi scegliere l\'azione più frequente'),
        ], 'Le azioni del mix valgono uguale: scegliere la meno frequente non costa niente.'),
        scelta('mix', 'Perché il solver mescola?', [
          no('Perché i calcoli non sono finiti'),
          si('Perché le azioni del mix valgono lo stesso, e mescolare rende il range difficile da leggere'),
          no('Per divertimento'),
        ], 'Indifferenza fra le azioni ed equilibrio: due facce della stessa cosa.'),
        vf('mix', 'Mescolare vuol dire scegliere a caso fra tutte le azioni possibili.', false,
          'Si mescolano solo le azioni che il solver gioca, con le sue frequenze: le altre valgono meno.'),
        scelta('mix', 'Con una mano il solver fa call 100%. Con un\'altra fold 70% e call 30%. Quale è vicina al bordo del range?', [
          no('La prima'),
          si('La seconda'),
        ], 'Le mani al bordo sono quelle in bilico: il solver le gioca a volte sì e a volte no.'),
      ],
    },
    {
      id: 'u15-l3', titolo: 'Leggere una strategia', tipo: 'teoria',
      schede: [
        sc('regina', 'normale', 'Per ogni azione il solver dà due numeri: la frequenza (quante volte la sceglie) e l\'EV (quanto vale in media).'),
        sc('re', 'pensa', 'Qui check e puntata piccola valgono uguale e si mescolano; la puntata grossa vale meno e non si fa mai.',
          { numeri: [n('Check 55%', 'EV 3.2bb'), n('Punta 33% del piatto: 45%', 'EV 3.2bb'), n('Punta 75% del piatto: 0%', 'EV 2.6bb')] }),
        sc('re', 'normale', 'La differenza di EV fra due azioni è quanto perdi in media scegliendo la peggiore. Il fold vale sempre 0 da qui in avanti: non metti più niente e non vinci niente.'),
        sc('regina', 'pensa', 'Guarda anche il range intero: se quasi tutte le mani puntano piccolo, è una puntata di range; se puntano solo certe mani, grosso, è una strategia polarizzata.'),
      ],
      esercizi: [
        numero('leggere-strategia', 'Check: EV 3.2bb. Puntata grossa: EV 2.6bb. Quanto perdi in media scegliendo la puntata grossa?', 0.6, 0.1, 'bb',
          '3.2 − 2.6 = 0.6bb a mano.',
          { visuale: { numeri: [n('Check 55%', 'EV 3.2bb'), n('Punta 33%: 45%', 'EV 3.2bb'), n('Punta 75%: 0%', 'EV 2.6bb')] },
            calcolo: { formula: 'differenza', migliore: 3.2, scelta: 2.6 } }),
        scelta('leggere-strategia', 'Con la strategia qui sopra, quale azione è un errore?', [
          no('Check'),
          no('Puntata piccola'),
          si('Puntata grossa'),
        ], 'Frequenza 0% ed EV più basso: è l\'unica che perde.',
        { visuale: { numeri: [n('Check 55%', 'EV 3.2bb'), n('Punta 33%: 45%', 'EV 3.2bb'), n('Punta 75%: 0%', 'EV 2.6bb')] } }),
        vf('leggere-strategia', 'Se due azioni hanno EV 1.50bb e 1.48bb, scegliere la seconda è un errore grave.', false,
          'Perdi 0.02bb: quasi niente. Gli errori che contano sono quelli con grandi differenze di EV.'),
        scelta('leggere-strategia', 'Quanto vale il fold, contando da questo momento?', [
          si('0bb'),
          no('Quanto hai già messo nel piatto, in negativo'),
          no('Dipende dalla mano'),
        ], 'Foldando non metti più niente e non vinci più niente: da qui in avanti vale zero.'),
        vf('leggere-strategia', 'Se il solver punta piccolo con quasi tutte le mani, sta usando una puntata di range.', true,
          'Una puntata di range è fatta con quasi tutto il range, spesso piccola.'),
      ],
    },
    {
      id: 'u15-l4', titolo: 'Sfruttare l\'avversario', tipo: 'teoria',
      schede: [
        sc('jack', 'normale', 'Il GTO è la base. Ma se l\'avversario sbaglia sempre allo stesso modo, ti conviene spostarti.'),
        sc('jack', 'pensa', 'Folda troppo? Bluffa di più. Chiama troppo? Più valore e meno bluff. Bluffa troppo? Chiama di più. Non bluffa mai? Lascia i bluff catcher.',
          { numeri: [n('Folda troppo', 'più bluff'), n('Chiama troppo', 'più valore'), n('Bluffa troppo', 'chiama di più'), n('Non bluffa mai', 'folda di più')] }),
        sc('re', 'normale', 'Il prezzo: deviando diventi sfruttabile a tua volta. Se l\'altro se ne accorge e si adatta, puoi perdere.'),
        sc('regina', 'felice', 'Quindi: parti dal GTO, devia quando hai visto abbastanza mani, e torna all\'equilibrio se l\'altro cambia.'),
      ],
      esercizi: [
        scelta('sfruttamento', 'Luca folda il 70% delle volte alle puntate da piatto. Cosa fai?', [
          si('Bluffi di più: ti servono solo il 50% di fold'),
          no('Bluffi di meno'),
          no('Punti solo per valore'),
        ], 'Il bluff da piatto chiede il 50%: con il 70% ogni bluff guadagna.'),
        numero('sfruttamento', 'Piatto 12bb, bluffi 6bb contro uno che folda il 50%. Quanto guadagni in media a bluff?', 3, 0.3, 'bb',
          '0.5 × 12 − 0.5 × 6 = 6 − 3 = +3bb.',
          { visuale: { numeri: [n('Piatto', '12bb'), n('Puntata', '6bb'), n('Fold', '50%')] }, calcolo: { formula: 'ev-bluff', piatto: 12, puntata: 6, fold: 50 } }),
        scelta('sfruttamento', 'Marco chiama sempre fino al river. Come ti sposti dal GTO?', [
          si('Più puntate per valore, meno bluff'),
          no('Più bluff'),
          no('Nessun cambiamento'),
        ], 'Chi paga tutto ripaga il valore e punisce i bluff.'),
        scelta('sfruttamento', 'Sara al river non bluffa mai. Hai un bluff catcher e lei punta. Cosa fai?', [
          si('Fold'),
          no('Call: la MDF dice di difendere'),
        ], 'La MDF serve contro chi può bluffare. Se non bluffa mai, il bluff catcher perde sempre.'),
        vf('sfruttamento', 'Sfruttare un avversario non ha rischi.', false,
          'Ti sposti dall\'equilibrio: se l\'avversario si adatta, puoi essere sfruttato tu.'),
        scelta('sfruttamento', 'Dopo 10 mani pensi che Paolo bluffi troppo. Cosa fai?', [
          no('Chiami tutto da ora in poi'),
          si('Resti vicino al GTO e osservi ancora: 10 mani sono poche'),
        ], 'Su poche mani il caso conta tantissimo: devia quando le prove sono solide.'),
      ],
    },
    {
      id: 'u15-l5', titolo: 'Equilibrio e sfruttamento al tavolo', tipo: 'pratica',
      schede: [],
      esercizi: [
        decisione('mix', post({ strada: 'flop', ruolo: 'aggressore' }),
          'Flop da aggressore: guarda frequenze ed EV dopo la risposta.',
          'Se il solver mescola, le azioni del mix valgono circa uguale: conta non scegliere quelle che non gioca mai.'),
        decisione('leggere-strategia', post({ strada: 'river', ruolo: 'difensore' }),
          'River da difensore: call, fold o rilancio?',
          'Al river i conti sono precisi: si chiama con abbastanza mani da non regalare bluff, e si rilancia con il meglio o con qualche bluff.'),
        scelta('sfruttamento', 'Bluff da metà piatto contro Carla, che folda il 50% delle volte. Conviene?', [
          si('Sì: servono solo il 33% di fold'),
          no('No: con metà piatto servono il 50%'),
        ], 'Metà piatto: 1 ÷ 3 = 33%. Carla folda di più: il bluff guadagna.',
        { calcolo: { formula: 'fe', rischio: 1, piatto: 2, fold: 50, conviene: true } }),
        scelta('sfruttamento', 'Puntata da piatto contro Gianni, che chiama col 90% del range. Bluffi?', [
          no('Sì: è una puntata grossa, fa paura'),
          si('No: folda solo il 10%, ne servono il 50%'),
        ], 'Contro chi chiama così tanto i bluff perdono: solo valore.',
        { calcolo: { formula: 'fe', rischio: 1, piatto: 1, fold: 10, conviene: false } }),
        gen('mdf', 'mdf'),
        decisione('mix', post({ strada: 'turn', ruolo: 'difensore' }),
          'Turn da difensore: quale azione sceglie il solver, e quanto spesso?',
          'Le mani in bilico si mescolano: qualunque azione giocata spesso dal solver è giusta.'),
        gen('fold-equity', 'fold-equity'),
      ],
    },
    {
      id: 'u15-l6', titolo: 'Sfida finale', tipo: 'sfida',
      schede: [],
      esercizi: [
        numero('fold-equity', 'Piatto 16bb, bluffi 12bb. Quanti fold servono?', 43, 2, '%',
          '12 ÷ (12 + 16) = 43%.', { calcolo: { formula: 'fe', rischio: 12, piatto: 16 } }),
        numero('mdf', 'Piatto 16bb, ti puntano 12bb. Quanto devi difendere?', 57, 2, '%',
          '16 ÷ (16 + 12) = 57%.', { calcolo: { formula: 'mdf', piatto: 16, puntata: 12 } }),
        numero('spr', 'Piatto 20bb al flop, stack effettivo 70bb. Quanto vale lo SPR?', 3.5, 0.2, '',
          '70 ÷ 20 = 3.5.', { calcolo: { formula: 'spr', stack: 70, piatto: 20 } }),
        decisione('mix', post({ strada: 'river', ruolo: 'aggressore', tipoPiatto: '3bet' }),
          'Piatto 3bet, river: valore, bluff o check?',
          'Al river il range che punta mescola valore e bluff nella giusta proporzione; le mani medie fanno check.'),
        decisione('stack-corti', pre('vs3bet', 'CO', 'BTN', 'AJs', 40),
          'Stack 40bb: hai aperto dal CO, il BTN fa 3bet. Hai A-J dello stesso seme.',
          'Prezzo buono e una mano che fa coppie alte e colori: il solver chiama. All-in ci va più volentieri con A5s, che vince di rado se chiamata ma blocca gli assi forti.'),
        decisione('bluff-catcher', post({ strada: 'river', ruolo: 'difensore', inPosizione: false }),
          'River da difensore, fuori posizione: che fai con questa mano?',
          'Si difende con i bluff catcher migliori e con quelli che bloccano il valore; si lascia con le mani che non battono nemmeno i bluff.'),
        scelta('sfruttamento', 'Contro un avversario che folda troppo, cosa cambi?', [
          si('Più bluff'),
          no('Più call'),
          no('Meno bluff'),
        ], 'Chi folda troppo regala piatti ai bluff.'),
        vf('gto', 'Il GTO è il punto di partenza; lo sfruttamento serve contro errori chiari e ripetuti.', true,
          'Proprio così: equilibrio come base, deviazioni quando l\'avversario le paga.'),
        gen('fold-equity', 'fold-equity'),
      ],
    },
  ],
  test: [
    vf('gto', 'Una strategia GTO non può essere sfruttata.', true, 'È la proprietà dell\'equilibrio.'),
    scelta('mix', 'Il solver mescola punta 50% e check 50%. Cosa sai sulle due azioni?', [
      si('Valgono circa lo stesso'),
      no('La puntata vale di più'),
      no('Il check vale di più'),
    ], 'In un mix gli EV sono uguali.'),
    scelta('sfruttamento', 'L\'avversario chiama troppo. Come lo sfrutti?', [
      no('Più bluff'),
      si('Più valore e meno bluff'),
    ], 'Chi chiama troppo paga il valore.'),
  ],
};

export const UNITA = [U10, U11, U12, U13, U14, U15];
export default UNITA;
