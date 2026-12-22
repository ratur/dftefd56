// Percorso, unità 1-4: per chi non ha mai giocato.
// Le carte, le combinazioni, come si gioca una mano, le posizioni.
// Formato: docs/percorso-contratto.md. Verifiche: test/percorso-base.test.mjs.

// ---------------------------------------------------------------------------
// Piccoli aiuti per scrivere i contenuti in modo compatto (producono gli oggetti
// del contratto, niente di più).

const POSTI = ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'];

// scheda di teoria
function s(personaggio, espressione, testo, visuale) {
  const sc = { personaggio, espressione, testo };
  if (visuale) sc.visuale = visuale;
  return sc;
}

// tavolo da 6: stati = { POS: ['attivo'|'fold', puntata] }
function tav(heroPos, pot, stati = {}) {
  return {
    tavolo: {
      heroPos,
      pot,
      posti: POSTI.map((pos) => {
        const [stato, puntata] = stati[pos] || ['attivo', 0];
        const p = { pos, stato: pos === heroPos ? 'hero' : stato };
        if (puntata) p.puntata = puntata;
        return p;
      }),
    },
  };
}

function sc(concetto, domanda, opzioni, spiegazione, visuale) {
  const e = { tipo: 'scelta', concetto, domanda };
  if (visuale) e.visuale = visuale;
  e.opzioni = opzioni.map(([testo, giusta, perche]) => (perche ? { testo, giusta, perche } : { testo, giusta }));
  e.spiegazione = spiegazione;
  return e;
}

function vf(concetto, affermazione, giusta, spiegazione, visuale) {
  const e = { tipo: 'vero-falso', concetto, affermazione };
  if (visuale) e.visuale = visuale;
  e.giusta = giusta;
  e.spiegazione = spiegazione;
  return e;
}

// mani = { Tu: ['As','Kd'], Luca: [...] }
function vin(concetto, mani, board, spiegazione, domanda) {
  const e = { tipo: 'vincitore', concetto };
  if (domanda) e.domanda = domanda;
  e.mani = Object.entries(mani).map(([nome, carte]) => ({ nome, carte }));
  e.board = board;
  e.spiegazione = spiegazione;
  return e;
}

function comb(concetto, carte, spiegazione) {
  return { tipo: 'combinazione', concetto, carte, spiegazione };
}

function ord(concetto, domanda, elementi, giusto, spiegazione) {
  return { tipo: 'ordina', concetto, domanda, elementi, giusto, spiegazione };
}

function num(concetto, domanda, risposta, unita, spiegazione, visuale, tolleranza = 0) {
  const e = { tipo: 'numero', concetto, domanda };
  if (visuale) e.visuale = visuale;
  Object.assign(e, { risposta, tolleranza, unita, spiegazione });
  return e;
}

function gen(generatore, parametri) {
  const e = { tipo: 'generato', generatore };
  if (parametri) e.parametri = parametri;
  return e;
}

function apri(hero, mano, spiegazione) {
  return {
    tipo: 'decisione',
    domanda: 'Tutti hanno foldato fino a te. Apri o passi?',
    spot: { modo: 'preflop', tipo: 'rfi', hero, mano, stack: 100 },
    concetto: 'apertura',
    spiegazione,
  };
}

// ---------------------------------------------------------------------------
// Unità 1: Le carte

const U1 = {
  id: 'u1', numero: 1, titolo: 'Le carte',
  descrizione: 'Il mazzo, i semi, le carte tue e quelle comuni',
  colore: '#3fa36b', icona: '🂡', personaggio: 'regina',
  adesivo: 'adesivo-primo-mazzo',
  lezioni: [
    {
      id: 'u1-l1', titolo: 'Il mazzo: semi e valori', tipo: 'teoria',
      schede: [
        s('regina', 'felice', "Benvenuto al tavolo! Sono la Regina di Picche e ti faccio da guida. Si gioca con un mazzo da 52 carte, senza jolly.",
          { carte: ['As', 'Kh', 'Qd', 'Jc'] }),
        s('regina', 'normale', "Ci sono 4 semi: picche ♠, cuori ♥, quadri ♦ e fiori ♣. Nel poker nessun seme vale più degli altri: sono tutti alla pari.",
          { carte: ['As', 'Ah', 'Ad', 'Ac'] }),
        s('re', 'pensa', "Io sono il Re di Quadri, quello dei conti. Ogni seme ha 13 valori: 2, 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K, A. 4 semi per 13 valori fa 52.",
          { carte: ['2d', '7d', 'Td', 'Kd'] }),
        s('asso', 'festa', "E in cima ci sono io, l'Asso! Sono la carta più alta. Però so fare anche la più bassa, in un caso speciale che scoprirai presto.",
          { carte: ['Ah'] }),
        s('regina', 'normale', "Un trucco di scrittura: il 10 si scrive spesso T, così ogni carta ha un simbolo solo. J è il Jack, Q la Regina (io!), K il Re.",
          { carte: ['Ts', 'Js', 'Qs', 'Ks'] }),
      ],
      esercizi: [
        sc('mazzo', "Quante carte ci sono in un mazzo da poker?", [
          ['54', false, "Così ci sono anche i jolly, che nel poker non si usano."],
          ['52', true],
          ['40', false, "Quello è il mazzo della scopa!"],
          ['32', false],
        ], "52 carte: 4 semi da 13 valori ciascuno, niente jolly."),
        sc('semi', "Quale seme vale di più?", [
          ['Picche', false],
          ['Cuori', false],
          ['Nessuno: valgono tutti uguale', true],
          ['Fiori', false],
        ], "Nel Texas Hold'em i semi non hanno un ordine: contano solo per fare colore."),
        vf('valori', "Il Re batte la Regina.", true, "Sì: l'ordine in alto è J, Q, K, A. Il Re sta subito sotto l'Asso."),
        vf('valori', "Il 10 batte il Jack.", false, "No: dopo il 10 viene il Jack (J), poi la Regina (Q), il Re (K) e l'Asso (A)."),
        ord('valori', "Metti le carte in ordine, dalla più alta alla più bassa.",
          ['10', 'A', '7', 'Q'], ['A', 'Q', '10', '7'],
          "L'Asso è in cima, poi le figure (K, Q, J), poi i numeri dal 10 in giù."),
        sc('valori', "Qual è la carta più alta?", [
          ['Q♥', false],
          ['9♠', false],
          ['K♦', true],
          ['J♣', false],
        ], "Il Re batte Regina, Jack e 9. Il seme non conta.", { carte: ['Qh', '9s', 'Kd', 'Jc'] }),
        sc('mazzo', "Quante carte ha ogni seme?", [
          ['10', false],
          ['13', true],
          ['12', false],
          ['4', false, "4 sono i semi, non le carte per seme."],
        ], "13 carte per seme: dal 2 all'Asso."),
        vf('valori', "La T su una carta vuol dire 10.", true, "Esatto: T come 'ten', dieci in inglese. Così tutte le carte hanno un simbolo solo."),
        ord('valori', "Dalla più alta alla più bassa:",
          ['J', 'K', '9', 'A', 'Q'], ['A', 'K', 'Q', 'J', '9'],
          "A, K, Q, J e poi i numeri: il 9 è il più basso di questo gruppo."),
      ],
    },
    {
      id: 'u1-l2', titolo: 'Carte tue e carte comuni', tipo: 'teoria',
      schede: [
        s('regina', 'normale', "Nel Texas Hold'em ricevi 2 carte coperte. Sono solo tue: gli altri non le vedono finché la mano non finisce.",
          { carte: ['Ah', 'Kh'] }),
        s('regina', 'pensa', "Al centro del tavolo, poco alla volta, escono 5 carte scoperte: il board. Sono carte comuni: le usano tutti.",
          { board: ['Qh', 'Jh', '2c', '7s', '9d'] }),
        s('re', 'normale', "Escono così: prima 3 insieme (il flop), poi 1 (il turn), poi l'ultima (il river). 3 + 1 + 1 = 5.",
          { numeri: [{ etichetta: 'Flop', valore: '3 carte' }, { etichetta: 'Turn', valore: '1 carta' }, { etichetta: 'River', valore: '1 carta' }] }),
        s('jack', 'pensa', "Sono Jack di Fiori, piacere. Un consiglio da furbo: se sul board esce un Asso, non è un regalo solo per te. Ce l'hanno tutti!",
          { carte: ['Kc', 'Qc'], board: ['Ad', '9c', '4h'] }),
      ],
      esercizi: [
        sc('carte-coperte', "Quante carte coperte ricevi nel Texas Hold'em?", [
          ['5', false],
          ['3', false],
          ['2', true],
          ['7', false],
        ], "Due carte coperte, solo tue. Le altre sono comuni."),
        sc('board', "Quante carte comuni escono in tutto?", [
          ['3', false, "Quelle sono solo le carte del flop."],
          ['5', true],
          ['4', false],
          ['7', false],
        ], "5 carte comuni: 3 al flop, 1 al turn, 1 al river."),
        ord('strade', "Metti in ordine i momenti in cui escono le carte comuni.",
          ['River', 'Flop', 'Turn'], ['Flop', 'Turn', 'River'],
          "Prima il flop (3 carte), poi il turn (1), infine il river (1)."),
        vf('board', "Le carte del board può usarle solo chi ha puntato di più.", false,
          "Il board è di tutti i giocatori ancora in gioco, senza eccezioni."),
        sc('board', "Quante carte escono al flop?", [
          ['1', false],
          ['2', false],
          ['3', true],
          ['5', false],
        ], "Il flop sono 3 carte che escono insieme."),
        vf('board', "Al turn esce una sola carta.", true, "Sì: turn e river sono una carta ciascuno."),
        sc('board', "A che punto della mano siamo?", [
          ['Al flop', false, "Al flop le carte comuni sono 3, qui sono 4."],
          ['Al turn', true],
          ['Al river', false, "Al river le carte comuni sono 5."],
          ['Prima del flop', false],
        ], "4 carte comuni: flop (3) più turn (1). Manca ancora il river.",
          { carte: ['9s', '9h'], board: ['Kd', '4c', 'Jd', '2s'] }),
        vf('carte-coperte', "Mentre giochi, gli avversari possono vedere le tue carte coperte.", false,
          "No, restano segrete. Si scoprono solo alla fine, se si arriva allo showdown."),
        sc('board', "Al river, quante carte puoi usare in tutto (tue più board)?", [
          ['5', false],
          ['2', false],
          ['9', false],
          ['7', true],
        ], "2 tue + 5 comuni = 7 carte fra cui scegliere."),
      ],
    },
    {
      id: 'u1-l3', titolo: 'La mano migliore: 5 su 7', tipo: 'teoria',
      schede: [
        s('regina', 'normale', "Al river hai 7 carte: 2 tue e 5 comuni. Ma la tua mano è sempre di 5 carte: le 5 migliori che riesci a mettere insieme.",
          { carte: ['Kh', 'Qs'], board: ['Kd', '7c', '2h', '9s', '4d'] }),
        s('re', 'pensa', "Puoi usare 2 carte tue e 3 del board, 1 tua e 4 del board, o anche nessuna tua e tutte e 5 del board. Conta solo il risultato migliore."),
        s('asso', 'felice', "Esempio! Hai K♥ Q♠ e sul board c'è un K: hai una coppia di Re. Le altre 3 carte che contano sono le più alte rimaste: Q, 9 e 7.",
          { carte: ['Kh', 'Qs'], board: ['Kd', '7c', '2h', '9s', '4d'] }),
        s('jack', 'pensa', "Occhio: se il board da solo batte tutto quello che fai con le tue carte, si dice che 'giochi il board'. E se lo gioca anche l'altro, si pareggia.",
          { carte: ['2c', '3d'], board: ['As', 'Ks', 'Qs', 'Js', 'Ts'] }),
      ],
      esercizi: [
        sc('cinque-carte', "Di quante carte è fatta la tua mano finale?", [
          ['7', false, "7 sono quelle fra cui scegli, ma ne tieni 5."],
          ['5', true],
          ['2', false],
          ['6', false],
        ], "Sempre 5: le migliori fra le tue 2 e le 5 comuni."),
        vf('cinque-carte', "Devi usare per forza tutte e due le tue carte coperte.", false,
          "Puoi usarne 2, 1 o nessuna: conta solo la combinazione di 5 carte migliore."),
        vf('cinque-carte', "Puoi usare 0 carte tue e giocare le 5 del board.", true,
          "Sì, si dice 'giocare il board'. Succede quando le carte comuni sono migliori delle tue."),
        sc('cinque-carte', "Che coppia hai?", [
          ['Coppia di Jack', false],
          ['Coppia di Assi', true],
          ['Coppia di 8', false],
          ['Nessuna coppia', false],
        ], "Il tuo A♣ fa coppia con l'A♥ del board: coppia di Assi.",
          { carte: ['Ac', '8d'], board: ['Ah', 'Jc', '5s', '3d', 'Tc'] }),
        sc('cinque-carte', "Quante delle tue carte fanno parte delle 5 migliori?", [
          ['2', false, "Il 2 è più basso di tutte le carte del board: non entra."],
          ['1', true],
          ['0', false, "Senza il tuo Asso non avresti la coppia di Assi."],
        ], "Solo l'Asso: fa coppia con l'A♥. Le altre tre carte migliori sono J, 10 e 9 del board.",
          { carte: ['Ac', '2d'], board: ['Ah', 'Jc', '9s', '7d', 'Tc'] }),
        vf('cinque-carte', "Con questo board, un avversario può avere una mano migliore della tua.", false,
          "Sul board c'è la mano più forte che esista, 10-J-Q-K-A di picche. Tutti la giocano: piatto diviso!",
          { carte: ['2c', '3d'], board: ['As', 'Ks', 'Qs', 'Js', 'Ts'] }),
        sc('board', "Al river, quante carte comuni ci sono sul tavolo?", [
          ['3', false],
          ['4', false],
          ['5', true],
        ], "Al river sono uscite tutte: 5 carte comuni."),
        sc('cinque-carte', "Quali sono le 5 carte della tua mano migliore?", [
          ['K♥ Q♠ K♦ 7♣ 2♥', false, "Il 2 è troppo basso: meglio il 9."],
          ['K♥ K♦ Q♠ 9♠ 7♣', true],
          ['K♥ K♦ 9♠ 7♣ 4♦', false, "Hai lasciato fuori la tua Q, che è più alta."],
          ['K♥ Q♠ 9♠ 7♣ 4♦', false, "Senza il K♦ perdi la coppia."],
        ], "La coppia di Re, poi le tre carte più alte che restano: Q, 9 e 7.",
          { carte: ['Kh', 'Qs'], board: ['Kd', '7c', '2h', '9s', '4d'] }),
      ],
    },
    {
      id: 'u1-l4', titolo: 'Leggi il tavolo', tipo: 'pratica',
      schede: [],
      esercizi: [
        sc('board', "A che punto della mano siamo?", [
          ['Al turn', false],
          ['Al flop', true],
          ['Al river', false],
        ], "3 carte comuni: è appena uscito il flop.", { board: ['8c', 'Kd', '3h'] }),
        sc('board', "Quante carte devono ancora uscire?", [
          ['1', false],
          ['2', false],
          ['Nessuna', true],
          ['3', false],
        ], "Le carte comuni sono 5: siamo al river, il board è completo.", { board: ['8c', 'Kd', '3h', 'Qs', '5d'] }),
        vf('board', "Il J♠ sul board può usarlo anche il tuo avversario.", true,
          "Certo: il board è comune. Tu però hai altri due Jack in mano, e questo nessuno può togliertelo.",
          { carte: ['Jh', 'Jd'], board: ['Js', '4c', '9d'] }),
        sc('valori', "Qual è la carta più alta che vedi?", [
          ['10♦', false],
          ['9♥', false],
          ['J♣', true],
          ['6♠', false],
        ], "Il Jack batte 10, 9 e 6.", { carte: ['9h', '4s'], board: ['Jc', 'Td', '6s'] }),
        ord('valori', "Ordina dalla più alta alla più bassa.",
          ['8', 'J', 'A', '3', 'K'], ['A', 'K', 'J', '8', '3'],
          "Asso, Re, Jack, poi i numeri: 8 e 3."),
        sc('cinque-carte', "Che coppia hai?", [
          ['Coppia di Assi', false, "Di Assi ce n'è uno solo."],
          ['Coppia di Re', false],
          ['Coppia di 7', true],
          ['Nessuna coppia', false],
        ], "Hai due 7 in mano: una coppia già fatta prima ancora del flop.",
          { carte: ['7s', '7d'], board: ['Ac', 'Kh', '5d', '2c', '9s'] }),
        vf('board', "Al flop conosci già 5 carte: le tue 2 e le 3 del flop.", true,
          "Giusto: 2 + 3 = 5. Ne mancano ancora 2, turn e river."),
        sc('cinque-carte', "Che coppia hai?", [
          ['Coppia di Assi', false, "L'Asso è uno solo."],
          ['Coppia di Regine', false],
          ['Nessuna coppia', true],
          ['Coppia di Re', false],
        ], "Nessuna carta si ripete: hai solo l'Asso come carta più alta.",
          { carte: ['Ad', 'Kc'], board: ['Qs', '9h', '4c', '2d', '6h'] }),
        vf('cinque-carte', "Se 6 delle tue carte sono buone, la tua mano può essere di 6 carte.", false,
          "No: la mano è sempre di 5 carte, nemmeno una in più."),
      ],
    },
    {
      id: 'u1-l5', titolo: 'Ripasso: il mazzo e il board', tipo: 'ripasso',
      schede: [],
      esercizi: [
        vf('semi', "Nel poker le picche valgono più dei cuori.", false, "I semi sono tutti alla pari."),
        ord('strade', "In che ordine escono?", ['Turn', 'River', 'Flop'], ['Flop', 'Turn', 'River'],
          "Flop, turn, river: 3 carte, poi 1, poi 1."),
        sc('valori', "Una carta con scritto T è...", [
          ['Un Re', false],
          ['Un 10', true],
          ['Un 3', false],
          ['Un jolly', false, "Nel poker i jolly non ci sono."],
        ], "T sta per 10: così ogni carta si scrive con un simbolo solo."),
        sc('cinque-carte', "Che coppia hai?", [
          ['Coppia di 10', false],
          ['Coppia di 2', false],
          ['Coppia di Re', true],
          ['Nessuna coppia', false],
        ], "La coppia di Re è tutta sul board: ce l'hai tu, ma ce l'hanno anche gli altri!",
          { carte: ['Th', '2c'], board: ['Kh', 'Ks', '9d', '5c', '3h'] }),
        vf('cinque-carte', "Al river ognuno sceglie le sue 5 carte migliori fra 7.", true,
          "Sì: le 2 coperte più le 5 comuni."),
        sc('board', "Quante carte comuni escono dopo il flop?", [
          ['1', false],
          ['2', true],
          ['3', false],
          ['5', false],
        ], "Due: il turn e il river."),
        ord('valori', "Dalla più alta alla più bassa:", ['Q', '2', '10', 'K', '5'], ['K', 'Q', '10', '5', '2'],
          "Re, Regina, poi 10, 5 e 2."),
        sc('cinque-carte', "Quali sono le tue 5 carte migliori?", [
          ['A♠ A♥ 9♣ 4♣ 3♥', false, "4 e 3 sono troppo bassi: meglio Q e 7."],
          ['A♥ Q♦ 7♠ 4♣ 3♥', false, "Sono le 5 del board: senza il tuo Asso niente coppia."],
          ['A♠ A♥ Q♦ 9♣ 7♠', true],
          ['A♠ 9♣ Q♦ 7♠ 4♣', false],
        ], "Coppia di Assi, poi le tre più alte rimaste: Q, 9 e 7.",
          { carte: ['As', '9c'], board: ['Ah', 'Qd', '7s', '4c', '3h'] }),
      ],
    },
    {
      id: 'u1-l6', titolo: 'Sfida: carte e board', tipo: 'sfida',
      schede: [],
      esercizi: [
        sc('mazzo', "In un mazzo, quanti Assi ci sono?", [
          ['1', false],
          ['2', false],
          ['4', true],
          ['13', false],
        ], "Uno per seme: A♠, A♥, A♦, A♣."),
        vf('valori', "Il 9 batte il 10.", false, "Il 10 è più alto del 9."),
        ord('valori', "Dalla più alta alla più bassa:", ['J', '9', 'Q', '10'], ['Q', 'J', '10', '9'],
          "Q, J, 10, 9: sono in fila, un gradino alla volta."),
        sc('board', "Quale carta comune è appena uscita?", [
          ['Il flop', false],
          ['Il turn', true],
          ['Il river', false],
        ], "Sul board ci sono 4 carte: la quarta è il turn.", { board: ['5d', 'Jh', 'Jc', '2s'] }),
        sc('cinque-carte', "Che coppia hai?", [
          ['Coppia di Re', false],
          ['Coppia di 6', true],
          ['Coppia di Regine', false],
          ['Nessuna coppia', false],
        ], "Due 6 in mano: coppia di 6. Le carte del board sono tutte diverse.",
          { carte: ['6h', '6c'], board: ['Ks', 'Qd', '9c', '4h', '2d'] }),
        vf('cinque-carte', "Puoi scegliere di usare una sola delle tue carte coperte.", true,
          "Sì: 1 tua e 4 del board va benissimo, se è la combinazione migliore."),
        sc('cinque-carte', "Quali sono le tue 5 carte migliori?", [
          ['J♦ J♠ 4♠ A♥ 8♣', false, "Il 4 è più basso del 6 del board."],
          ['J♠ A♥ 8♣ 6♦ 2♥', false, "Così perdi la coppia di Jack."],
          ['J♦ 4♠ A♥ 8♣ 6♦', false],
          ['J♦ J♠ A♥ 8♣ 6♦', true],
        ], "Coppia di Jack, poi A, 8 e 6. Il tuo 4 resta fuori.",
          { carte: ['Jd', '4s'], board: ['Js', 'Ah', '8c', '6d', '2h'] }),
        vf('cinque-carte', "Con questo board, la tua coppia di 7 non serve a niente.", true,
          "Le 5 carte comuni fanno già la mano più forte che esista: la giochi tu e la giocano tutti.",
          { carte: ['7h', '7d'], board: ['As', 'Ks', 'Qs', 'Js', 'Ts'] }),
        sc('board', "Le carte comuni al centro del tavolo si chiamano...", [
          ['Mazzo', false],
          ['Piatto', false, "Il piatto sono le fiche puntate."],
          ['Board', true],
          ['Bui', false],
        ], "Board: le 5 carte scoperte che tutti possono usare."),
      ],
    },
  ],
  test: [
    sc('valori', "Qual è la carta più alta?", [
      ['K♦', false],
      ['A♣', true],
      ['J♥', false],
      ['10♠', false],
    ], "L'Asso è la carta più alta del mazzo.", { carte: ['Kd', 'Ac', 'Jh', 'Ts'] }),
    sc('carte-coperte', "Quante carte coperte riceve ogni giocatore?", [
      ['2', true],
      ['3', false],
      ['5', false],
    ], "Due a testa nel Texas Hold'em."),
    ord('strade', "In che ordine escono le carte comuni?", ['Turn', 'Flop', 'River'], ['Flop', 'Turn', 'River'],
      "Flop (3 carte), turn (1), river (1)."),
    sc('cinque-carte', "Che coppia hai?", [
      ['Coppia di Re', false],
      ['Coppia di 3', false],
      ['Coppia di 9', true],
      ['Nessuna coppia', false],
    ], "Il tuo 9 fa coppia con il 9♠ del board.", { carte: ['9d', '3c'], board: ['9s', 'Kh', '6c', '2d', 'Jh'] }),
  ],
};

// ---------------------------------------------------------------------------
// Unità 2: Le combinazioni

const U2 = {
  id: 'u2', numero: 2, titolo: 'Le combinazioni',
  descrizione: 'Dalla carta alta alla scala reale: chi batte chi',
  colore: '#d4a017', icona: '🃏', personaggio: 'asso',
  adesivo: 'adesivo-scala-reale',
  lezioni: [
    {
      id: 'u2-l1', titolo: 'Dalla carta alta al tris', tipo: 'teoria',
      schede: [
        s('asso', 'festa', "Adesso arriva il bello: le combinazioni! Vanno dalla più debole alla più forte. Partiamo dal basso."),
        s('regina', 'normale', "Carta alta: non hai fatto niente, conta la carta più alta. Coppia: due carte dello stesso valore, come questi due 8.",
          { carte: ['8h', '8c'], board: ['Ks', '5d', '2c'] }),
        s('regina', 'normale', "Doppia coppia: due coppie di valore diverso. Qui hai Re e 5.",
          { carte: ['Kh', '5s'], board: ['Kd', '5c', '9h'] }),
        s('regina', 'pensa', "Tris: tre carte dello stesso valore. Se la coppia ce l'hai in mano e la terza esce sul board, molti lo chiamano 'set'.",
          { carte: ['7h', '7d'], board: ['7s', 'Qc', '3d'] }),
        s('re', 'pensa', "Regola semplice: più una combinazione è rara, più vale. Il tris batte la doppia coppia, che batte la coppia, che batte la carta alta."),
      ],
      esercizi: [
        comb('combinazioni', ['8h', '8c', 'Ks', '5d', '2c', 'Jd', '4s'], "Due 8 e nient'altro che si ripeta: è una coppia."),
        comb('combinazioni', ['Kh', '5s', 'Kd', '5c', '9h', '2s', 'Jc'], "Due Re e due 5: doppia coppia, con il Jack come quinta carta."),
        comb('combinazioni', ['7h', '7d', '7s', 'Qc', '3d', '9c', '2h'], "Tre 7: è un tris (un set, visto che due erano in mano)."),
        comb('combinazioni', ['Ah', 'Jd', '9s', '6c', '4d', '3s', 'Kc'], "Nessuna carta si ripete e niente in fila: carta alta, all'Asso."),
        ord('ordine-combinazioni', "Dalla più forte alla più debole:",
          ['Coppia', 'Tris', 'Carta alta', 'Doppia coppia'], ['Tris', 'Doppia coppia', 'Coppia', 'Carta alta'],
          "Tris, doppia coppia, coppia, carta alta."),
        vin('chi-vince', { Tu: ['Qh', 'Qs'], Luca: ['Ac', 'Kd'] }, ['Js', '8c', '4d', '2h', '6s'],
          "Vinci tu: la tua coppia di Regine batte la carta alta di Luca, anche se lui ha l'Asso."),
        vf('ordine-combinazioni', "Un tris batte una doppia coppia.", true, "Sì: il tris è più raro, quindi vale di più."),
        vin('chi-vince', { Tu: ['9c', '9d'], Sara: ['Ah', 'Kh'] }, ['Ks', '7h', '5c', '2d', 'Jc'],
          "Vince Sara: ha fatto coppia di Re col board, e una coppia di Re batte una coppia di 9."),
        vf('combinazioni', "Hai una coppia.", false, "Nessuna carta si ripete: hai solo carta alta, all'Asso.",
          { carte: ['Ah', 'Kd'], board: ['Qs', '9c', '5h', '3d', '2s'] }),
      ],
    },
    {
      id: 'u2-l2', titolo: 'Dalla scala alla scala reale', tipo: 'teoria',
      schede: [
        s('asso', 'felice', "Saliamo! Scala: cinque carte di valore consecutivo, di semi qualsiasi. Tipo 5-6-7-8-9.",
          { carte: ['5h', '6s'], board: ['7d', '8c', '9h'] }),
        s('regina', 'normale', "Colore: cinque carte dello stesso seme, in qualsiasi ordine. Il colore batte la scala.",
          { carte: ['Ah', '9h'], board: ['Kh', '6h', '2h'] }),
        s('regina', 'normale', "Full: un tris più una coppia, come tre Jack e due 4. Poker: quattro carte uguali. Il full batte il colore, il poker batte il full.",
          { carte: ['Jh', 'Jd'], board: ['Js', '4c', '4d'] }),
        s('asso', 'festa', "In cima: la scala colore, una scala tutta dello stesso seme. La più alta di tutte, 10-J-Q-K-A dello stesso seme, è la scala reale!",
          { carte: ['As', 'Ks'], board: ['Qs', 'Js', 'Ts'] }),
        s('re', 'pensa', "Il conto torna sempre: più è difficile fare una combinazione, più vale. La scala reale è così rara che tanti giocatori non l'hanno mai vista."),
      ],
      esercizi: [
        comb('combinazioni', ['5h', '6s', '7d', '8c', '9h', 'Kd', '2s'], "5-6-7-8-9 in fila: è una scala, al 9."),
        comb('combinazioni', ['Ah', '9h', 'Kh', '6h', '2h', 'Qs', 'Qd'], "Cinque cuori: colore. C'è anche una coppia di Regine, ma il colore vale molto di più."),
        comb('combinazioni', ['Jh', 'Jd', 'Js', '4c', '4d', '9s', '2h'], "Tre Jack e due 4: full."),
        comb('combinazioni', ['8s', '8h', '8d', '8c', 'Kd', '3s', '2c'], "Quattro 8: poker! La quinta carta è il Re."),
        comb('combinazioni', ['As', 'Ks', 'Qs', 'Js', 'Ts', '2d', '2h'], "10-J-Q-K-A tutte di picche: scala reale, la scala colore più alta che esista."),
        ord('ordine-combinazioni', "Dalla più forte alla più debole:",
          ['Full', 'Scala', 'Poker', 'Colore'], ['Poker', 'Full', 'Colore', 'Scala'],
          "Poker, full, colore, scala."),
        vf('ordine-combinazioni', "Il colore batte la scala.", true, "Sì: fare cinque carte dello stesso seme è più difficile."),
        vin('chi-vince', { Tu: ['Ac', 'Qc'], Marco: ['Th', '9d'] }, ['Jc', '8c', '7s', '2c', '6h'],
          "Vinci tu: hai colore di fiori. Marco ha una scala (7-8-9-10-J), ma il colore la batte."),
        sc('combinazioni', "Che combinazione hai?", [
          ['Full', false, "Quattro Re valgono più di un full."],
          ['Poker', true],
          ['Tris', false],
          ['Doppia coppia', false],
        ], "Quattro Re: poker! I due 5 del board non servono.",
          { carte: ['Kh', 'Kc'], board: ['Ks', 'Kd', '5h', '5c', '2s'] }),
      ],
    },
    {
      id: 'u2-l3', titolo: 'Kicker e piatto diviso', tipo: 'teoria',
      schede: [
        s('regina', 'normale', "Stessa combinazione? Vince quella fatta con carte più alte. Coppia di Re batte coppia di 9; scala al Jack batte scala al 9."),
        s('jack', 'pensa', "E se avete la stessa coppia? Allora contano le altre carte: i kicker. Qui tutti e due avete coppia d'Assi, ma il tuo Re batte il mio 9.",
          { mani: [{ nome: 'Tu', carte: ['As', 'Kd'] }, { nome: 'Jack', carte: ['Ah', '9c'] }], board: ['Ac', 'Qh', '8d', '6s', '3c'] }),
        s('re', 'normale', "Ricorda: si contano sempre 5 carte. Se il kicker che ti salverebbe è la sesta carta, non conta niente."),
        s('asso', 'felice', "Se le 5 carte migliori sono uguali, è pareggio: il piatto si divide in parti uguali. E i semi non spareggiano mai!",
          { mani: [{ nome: 'Tu', carte: ['Kh', '4d'] }, { nome: 'Sara', carte: ['Kc', '5s'] }], board: ['Ks', 'Qd', 'Jh', '9c', '8s'] }),
      ],
      esercizi: [
        vin('kicker', { Tu: ['Kh', 'Jd'], Luca: ['Kc', 'Ts'] }, ['Ks', '8h', '5d', '3c', '2h'],
          "Tutti e due avete coppia di Re. Vinci tu col kicker: il tuo Jack batte il 10 di Luca."),
        vin('pareggio', { Tu: ['Qh', '8d'], Sara: ['Qc', '7s'] }, ['Qs', 'Ah', 'Kd', 'Jc', '4h'],
          "Pareggio: tutti e due giocate Q-Q-A-K-J. Il vostro kicker (8 e 7) sarebbe la sesta carta: il piatto si divide."),
        vin('kicker', { Tu: ['9s', '9d'], Luca: ['8h', '8c'] }, ['Kc', 'Kd', '4s', '4h', '2c'],
          "Doppia coppia per tutti e due: conta la coppia più alta (Re per entrambi), poi la seconda. Tu hai i 9, Luca gli 8: vinci tu."),
        gen('kicker'),
        vf('pareggio', "Se due giocatori hanno lo stesso colore, vince chi ha le picche.", false,
          "I semi non contano mai per decidere chi vince: si guardano solo i valori delle carte."),
        sc('kicker', "Chi vince?", [
          ['Luca', false],
          ['Pareggio', false],
          ['Tu', true],
        ], "Coppia d'Assi per entrambi, e anche il Re del board è di tutti. Si arriva alla quarta carta: il tuo Jack batte il 10.",
          { mani: [{ nome: 'Tu', carte: ['Ah', 'Jc'] }, { nome: 'Luca', carte: ['As', 'Td'] }], board: ['Ac', 'Kd', '8h', '5s', '2c'] }),
        vf('pareggio', "Il piatto si divide.", true,
          "Tutti e due avete 7-7-A-K-Q: il 3 e il 2 non entrano nelle 5 carte. Pareggio!",
          { mani: [{ nome: 'Tu', carte: ['7h', '3d'] }, { nome: 'Sara', carte: ['7c', '2s'] }], board: ['7s', 'Ad', 'Kh', 'Qc', '9d'] }),
        sc('pareggio', "Il piatto è di 40 fiche e finisce pari fra due giocatori. Quante ne prende ciascuno?", [
          ['40', false],
          ['10', false],
          ['20', true],
          ['0: restano per la mano dopo', false],
        ], "Il piatto si divide in parti uguali: 20 a testa."),
        gen('kicker'),
      ],
    },
    {
      id: 'u2-l4', titolo: 'I casi trappola', tipo: 'teoria',
      premio: 'adesivo-ruota',
      schede: [
        s('jack', 'felice', "La mia lezione preferita: le trappole! Prima: la scala più bassa è A-2-3-4-5. Qui l'Asso fa da 1.",
          { carte: ['Ah', '2c'], board: ['3d', '4s', '5h'] }),
        s('jack', 'pensa', "Ma l'Asso fa da 1 o da carta più alta, mai da ponte: Q-K-A-2-3 non è una scala!",
          { board: ['Qd', 'Kc', 'Ah', '2s', '3d'] }),
        s('regina', 'pensa', "Due coppie sul board? Allora tutti hanno almeno doppia coppia. Chi ha una coppia più alta in mano vince; se no decide il kicker.",
          { board: ['Jc', 'Jd', '6h', '6s', '2c'] }),
        s('re', 'normale', "Quattro carte dello stesso seme sul board: basta una carta di quel seme per fare colore. E fra due colori vince quello con la carta più alta.",
          { carte: ['Th', 'Ac'], board: ['Kh', '9h', '6h', '3h', 'Qc'] }),
        s('asso', 'sorpresa', "Ultima: un tris sul board non è 'tuo', ce l'hanno tutti! Per battere gli altri ti serve un kicker migliore, o qualcosa di più.",
          { board: ['9s', '9h', '9d', 'Kc', '4s'] }),
      ],
      esercizi: [
        comb('scala-bassa', ['Ah', '2c', '3d', '4s', '5h', 'Kd', 'Jc'], "A-2-3-4-5: è una scala, la più bassa di tutte. L'Asso qui vale 1."),
        vf('scala-bassa', "Hai una scala.", false,
          "Q-K-A-2-3 non vale: l'Asso non fa da ponte. E per A-K-Q-J-10 ti manca il 10. Hai solo carta alta.",
          { carte: ['Ah', '2s'], board: ['Qd', 'Kc', '3h', 'Jd', '7s'] }),
        vin('scala-bassa', { Tu: ['Ah', '2d'], Luca: ['Js', 'Jd'] }, ['3c', '4s', '5h', 'Kd', 'Jh'],
          "Vinci tu: A-2-3-4-5 è una scala e batte il tris di Jack di Luca."),
        vin('colore-scala', { Tu: ['9h', 'Td'], Sara: ['Ac', '4c'] }, ['Jc', 'Qd', 'Kc', '2c', '8s'],
          "Vince Sara: ha colore di fiori. La tua scala dal 9 al Re è bella, ma il colore la batte."),
        vin('board-doppia', { Tu: ['Ah', '3d'], Marco: ['Qs', 'Qc'] }, ['Jc', 'Jd', '6h', '6s', '2c'],
          "Vince Marco: con le sue Regine gioca Q-Q-J-J. Tu giochi J-J-6-6 con l'Asso, ma le coppie contano prima del kicker."),
        vin('board-doppia', { Tu: ['Ah', '3d'], Marco: ['Ks', '8c'] }, ['Jc', 'Jd', '6h', '6s', '2c'],
          "Le due coppie sono del board. Si decide col kicker: il tuo Asso batte il Re di Marco. Vinci tu!"),
        vin('board-tris', { Tu: ['Ah', '5d'], Luca: ['Kd', 'Qh'] }, ['9s', '9h', '9d', '7c', '4s'],
          "Il tris di 9 è di tutti. Contano le due carte dopo: tu hai A-7, Luca K-Q. L'Asso è più alto: vinci tu."),
        vin('colore-board', { Tu: ['2h', 'Ad'], Sara: ['Jh', 'Kc'] }, ['Kh', '9h', '6h', '3h', 'Qc'],
          "Tutti e due avete colore di cuori, ma Sara ci mette il Jack e tu solo il 2. Vince Sara."),
        vf('scala-bassa', "Q-K-A-2-3 è una scala.", false, "No: l'Asso chiude la scala in alto (10-J-Q-K-A) o la apre in basso (A-2-3-4-5), mai in mezzo."),
        sc('pareggio', "Chi vince?", [
          ['Tu', false, "Il tuo 2 non entra nelle 5 carte."],
          ['Marco', false, "Il suo 9 non entra nelle 5 carte."],
          ['Pareggio', true],
        ], "Tutti e due avete 10-J-Q-K-A: la scala è fatta con un Asso a testa e il board. Piatto diviso.",
          { mani: [{ nome: 'Tu', carte: ['Ad', '2c'] }, { nome: 'Marco', carte: ['Ac', '9h'] }], board: ['Ah', 'Kh', 'Qc', 'Js', 'Td'] }),
      ],
    },
    {
      id: 'u2-l5', titolo: 'Ripasso: chi vince?', tipo: 'ripasso',
      schede: [],
      esercizi: [
        gen('vincitore-casuale'),
        gen('combinazione-casuale'),
        ord('ordine-combinazioni', "Dalla più forte alla più debole:",
          ['Scala', 'Doppia coppia', 'Full', 'Carta alta', 'Colore'], ['Full', 'Colore', 'Scala', 'Doppia coppia', 'Carta alta'],
          "Full, colore, scala, doppia coppia, carta alta."),
        vin('chi-vince', { Tu: ['Td', 'Tc'], Luca: ['Ah', 'Qs'], Sara: ['8s', '7s'] }, ['Ts', '9s', '2h', 'Kd', '6s'],
          "Sorpresa! Vince Sara: 6-7-8-9-10 tutte di picche, scala colore. Il tuo tris di 10 non basta.",
          "Tre giocatori allo showdown: chi vince?"),
        comb('combinazioni', ['Qd', 'Qh', 'Qs', '3c', '3d', '9h', 'Kd'], "Tre Regine e due 3: full."),
        vin('chi-vince', { Tu: ['Jh', 'Jc'], Marco: ['Ad', 'Ks'] }, ['Ac', '8d', '8s', '3h', '5c'],
          "Vince Marco: ha Assi e 8, tu Jack e 8. Conta la coppia più alta."),
        vf('scala-bassa', "Una scala A-2-3-4-5 batte un tris di Assi.", true, "Sì: qualsiasi scala batte qualsiasi tris, anche la più bassa."),
        sc('combinazioni', "Che combinazione hai?", [
          ['Colore', false, "È colore, ma anche in fila: meglio ancora!"],
          ['Scala', false],
          ['Scala colore', true],
          ['Doppia coppia', false],
        ], "6-7-8-9-10 tutte di quadri: scala colore!",
          { carte: ['Td', '9d'], board: ['8d', '7d', '6d', 'Kc', 'Ks'] }),
      ],
    },
    {
      id: 'u2-l6', titolo: 'Sfida delle combinazioni', tipo: 'sfida',
      schede: [],
      esercizi: [
        gen('vincitore-casuale'),
        gen('combinazione-casuale'),
        vin('chi-vince', { Tu: ['5c', '5d'], Luca: ['Ah', 'Kh'] }, ['5h', 'Qh', '9h', 'Qs', '2c'],
          "Luca ha colore all'Asso, ma tu hai full: tre 5 e due Regine. Vinci tu!"),
        vin('pareggio', { Tu: ['Ks', 'Qs'], Sara: ['Kd', 'Qc'] }, ['Kh', 'Qh', '7d', '7c', '3s'],
          "Avete la stessa mano: Re, Regine e il 7 del board come quinta carta. Piatto diviso."),
        vin('scala-bassa', { Tu: ['Ah', 'Kc'], Marco: ['6d', '7s'] }, ['2d', '3s', '4h', '5c', 'Jd'],
          "Tu hai la scala più bassa (A-2-3-4-5), Marco ha 3-4-5-6-7. Fra due scale vince la più alta: vince Marco."),
        ord('ordine-combinazioni', "Dalla più forte alla più debole:",
          ['Poker', 'Colore', 'Scala reale', 'Tris', 'Full'], ['Scala reale', 'Poker', 'Full', 'Colore', 'Tris'],
          "Scala reale, poker, full, colore, tris."),
        vf('combinazioni', "Hai una scala reale.", true, "A-K-Q-J-10 tutte di cuori: la mano più forte del poker!",
          { carte: ['Ah', 'Kh'], board: ['Qh', 'Jh', 'Th', '2c', '2d'] }),
        vf('pareggio', "Se tu e l'avversario avete la stessa scala, vince chi ha il seme più alto.", false,
          "I semi non spareggiano: stessa scala vuol dire piatto diviso."),
        gen('kicker'),
      ],
    },
  ],
  test: [
    ord('ordine-combinazioni', "Dalla più forte alla più debole:",
      ['Coppia', 'Colore', 'Tris', 'Scala'], ['Colore', 'Scala', 'Tris', 'Coppia'],
      "Colore, scala, tris, coppia."),
    comb('combinazioni', ['Kh', 'Kd', '7s', '7c', '2h', '9d', 'Jc'], "Re e 7: doppia coppia."),
    vin('chi-vince', { Tu: ['Ks', 'Js'], Luca: ['Ad', 'Qc'] }, ['Ac', '5s', '7s', '3s', '8d'],
      "Vinci tu: cinque picche, colore. Luca ha solo una coppia d'Assi."),
    vin('kicker', { Tu: ['Qd', 'Jd'], Sara: ['Qh', '9c'] }, ['Qs', '8c', '5h', '3d', '2s'],
      "Coppia di Regine per tutti e due: vinci tu col kicker, il Jack batte il 9."),
  ],
};

// ---------------------------------------------------------------------------
// Unità 3: Come si gioca una mano

const U3 = {
  id: 'u3', numero: 3, titolo: 'Come si gioca una mano',
  descrizione: 'Bui, giri di puntata, azioni e showdown',
  colore: '#3b82c4', icona: '💰', personaggio: 'regina',
  adesivo: 'adesivo-bottone-dealer',
  lezioni: [
    {
      id: 'u3-l1', titolo: 'Bui e bottone', tipo: 'teoria',
      schede: [
        s('regina', 'normale', "Ogni mano ha un bottone: il dischetto 'D' del mazziere. A ogni mano passa al giocatore alla sua sinistra.",
          tav('BTN', 0)),
        s('re', 'normale', "I due giocatori a sinistra del bottone mettono i bui, puntate obbligatorie prima di vedere le carte. Lo small blind (SB) mette mezza puntata, il big blind (BB) una intera.",
          tav('BTN', 1.5, { SB: ['attivo', 0.5], BB: ['attivo', 1] })),
        s('regina', 'pensa', "Perché i bui? Senza, tutti aspetterebbero solo gli Assi. Così nel piatto c'è sempre qualcosa da vincere."),
        s('re', 'pensa', "Da qui in poi contiamo in bb, cioè in big blind. Il BB mette 1 bb, lo SB 0,5 bb: all'inizio nel piatto ci sono 1,5 bb.",
          { numeri: [{ etichetta: 'SB', valore: '0,5bb' }, { etichetta: 'BB', valore: '1bb' }, { etichetta: 'Piatto', valore: '1,5bb' }] }),
      ],
      esercizi: [
        sc('bui', "Chi mette il big blind?", [
          ['Il bottone', false],
          ['Il primo giocatore a sinistra del bottone', false, "Quello è lo small blind."],
          ['Il secondo giocatore a sinistra del bottone', true],
          ['Chi ha vinto la mano prima', false],
        ], "Dopo il bottone vengono lo small blind e poi il big blind."),
        num('bui', "Bui da 0,5 e 1 bb. Quanto c'è nel piatto prima che qualcuno parli?", 1.5, 'bb',
          "0,5 dello small blind + 1 del big blind = 1,5 bb.", tav('BTN', 1.5, { SB: ['attivo', 0.5], BB: ['attivo', 1] })),
        vf('bui', "I bui si mettono solo se hai una buona mano.", false,
          "I bui sono obbligatori e si mettono prima di vedere le carte. Toccano a tutti, a turno."),
        vf('bottone', "Il bottone si sposta di un posto a ogni mano.", true, "Sì, e con lui si spostano anche i bui: così pagano tutti, a turno."),
        sc('bottone', "In che direzione gira il bottone?", [
          ['In senso antiorario', false],
          ['Resta sempre fermo', false],
          ['In senso orario, verso sinistra', true],
          ['Va a chi ha vinto la mano', false],
        ], "Gira in senso orario: a ogni mano passa al giocatore alla sinistra."),
        sc('bui', "Di solito lo small blind è...", [
          ['Uguale al big blind', false],
          ['Metà del big blind', true],
          ['Il doppio del big blind', false],
        ], "Di solito lo small blind è la metà: con BB da 1 euro, SB da 50 centesimi."),
        sc('bui', "Il big blind è 2 euro. Quanto mette di solito lo small blind?", [
          ['1 euro', true],
          ['2 euro', false],
          ['4 euro', false],
          ['Niente', false],
        ], "La metà del big blind: 1 euro."),
      ],
    },
    {
      id: 'u3-l2', titolo: 'Le azioni', tipo: 'teoria',
      premio: 'adesivo-all-in',
      schede: [
        s('regina', 'normale', "Quando tocca a te hai poche scelte. Se nessuno ha ancora puntato: check (passi la parola senza mettere niente) oppure bet (punti)."),
        s('regina', 'normale', "Se qualcuno ha già puntato: fold (lasci le carte e il piatto), call (paghi la stessa cifra) oppure raise (rilanci, cioè metti di più)."),
        s('jack', 'felice', "E poi c'è il mio preferito, l'all-in: spingi al centro tutte le fiche che hai davanti. Da lì non devi più decidere niente fino alla fine della mano."),
        s('re', 'pensa', "Il fold non costa niente quando c'è da pagare. Ma se puoi fare check, non foldare mai: passare la parola è gratis!"),
      ],
      esercizi: [
        sc('azioni', "Nessuno ha puntato prima di te. Cosa NON puoi fare?", [
          ['Check', false],
          ['Bet', false],
          ['Call', true],
          ['All-in', false],
        ], "Non c'è nessuna puntata da pagare, quindi non puoi fare call."),
        sc('azioni', "Luca punta 10. Tu paghi esattamente 10 per restare in gioco. Come si chiama?", [
          ['Check', false],
          ['Call', true],
          ['Raise', false],
          ['Bet', false],
        ], "Pagare la stessa cifra è un call."),
        sc('azioni', "Luca punta 10 e tu metti 30. Che cosa hai fatto?", [
          ['Raise', true],
          ['Call', false],
          ['Bet', false],
          ['Check', false],
        ], "Hai messo più di lui: è un raise, un rilancio. Ora tocca a Luca decidere."),
        vf('azioni', "Se nessuno ha puntato puoi fare check.", true, "Sì: passi la parola senza mettere fiche."),
        vf('azioni', "Foldare quando potresti fare check è una buona idea.", false,
          "Il check è gratis: perché buttare le carte se puoi restare in gioco senza pagare?"),
        ord('azioni', "C'è una puntata da pagare. Ordina le azioni da quella che mette meno fiche a quella che ne mette di più.",
          ['Raise', 'Fold', 'Call'], ['Fold', 'Call', 'Raise'],
          "Fold: zero fiche. Call: quanto la puntata. Raise: più della puntata."),
        sc('azioni', "Se fai fold, cosa succede alle fiche che avevi già messo nel piatto?", [
          ['Ti tornano indietro', false],
          ['Restano nel piatto: le perdi', true],
          ['Vanno al big blind', false],
        ], "Quello che è nel piatto resta lì e va a chi vince la mano."),
        sc('all-in', "Hai 50 fiche davanti e vai all-in. Quante ne metti?", [
          ['25', false],
          ['Quanto il big blind', false],
          ['Le decide l\'avversario', false],
          ['Tutte e 50', true],
        ], "All-in vuol dire tutte le fiche che hai davanti."),
        vf('azioni', "Check vuol dire passare la parola senza mettere fiche.", true, "Esatto. Si può fare solo se nessuno ha puntato prima di te nello stesso giro."),
      ],
    },
    {
      id: 'u3-l3', titolo: 'Quattro giri e lo showdown', tipo: 'teoria',
      schede: [
        s('regina', 'normale', "Una mano ha fino a quattro giri di puntata, detti anche strade: preflop (solo le tue 2 carte), flop, turn e river.",
          { carte: ['Ah', 'Kh'], board: ['Qh', 'Jh', '2c', '7s', '9d'] }),
        s('regina', 'pensa', "Preflop parla per primo il giocatore a sinistra del big blind. I bui hanno già messo fiche, quindi chiudono il giro.",
          tav('UTG', 1.5, { SB: ['attivo', 0.5], BB: ['attivo', 1] })),
        s('jack', 'pensa', "Dal flop in poi cambia: parla per primo il giocatore ancora in gioco più vicino a sinistra del bottone. E il bottone parla per ultimo: il posto migliore!",
          tav('BTN', 6)),
        s('re', 'normale', "Un giro finisce quando tutti hanno messo la stessa cifra, oppure hanno fatto check. Solo allora esce la carta dopo."),
        s('asso', 'festa', "Dopo il river, se restano almeno in due, c'è lo showdown: si girano le carte e vince la mano migliore. Se gli altri foldano prima, vinci senza mostrare niente!"),
      ],
      esercizi: [
        ord('strade', "Metti in ordine i giri di puntata.", ['River', 'Preflop', 'Turn', 'Flop'], ['Preflop', 'Flop', 'Turn', 'River'],
          "Preflop, flop, turn, river."),
        sc('ordine-parola', "Chi parla per primo preflop?", [
          ['Lo small blind', false, "Lo SB parla per primo dal flop in poi, non preflop."],
          ['Il giocatore a sinistra del big blind', true],
          ['Il bottone', false],
          ['Il big blind', false],
        ], "Preflop i bui hanno già messo fiche: parte il giocatore alla sinistra del big blind."),
        sc('ordine-parola', "Al flop sono ancora tutti in gioco. Chi parla per primo?", [
          ['Il giocatore a sinistra del big blind', false],
          ['Il bottone', false],
          ['Lo small blind', true],
          ['Chi ha puntato di più preflop', false],
        ], "Dal flop in poi parte il primo a sinistra del bottone: lo small blind."),
        sc('ordine-parola', "Chi parla per ultimo dal flop in poi (se è ancora in gioco)?", [
          ['Il big blind', false],
          ['Lo small blind', false],
          ['Il bottone', true],
        ], "Il bottone chiude sempre il giro dopo il flop."),
        vf('showdown', "Se tutti foldano alla tua puntata, devi comunque mostrare le carte.", false,
          "No: vinci il piatto e le tue carte restano un segreto."),
        vf('ordine-parola', "Preflop, se nessuno rilancia, il big blind parla per ultimo.", true,
          "Sì: ha già messo la puntata intera, quindi chiude il giro. Può fare check o rilanciare."),
        sc('strade', "Quando esce il turn?", [
          ['Subito dopo il flop, senza puntate', false],
          ['Quando il giro di puntate del flop è finito', true],
          ['Solo se qualcuno ha puntato', false],
        ], "Prima si chiude il giro del flop (tutti in pari o tutti check), poi esce il turn."),
        vf('showdown', "Allo showdown vince chi ha puntato di più.", false, "Allo showdown vince la mano migliore, punto."),
        vin('showdown', { Tu: ['As', 'Qs'], Luca: ['Kd', 'Kc'] }, ['Qd', '8h', '5s', '3c', 'Qh'],
          "Vinci tu: tris di Regine. Luca ha doppia coppia, Re e Regine.", "Showdown! Chi si prende il piatto?"),
      ],
    },
    {
      id: 'u3-l4', titolo: 'Al tavolo', tipo: 'pratica',
      schede: [],
      esercizi: [
        num('piatto', "Bui 0,5/1. Il BTN rilancia a 2,5 bb, lo SB folda, il BB paga. Quanti bb ci sono nel piatto?", 5.5, 'bb',
          "2,5 del BTN + 2,5 del BB + 0,5 dello SB, che li lascia lì quando folda = 5,5 bb.",
          tav('BTN', 5.5, { UTG: ['fold'], HJ: ['fold'], CO: ['fold'], BTN: ['attivo', 2.5], SB: ['fold', 0.5], BB: ['attivo', 2.5] })),
        num('piatto', "Bui 0,5/1. UTG rilancia a 2 bb e tutti foldano, bui compresi. Quanti bb degli altri vince UTG?", 1.5, 'bb',
          "Si prende i bui: 0,5 + 1 = 1,5 bb. I suoi 2 bb tornano a lui."),
        sc('ordine-parola', "Al flop restano lo SB e il BTN. Chi parla per primo?", [
          ['Il BTN', false],
          ['Lo SB', true],
        ], "Dopo il flop parla prima chi è più vicino alla sinistra del bottone: lo SB.",
          tav('BTN', 6, { UTG: ['fold'], HJ: ['fold'], CO: ['fold'], BB: ['fold'] })),
        sc('showdown', "Al river punti e il tuo avversario folda. Cosa succede?", [
          ['Si va comunque allo showdown', false],
          ['Si divide il piatto', false],
          ['Vinci il piatto senza mostrare le carte', true],
        ], "Chi folda rinuncia al piatto: è tuo, e le carte restano coperte."),
        sc('azioni', "Al flop Luca fa check. Tu non vuoi mettere fiche. Cosa fai?", [
          ['Fold', false, "Buttare le carte quando è gratis restare? Mai!"],
          ['Check', true],
          ['Call', false, "Non c'è niente da pagare."],
          ['Raise', false],
        ], "Check anche tu: si vede il turn gratis."),
        sc('strade', "Al turn Luca punta 5 bb e tu paghi. Siete rimasti in due. Cosa succede adesso?", [
          ['Esce il river', true],
          ['Luca deve puntare ancora', false],
          ['Si va subito allo showdown', false],
        ], "Avete messo la stessa cifra: il giro del turn è chiuso, esce il river."),
        vf('showdown', "Dopo l'ultimo giro del river, se restate in due, si girano le carte.", true, "Sì, è lo showdown."),
        vin('showdown', { Tu: ['Jd', 'Tc'], Sara: ['Ah', '2h'] }, ['9s', '8d', 'Qc', 'Kh', '3h'],
          "Vinci tu: con J e 10 fai la scala dal 9 al Re. Sara ha solo quattro cuori e l'Asso: carta alta."),
      ],
    },
    {
      id: 'u3-l5', titolo: 'Ripasso: una mano intera', tipo: 'ripasso',
      schede: [],
      esercizi: [
        ord('strade', "Metti in ordine i giri di puntata.", ['Flop', 'River', 'Preflop', 'Turn'], ['Preflop', 'Flop', 'Turn', 'River'],
          "Preflop, flop, turn, river."),
        sc('bui', "Cosa sono i bui?", [
          ['Le carte coperte', false],
          ['Puntate obbligatorie messe prima di vedere le carte', true],
          ['Le fiche che vinci', false],
        ], "Small blind e big blind: puntate obbligatorie, così nel piatto c'è sempre qualcosa."),
        gen('vincitore-casuale'),
        num('piatto', "Bui 0,5/1. Il CO rilancia a 3 bb, BTN e SB foldano, il BB paga. Quanti bb nel piatto?", 6.5, 'bb',
          "3 del CO + 3 del BB + 0,5 dello SB = 6,5 bb."),
        vf('azioni', "Si fa bet quando qualcuno ha già puntato.", false, "Se qualcuno ha già puntato, mettere di più è un raise. Il bet è la prima puntata del giro."),
        sc('ordine-parola', "Preflop, se nessuno rilancia, chi parla per ultimo?", [
          ['Il bottone', false],
          ['Lo small blind', false],
          ['Il big blind', true],
        ], "Il big blind chiude il giro preflop."),
        vf('strade', "In una mano ci sono al massimo quattro giri di puntata.", true, "Preflop, flop, turn e river."),
        gen('combinazione-casuale'),
      ],
    },
    {
      id: 'u3-l6', titolo: 'Sfida: gioca la mano', tipo: 'sfida',
      schede: [],
      esercizi: [
        num('piatto', "Bui 0,5/1. UTG rilancia a 2 bb, il BTN paga, i bui foldano. Quanti bb nel piatto al flop?", 5.5, 'bb',
          "2 di UTG + 2 del BTN + 0,5 dello SB + 1 del BB = 5,5 bb."),
        sc('azioni', "Al flop lo SB fa check, il BB punta 3 bb. Tocca al BTN: cosa può fare?", [
          ['Check o bet', false, "C'è già una puntata: non si può fare check."],
          ['Fold, call o raise', true],
          ['Solo call', false],
        ], "Davanti a una puntata le scelte sono sempre tre: fold, call o raise."),
        vf('bui', "Al tavolo da 6, lo small blind siede subito a sinistra del bottone.", true, "Sì: bottone, poi SB, poi BB."),
        vin('chi-vince', { Tu: ['Ad', 'Kd'], Luca: ['Qs', 'Qd'], Marco: ['7c', '6c'] }, ['Kc', 'Qh', '8c', '5c', '2s'],
          "Vince Marco con colore di fiori. Luca ha tris di Regine, tu coppia di Re.", "Tre giocatori allo showdown: chi vince?"),
        sc('strade', "Al turn tutti fanno check. Cosa succede?", [
          ['La mano finisce', false],
          ['Esce il river', true],
          ['Si rifà il turn', false],
        ], "Tutti check: il giro è chiuso ed esce l'ultima carta, il river."),
        vf('all-in', "In due giocatori: se vai all-in e l'altro paga, nessuno dei due deve più decidere niente in quella mano.", true,
          "Le fiche sono tutte in mezzo: escono le carte che mancano e si va allo showdown."),
        gen('vincitore-casuale'),
        sc('azioni', "Preflop UTG folda e il CO mette 2,5 bb. Che azione ha fatto?", [
          ['Check', false],
          ['Call', false],
          ['Raise', true],
          ['Fold', false],
        ], "Il big blind conta come una puntata: metterci sopra di più è un raise. Entrare per primi così si chiama apertura."),
      ],
    },
  ],
  test: [
    sc('azioni', "C'è una puntata e non vuoi giocare la mano. Cosa fai?", [
      ['Check', false, "Con una puntata da pagare il check non si può fare."],
      ['Fold', true],
      ['Call', false],
    ], "Fold: lasci le carte e non metti altre fiche."),
    num('piatto', "Bui 0,5/1. Il BTN apre a 2,5 bb e i bui foldano. Quanti bb c'erano nel piatto alla fine?", 4, 'bb',
      "2,5 del BTN + 0,5 + 1 dei bui = 4 bb. Il BTN se li prende tutti."),
    ord('strade', "Metti in ordine i giri di puntata.", ['Turn', 'Preflop', 'River', 'Flop'], ['Preflop', 'Flop', 'Turn', 'River'],
      "Preflop, flop, turn, river."),
    sc('ordine-parola', "Chi parla per ultimo dal flop in poi?", [
      ['Lo small blind', false],
      ['Il bottone', true],
      ['Il big blind', false],
    ], "Il bottone parla sempre per ultimo dopo il flop."),
  ],
};

// ---------------------------------------------------------------------------
// Unità 4: Le posizioni

const U4 = {
  id: 'u4', numero: 4, titolo: 'Le posizioni',
  descrizione: 'UTG, HJ, CO, BTN e bui: chi parla quando, e perché conta',
  colore: '#8e5bd0', icona: '🪑', personaggio: 'jack',
  adesivo: 'adesivo-in-posizione',
  lezioni: [
    {
      id: 'u4-l1', titolo: 'Sei posti al tavolo', tipo: 'teoria',
      schede: [
        s('regina', 'normale', "Al tavolo da 6 ogni posto ha un nome. C'è il bottone (BTN), e alla sua sinistra small blind (SB) e big blind (BB).",
          tav('BTN', 1.5, { SB: ['attivo', 0.5], BB: ['attivo', 1] })),
        s('regina', 'pensa', "Poi, sempre a sinistra: UTG (under the gun, 'sotto tiro': parla per primo preflop), HJ (hijack) e CO (cutoff, subito prima del bottone).",
          tav('UTG', 1.5, { SB: ['attivo', 0.5], BB: ['attivo', 1] })),
        s('re', 'normale', "Ordine di parola. Preflop: UTG, HJ, CO, BTN, SB, BB. Dal flop in poi: SB, BB, UTG, HJ, CO, BTN."),
        s('jack', 'felice', "I posti girano col bottone: a ogni mano sei in un posto diverso. Impara a riconoscerli al volo, ti servirà per tutto il resto!"),
      ],
      esercizi: [
        ord('posizioni', "Ordina i posti come parlano preflop, dal primo all'ultimo.",
          ['BTN', 'UTG', 'BB', 'CO', 'SB', 'HJ'], ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
          "Preflop: UTG, HJ, CO, BTN, SB, BB. I bui chiudono perché hanno già messo fiche."),
        ord('posizioni', "Ordina i posti come parlano dal flop in poi, dal primo all'ultimo.",
          ['UTG', 'BTN', 'SB', 'CO', 'BB', 'HJ'], ['SB', 'BB', 'UTG', 'HJ', 'CO', 'BTN'],
          "Dopo il flop si parte dallo SB e si chiude col bottone."),
        sc('posizioni', "Chi siede subito prima del bottone (alla sua destra)?", [
          ['SB', false, "Lo SB è subito dopo, alla sinistra."],
          ['CO', true],
          ['UTG', false],
          ['BB', false],
        ], "Il cutoff (CO): parla subito prima del bottone."),
        sc('posizioni', "Chi parla per primo preflop?", [
          ['SB', false],
          ['BTN', false],
          ['UTG', true],
          ['BB', false],
        ], "UTG, 'sotto tiro': è il primo a decidere, senza sapere niente degli altri."),
        sc('posizioni', "Chi parla per ultimo dal flop in poi?", [
          ['BB', false],
          ['BTN', true],
          ['CO', false],
          ['SB', false],
        ], "Il bottone chiude sempre i giri dopo il flop."),
        vf('posizioni', "Il CO parla subito prima del bottone.", true, "Sì, cutoff vuol dire proprio quello che 'taglia' la strada al bottone."),
        vf('posizioni', "Se sei UTG sei anche il bottone.", false, "UTG è il primo a sinistra del big blind, dall'altra parte del tavolo."),
        sc('posizioni', "Sei in HJ. Preflop, quanti giocatori parlano dopo di te?", [
          ['2', false],
          ['3', false],
          ['4', true],
          ['5', false, "5 è per UTG."],
        ], "Dopo l'HJ parlano CO, BTN, SB e BB: quattro giocatori.", tav('HJ', 1.5, { SB: ['attivo', 0.5], BB: ['attivo', 1] })),
      ],
    },
    {
      id: 'u4-l2', titolo: 'Parlare per ultimi', tipo: 'teoria',
      schede: [
        s('jack', 'felice', "Il mio segreto preferito: parlare per ultimo è un superpotere. Quando tocca a te, sai già cosa hanno fatto gli altri."),
        s('jack', 'pensa', "Se l'avversario fa check, spesso non ha niente di forte: puoi puntare e prenderti il piatto. Se punta forte, puoi lasciar perdere spendendo poco."),
        s('re', 'normale', "Chi parla per ultimo decide anche quanto cresce il piatto: check per vedere la carta dopo gratis, oppure bet per farlo salire."),
        s('regina', 'normale', "Si dice 'in posizione' (IP) quando parli dopo l'avversario al flop, turn e river; 'fuori posizione' (OOP) quando parli prima. Il BTN è sempre in posizione.",
          tav('BTN', 6, { UTG: ['fold'], HJ: ['fold'], CO: ['fold'], SB: ['fold'] })),
      ],
      esercizi: [
        sc('in-posizione', "Al flop restate tu, al BTN, e il BB. Chi è in posizione?", [
          ['Il BB', false],
          ['Tu, al BTN', true],
          ['Nessuno dei due', false],
        ], "Dopo il flop il bottone parla per ultimo: sei in posizione.",
          tav('BTN', 5.5, { UTG: ['fold'], HJ: ['fold'], CO: ['fold'], SB: ['fold'] })),
        sc('in-posizione', "Al flop restano HJ e CO. Chi è in posizione?", [
          ['L\'HJ', false],
          ['Il CO', true],
        ], "Il CO parla dopo l'HJ: è lui in posizione."),
        sc('in-posizione', "Restano SB e BB. Chi è in posizione dopo il flop?", [
          ['Lo SB', false, "Lo SB parla per primo dopo il flop."],
          ['Il BB', true],
        ], "Fra i due bui parla prima lo SB: il BB è in posizione."),
        vf('in-posizione', "Essere in posizione vuol dire parlare per primi.", false, "Il contrario: sei in posizione quando parli dopo l'avversario."),
        vf('in-posizione', "Dopo il flop, il bottone è in posizione contro tutti.", true, "Sì: dal flop in poi parla sempre per ultimo."),
        sc('in-posizione', "Perché è un vantaggio parlare per ultimi?", [
          ['Ricevi carte migliori', false, "Le carte sono a caso per tutti."],
          ['Vedi cosa fanno gli altri prima di decidere', true],
          ['Paghi meno bui', false],
        ], "Più informazioni hai quando decidi, meno sbagli."),
        vf('in-posizione', "In posizione, se l'avversario fa check, puoi fare check anche tu e vedere la carta dopo gratis.", true,
          "Sì: sei tu a chiudere il giro, quindi decidi se far crescere il piatto o no."),
        sc('in-posizione', "Quale posto è fuori posizione contro tutti dopo il flop?", [
          ['BB', false, "Il BB è in posizione sullo SB."],
          ['SB', true],
          ['UTG', false],
          ['BTN', false],
        ], "Lo SB parla per primo dal flop in poi: è sempre fuori posizione."),
      ],
    },
    {
      id: 'u4-l3', titolo: 'Quali mani aprire, e da dove', tipo: 'teoria',
      schede: [
        s('jack', 'normale', "Aprire vuol dire entrare per primi nel piatto con un rilancio. Entrare pagando solo il big blind (limp) di solito è un errore: meglio rilanciare o foldare."),
        s('re', 'pensa', "Da UTG hai 5 giocatori dietro: è probabile che uno abbia una gran mano, e dopo il flop sarai spesso fuori posizione. Apri poche mani: circa una su sei.",
          tav('UTG', 1.5, { SB: ['attivo', 0.5], BB: ['attivo', 1] })),
        s('re', 'felice', "Dal BTN dietro hai solo i bui, e dopo il flop sarai in posizione: puoi aprire molte più mani, circa due su cinque.",
          tav('BTN', 1.5, { UTG: ['fold'], HJ: ['fold'], CO: ['fold'], SB: ['attivo', 0.5], BB: ['attivo', 1] })),
        s('regina', 'normale', "Le mani migliori: coppie alte, Assi con un buon kicker, carte alte dello stesso seme (la s di AKs vuol dire suited). Carte basse e scollegate, come 72o, si foldano.",
          { griglia: { evidenzia: ['AA', 'KK', 'QQ', 'JJ', 'AKs', 'AKo', 'AQs', 'AQo', 'KQs'] } }),
        s('asso', 'festa', "Regola d'oro: più giocatori hai dietro, più stretto apri. Più sei vicino al bottone, più largo apri!"),
      ],
      esercizi: [
        vf('range-posizione', "Dal bottone si aprono più mani che da UTG.", true,
          "Sì: dal bottone hai dietro solo i bui e dopo il flop sarai in posizione."),
        sc('range-posizione', "Da dove si apre il range più stretto?", [
          ['CO', false],
          ['BTN', false],
          ['UTG', true],
          ['SB', false],
        ], "Da UTG hai tutti dietro: si aprono solo le mani migliori."),
        apri('UTG', '98s', "Da UTG 98s si folda: con 5 giocatori dietro servono mani più forti. Dal CO in poi invece si apre."),
        apri('BTN', 'K9o', "Dal bottone K9o si apre: dietro ci sono solo i bui e giocherai in posizione."),
        sc('range-posizione', "Con QJo (Q e J di semi diversi), cosa fai se tutti foldano fino a te?", [
          ['La apri da UTG, la foldi dal BTN', false],
          ['La apri dal BTN, la foldi da UTG', true],
          ['La apri sempre, da qualsiasi posto', false],
          ['La foldi sempre', false],
        ], "QJo è una mano di media forza: da UTG è troppo poco, dal bottone è un'apertura facile."),
        vf('range-posizione', "72o (7 e 2 di semi diversi) si apre volentieri anche da UTG.", false,
          "72o è una delle mani peggiori: si folda da UTG, e in pratica anche da tutti gli altri posti."),
        gen('preflop-apertura', { hero: 'BTN' }),
        gen('preflop-apertura', { hero: 'UTG' }),
        sc('mani-preflop', "Cosa vuol dire la 's' in AKs?", [
          ['Che le carte sono forti (strong)', false],
          ['Che le due carte sono dello stesso seme (suited)', true],
          ['Che è una coppia', false],
          ['Che le carte sono di semi diversi', false, "Quello si scrive con la o: AKo, offsuit."],
        ], "s = suited, stesso seme. o = offsuit, semi diversi. Le coppie non hanno lettera: AA, 77."),
      ],
    },
    {
      id: 'u4-l4', titolo: 'Apri o passi?', tipo: 'pratica',
      schede: [],
      esercizi: [
        gen('preflop-apertura', { hero: 'UTG' }),
        gen('preflop-apertura', { hero: 'HJ' }),
        gen('preflop-apertura', { hero: 'CO' }),
        apri('CO', 'A9o', "Dal CO A9o si apre: un Asso con un kicker discreto, e dietro restano solo tre giocatori."),
        apri('UTG', 'K9o', "Da UTG K9o si folda: con tutti dietro, un Re con kicker medio finisce spesso dominato da mani migliori."),
        gen('preflop-apertura', { hero: 'BTN' }),
        apri('BTN', '76s', "Dal bottone 76s si apre: carte collegate dello stesso seme, e giocherai in posizione."),
        gen('preflop-apertura', { hero: 'SB' }),
      ],
    },
    {
      id: 'u4-l5', titolo: 'Ripasso: posti e aperture', tipo: 'ripasso',
      schede: [],
      esercizi: [
        ord('posizioni', "Ordina i posti come parlano preflop, dal primo all'ultimo.",
          ['SB', 'CO', 'UTG', 'BB', 'HJ', 'BTN'], ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
          "UTG, HJ, CO, BTN, SB, BB."),
        sc('in-posizione', "Al flop restano UTG e BTN. Chi parla per primo?", [
          ['UTG', true],
          ['BTN', false],
        ], "UTG parla prima, il bottone dopo: il BTN è in posizione."),
        gen('vincitore-casuale'),
        gen('preflop-apertura', { hero: 'CO' }),
        vf('in-posizione', "Il big blind parla per ultimo preflop, ma dopo il flop parla quasi sempre fra i primi.", true,
          "Sì: preflop chiude il giro, dal flop in poi parla subito dopo lo SB."),
        num('piatto', "Bui 0,5/1. L'HJ apre a 2,5 bb, il CO paga, tutti gli altri foldano. Quanti bb nel piatto al flop?", 6.5, 'bb',
          "2,5 + 2,5 + 0,5 + 1 = 6,5 bb."),
        sc('range-posizione', "Più o meno, quante mani apre un buon giocatore da UTG?", [
          ['Quasi tutte', false],
          ['Una su due', false],
          ['Circa una su sei', true],
          ['Solo AA', false],
        ], "Circa una mano su sei: coppie medie e alte, Assi buoni, carte alte."),
        gen('combinazione-casuale'),
      ],
    },
    {
      id: 'u4-l6', titolo: 'Sfida: il tavolo è tuo', tipo: 'sfida',
      schede: [],
      esercizi: [
        gen('preflop-apertura', { hero: 'BTN' }),
        gen('preflop-apertura', { hero: 'UTG' }),
        apri('HJ', 'T9s', "Dall'HJ T9s si apre: carte collegate e dello stesso seme, e dietro restano solo quattro giocatori."),
        sc('in-posizione', "Al flop restano CO e BB. Chi è in posizione?", [
          ['Il BB', false],
          ['Il CO', true],
        ], "Dopo il flop il BB parla prima del CO: il CO è in posizione."),
        ord('posizioni', "Ordina i posti come parlano dal flop in poi, dal primo all'ultimo.",
          ['CO', 'BB', 'BTN', 'UTG', 'SB', 'HJ'], ['SB', 'BB', 'UTG', 'HJ', 'CO', 'BTN'],
          "SB, BB, UTG, HJ, CO, BTN."),
        vf('range-posizione', "Dal CO si aprono più mani che da UTG, ma meno che dal BTN.", true,
          "Esatto: più ti avvicini al bottone, più mani apri."),
        gen('vincitore-casuale'),
        sc('range-posizione', "Tutti foldano fino a te, in UTG. Quale di queste mani apri?", [
          ['7♥ 2♣ (72o)', false],
          ['J♠ 8♦ (J8o)', false],
          ['A♠ K♦ (AKo)', true],
          ['10♣ 8♥ (T8o)', false],
        ], "AKo è una delle mani migliori: si apre da qualsiasi posto. Le altre da UTG si foldano."),
        gen('preflop-apertura', { hero: 'SB' }),
      ],
    },
  ],
  test: [
    ord('posizioni', "Ordina i posti come parlano preflop, dal primo all'ultimo.",
      ['CO', 'BB', 'UTG', 'SB', 'BTN', 'HJ'], ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
      "UTG, HJ, CO, BTN, SB, BB."),
    sc('in-posizione', "Dopo il flop restano SB e BTN. Chi è in posizione?", [
      ['Lo SB', false],
      ['Il BTN', true],
    ], "Il bottone parla per ultimo: è in posizione."),
    vf('range-posizione', "Da UTG conviene aprire meno mani che dal bottone.", true,
      "Sì: da UTG hai tutti dietro e giochi spesso fuori posizione."),
    sc('range-posizione', "Tutti foldano fino a te, in UTG. Quale di queste mani apri?", [
      ['9♦ 4♣ (94o)', false],
      ['Q♠ Q♥ (QQ)', true],
      ['K♣ 3♦ (K3o)', false],
      ['8♥ 5♠ (85o)', false],
    ], "QQ è una delle coppie più forti: si apre sempre. Le altre da UTG si foldano."),
  ],
};

export const UNITA = [U1, U2, U3, U4];
