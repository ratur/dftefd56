// Percorso, unità 1-3: per chi non ha mai giocato.
// Le carte e le combinazioni, come si gioca una mano, perché conta la posizione.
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

// ---------------------------------------------------------------------------
// Unità 1: Le carte e le combinazioni

const U1 = {
  id: 'u1', numero: 1, titolo: 'Le carte e le combinazioni',
  descrizione: 'Due carte tue, cinque di tutti, e chi batte chi',
  colore: '#3fa36b', icona: '🂡', personaggio: 'regina',
  adesivo: 'adesivo-primo-mazzo',
  lezioni: [
    {
      id: 'u1-l1', titolo: 'Due carte tue, cinque di tutti', tipo: 'teoria',
      schede: [
        s('regina', 'felice', "Benvenuto al tavolo! Sono la Regina di Picche. Un piatto si vince in due modi: con la mano migliore, oppure convincendo tutti gli altri a lasciare.",
          { carte: ['As', 'Kh'] }),
        s('regina', 'normale', "Ricevi 2 carte coperte, solo tue. Al centro escono 5 carte scoperte, di tutti: prima 3 insieme (il flop), poi 1 (il turn), poi l'ultima (il river).",
          { carte: ['Ah', 'Kh'], board: ['Qh', 'Jh', '2c', '7s', '9d'] }),
        s('re', 'pensa', "Alla fine hai 7 carte, ma ne contano solo 5: le migliori. Puoi usarne 2 tue e 3 del tavolo, 1 e 4, o anche nessuna tua."),
        s('asso', 'felice', "Esempio! Hai K♥ Q♠ e sul tavolo c'è un K: coppia di Re. Le altre tre carte che contano sono le più alte rimaste: Q, 9 e 7.",
          { carte: ['Kh', 'Qs'], board: ['Kd', '7c', '2h', '9s', '4d'] }),
        s('regina', 'normale', "Due note e si comincia. L'Asso è la carta più alta, poi K, Q, J e 10, che si scrive anche T. I semi invece valgono tutti uguale.",
          { carte: ['Ts', 'Ac'] }),
      ],
      esercizi: [
        sc('board', "A che punto della mano siamo?", [
          ['Al flop', false, "Al flop le carte comuni sono 3, qui sono 4."],
          ['Al turn', true],
          ['Al river', false, "Al river le carte comuni sono 5."],
          ['Prima del flop', false],
        ], "4 carte comuni: flop (3) più turn (1). Manca ancora il river.",
          { carte: ['9s', '9h'], board: ['Kd', '4c', 'Jd', '2s'] }),
        sc('cinque-carte', "Che coppia hai?", [
          ['Coppia di 10', false],
          ['Coppia di 2', false],
          ['Coppia di Re', true],
          ['Nessuna coppia', false],
        ], "I due Re sono sul tavolo: la coppia ce l'hai tu, ma ce l'hanno anche tutti gli altri.",
          { carte: ['Th', '2c'], board: ['Kh', 'Ks', '9d', '5c', '3h'] }),
        vf('cinque-carte', "Devi usare per forza tutte e due le tue carte coperte.", false,
          "Puoi usarne 2, 1 o nessuna: conta solo la mano di 5 carte migliore."),
        sc('cinque-carte', "Quante delle tue carte fanno parte delle 5 migliori?", [
          ['2', false, "Il 2 è più basso di tutte le carte del tavolo: non entra."],
          ['1', true],
          ['0', false, "Senza il tuo Asso non avresti la coppia di Assi."],
        ], "Solo l'Asso: fa coppia con l'A♥. Le altre tre carte migliori sono J, 10 e 9 del tavolo.",
          { carte: ['Ac', '2d'], board: ['Ah', 'Jc', '9s', '7d', 'Tc'] }),
        sc('cinque-carte', "Quali sono le tue 5 carte migliori?", [
          ['J♦ J♠ 4♠ A♥ 8♣', false, "Il 4 è più basso del 6 del tavolo."],
          ['J♠ A♥ 8♣ 6♦ 2♥', false, "Così perdi la coppia di Jack."],
          ['J♦ 4♠ A♥ 8♣ 6♦', false],
          ['J♦ J♠ A♥ 8♣ 6♦', true],
        ], "Coppia di Jack, poi A, 8 e 6. Il tuo 4 resta fuori.",
          { carte: ['Jd', '4s'], board: ['Js', 'Ah', '8c', '6d', '2h'] }),
        sc('cinque-carte', "Che coppia hai?", [
          ['Coppia di Assi', false, "L'Asso è uno solo."],
          ['Coppia di Regine', false],
          ['Nessuna coppia', true],
          ['Coppia di Re', false],
        ], "Belle carte, ma nessuna si ripete: hai solo l'Asso come carta più alta.",
          { carte: ['Ad', 'Kc'], board: ['Qs', '9h', '4c', '2d', '6h'] }),
        vf('cinque-carte', "Con questo board, un avversario può avere una mano migliore della tua.", false,
          "Sul tavolo c'è già la mano più forte che esista, 10-J-Q-K-A di picche. La giocano tutti: il piatto si divide.",
          { carte: ['2c', '3d'], board: ['As', 'Ks', 'Qs', 'Js', 'Ts'] }),
      ],
    },
    {
      id: 'u1-l2', titolo: 'Dalla coppia alla scala', tipo: 'teoria',
      schede: [
        s('asso', 'festa', "Adesso arriva il bello: le combinazioni! Partiamo dal basso. Carta alta: non hai fatto niente. Coppia: due carte dello stesso valore, come questi due 8.",
          { carte: ['8h', '8c'], board: ['Ks', '5d', '2c'] }),
        s('regina', 'normale', "Doppia coppia: due coppie diverse. Qui hai Re e 5.",
          { carte: ['Kh', '5s'], board: ['Kd', '5c', '9h'] }),
        s('regina', 'pensa', "Tris: tre carte dello stesso valore. Se la coppia ce l'hai in mano e la terza esce sul tavolo si chiama 'set', ed è difficile da vedere per gli altri.",
          { carte: ['7h', '7d'], board: ['7s', 'Qc', '3d'] }),
        s('asso', 'felice', "Scala: cinque carte in fila, di semi qualsiasi. Batte il tris!",
          { carte: ['5h', '6s'], board: ['7d', '8c', '9h'] }),
      ],
      esercizi: [
        comb('combinazioni', ['Kh', '5s', 'Kd', '5c', '9h', '2s', 'Jc'], "Due Re e due 5: doppia coppia, con il Jack come quinta carta."),
        vin('chi-vince', { Tu: ['Qh', 'Qs'], Luca: ['Ac', 'Kd'] }, ['Js', '8c', '4d', '2h', '6s'],
          "Vinci tu: la tua coppia di Regine batte la carta alta di Luca, anche se lui ha l'Asso."),
        comb('combinazioni', ['5h', '6s', '7d', '8c', '9h', '9d', '2s'], "Vedi la coppia di 9? C'è di meglio: 5-6-7-8-9 in fila, è una scala."),
        vf('combinazioni', "Hai una coppia.", false, "Nessuna carta si ripete: hai solo carta alta, all'Asso.",
          { carte: ['Ah', 'Jd'], board: ['Qs', '9c', '5h', '3d', '2s'] }),
        vin('chi-vince', { Tu: ['9c', '9d'], Sara: ['Ah', 'Kh'] }, ['Ks', '7h', '5c', '2d', 'Jc'],
          "Vince Sara: ha fatto coppia di Re col tavolo, e una coppia di Re batte una coppia di 9."),
        comb('combinazioni', ['Td', '4h', 'Ts', 'Tc', 'Ad', '8s', '2h'], "Tre 10: è un tris."),
        vin('chi-vince', { Tu: ['6h', '5c'], Luca: ['9s', '9d'] }, ['7d', '8s', '9h', '2c', 'Kd'],
          "Vinci tu: 5-6-7-8-9 è una scala, e batte il tris di 9 di Luca."),
        ord('ordine-combinazioni', "Dalla più forte alla più debole:",
          ['Coppia', 'Tris', 'Scala', 'Doppia coppia'], ['Scala', 'Tris', 'Doppia coppia', 'Coppia'],
          "Scala, tris, doppia coppia, coppia. Quella che inganna di più è la doppia coppia: perde contro il tris."),
      ],
    },
    {
      id: 'u1-l3', titolo: 'Dal colore alla scala reale', tipo: 'teoria',
      premio: 'adesivo-scala-reale',
      schede: [
        s('regina', 'normale', "Colore: cinque carte dello stesso seme, in qualsiasi ordine. Batte la scala.",
          { carte: ['Ah', '9h'], board: ['Kh', '6h', '2h'] }),
        s('regina', 'normale', "Full: un tris più una coppia, come tre Jack e due 4. Batte il colore. E il poker, quattro carte uguali, batte il full.",
          { carte: ['Jh', 'Jd'], board: ['Js', '4c', '4d'] }),
        s('asso', 'festa', "In cima: la scala colore, cinque carte in fila e tutte dello stesso seme. La più alta, 10-J-Q-K-A, è la scala reale!",
          { carte: ['As', 'Ks'], board: ['Qs', 'Js', 'Ts'] }),
        s('re', 'pensa', "Non serve impararle a memoria: più una mano è rara, più vale. Dall'alto: scala colore, poker, full, colore, scala, tris, doppia coppia, coppia, carta alta."),
      ],
      esercizi: [
        comb('combinazioni', ['Ah', '9h', 'Kh', '6h', '2h', 'Qs', 'Qd'], "Cinque cuori: colore. C'è anche una coppia di Regine, ma il colore vale molto di più."),
        vin('chi-vince', { Tu: ['Ac', 'Qc'], Marco: ['Th', '9d'] }, ['Jc', '8c', '7s', '2c', '6h'],
          "Vinci tu: hai colore di fiori. Marco ha una scala (7-8-9-10-J), ma il colore la batte."),
        comb('combinazioni', ['Qd', 'Qh', 'Qs', '3c', '3d', '9h', 'Kd'], "Tre Regine e due 3: full."),
        vf('combinazioni', "Hai un colore.", false, "I cuori sono solo quattro: ne serve ancora uno. Per ora hai carta alta.",
          { carte: ['Ah', '9h'], board: ['Kh', '6h', '2s', 'Qc', '3d'] }),
        vin('chi-vince', { Tu: ['5c', '5d'], Luca: ['Ah', 'Kh'] }, ['5h', 'Qh', '9h', 'Qs', '2c'],
          "Luca ha colore all'Asso, ma tu hai full: tre 5 e due Regine. Vinci tu!"),
        sc('combinazioni', "Che combinazione hai?", [
          ['Full', false, "Quattro Re valgono più di un full."],
          ['Poker', true],
          ['Tris', false],
          ['Doppia coppia', false],
        ], "Quattro Re: poker! I due 5 del tavolo non servono.",
          { carte: ['Kh', 'Kc'], board: ['Ks', 'Kd', '5h', '5c', '2s'] }),
        sc('combinazioni', "Che combinazione hai?", [
          ['Colore', false, "È colore, ma anche in fila: meglio ancora!"],
          ['Scala', false],
          ['Scala colore', true],
          ['Doppia coppia', false],
        ], "6-7-8-9-10 tutte di quadri: scala colore!",
          { carte: ['Td', '9d'], board: ['8d', '7d', '6d', 'Kc', 'Ks'] }),
        ord('ordine-combinazioni', "Dalla più forte alla più debole:",
          ['Scala', 'Poker', 'Colore', 'Tris', 'Full'], ['Poker', 'Full', 'Colore', 'Scala', 'Tris'],
          "Poker, full, colore, scala, tris."),
      ],
    },
    {
      id: 'u1-l4', titolo: 'Kicker e piatto diviso', tipo: 'teoria',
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
        ], "Coppia d'Assi per entrambi, e anche il Re del tavolo è di tutti. Si arriva alla quarta carta: il tuo Jack batte il 10.",
          { mani: [{ nome: 'Tu', carte: ['Ah', 'Jc'] }, { nome: 'Luca', carte: ['As', 'Td'] }], board: ['Ac', 'Kd', '8h', '5s', '2c'] }),
        vin('pareggio', { Tu: ['Ks', 'Qs'], Sara: ['Kd', 'Qc'] }, ['Kh', 'Qh', '7d', '7c', '3s'],
          "Avete la stessa mano: Re, Regine e il 7 del tavolo come quinta carta. Piatto diviso."),
      ],
    },
    {
      id: 'u1-l5', titolo: 'I casi trappola', tipo: 'teoria',
      premio: 'adesivo-ruota',
      schede: [
        s('jack', 'felice', "La mia lezione preferita: le trappole! Prima: la scala più bassa è A-2-3-4-5. Qui l'Asso fa da 1.",
          { carte: ['Ah', '2c'], board: ['3d', '4s', '5h'] }),
        s('jack', 'pensa', "Ma l'Asso fa da 1 o da carta più alta, mai da ponte: Q-K-A-2-3 non è una scala!",
          { board: ['Qd', 'Kc', 'Ah', '2s', '3d'] }),
        s('regina', 'pensa', "Due coppie sul tavolo? Allora tutti hanno almeno doppia coppia. Chi ha una coppia più alta in mano vince; se no decide il kicker.",
          { board: ['Jc', 'Jd', '6h', '6s', '2c'] }),
        s('re', 'normale', "Quattro carte dello stesso seme sul tavolo: basta una carta di quel seme per fare colore. E fra due colori vince quello con la carta più alta.",
          { carte: ['Th', 'Ac'], board: ['Kh', '9h', '6h', '3h', 'Qc'] }),
        s('asso', 'sorpresa', "Ultima: un tris sul tavolo non è 'tuo', ce l'hanno tutti! Per battere gli altri ti serve un kicker migliore, o qualcosa di più.",
          { board: ['9s', '9h', '9d', 'Kc', '4s'] }),
      ],
      esercizi: [
        vf('scala-bassa', "Hai una scala.", false,
          "Q-K-A-2-3 non vale: l'Asso non fa da ponte. E per A-K-Q-J-10 ti manca il 10. Hai solo carta alta.",
          { carte: ['Ah', '2s'], board: ['Qd', 'Kc', '3h', 'Jd', '7s'] }),
        vin('scala-bassa', { Tu: ['Ah', '2d'], Luca: ['Js', 'Jd'] }, ['3c', '4s', '5h', 'Kd', 'Jh'],
          "Vinci tu: A-2-3-4-5 è una scala e batte il tris di Jack di Luca."),
        vin('colore-scala', { Tu: ['9h', 'Td'], Sara: ['Ac', '4c'] }, ['Jc', 'Qd', 'Kc', '2c', '8s'],
          "Vince Sara: ha colore di fiori. La tua scala dal 9 al Re è bella, ma il colore la batte."),
        vin('board-doppia', { Tu: ['Ah', '3d'], Marco: ['Qs', 'Qc'] }, ['Jc', 'Jd', '6h', '6s', '2c'],
          "Vince Marco: con le sue Regine gioca Q-Q-J-J. Tu giochi J-J-6-6 con l'Asso, ma le coppie contano prima del kicker."),
        vin('board-tris', { Tu: ['Ah', '5d'], Luca: ['Kd', 'Qh'] }, ['9s', '9h', '9d', '7c', '4s'],
          "Il tris di 9 è di tutti. Contano le due carte dopo: tu hai A-7, Luca K-Q. L'Asso è più alto: vinci tu."),
        vin('colore-board', { Tu: ['2h', 'Ad'], Sara: ['Jh', 'Kc'] }, ['Kh', '9h', '6h', '3h', 'Qc'],
          "Tutti e due avete colore di cuori, ma Sara ci mette il Jack e tu solo il 2. Vince Sara."),
        sc('pareggio', "Chi vince?", [
          ['Tu', false, "Il tuo 2 non entra nelle 5 carte."],
          ['Marco', false, "Il suo 9 non entra nelle 5 carte."],
          ['Pareggio', true],
        ], "Tutti e due avete 10-J-Q-K-A: la scala è già tutta sul tavolo. Piatto diviso.",
          { mani: [{ nome: 'Tu', carte: ['Ad', '2c'] }, { nome: 'Marco', carte: ['Ac', '9h'] }], board: ['Ah', 'Kh', 'Qc', 'Js', 'Td'] }),
      ],
    },
    {
      id: 'u1-l6', titolo: 'Sfida: chi vince?', tipo: 'sfida',
      schede: [],
      esercizi: [
        gen('vincitore-casuale', { giocatori: 2 }),
        vin('chi-vince', { Tu: ['Jh', 'Jc'], Marco: ['Ad', 'Ks'] }, ['Ac', '8d', '8s', '3h', '5c'],
          "Vince Marco: ha Assi e 8, tu Jack e 8. Conta la coppia più alta."),
        gen('combinazione-casuale'),
        vin('scala-bassa', { Tu: ['Ah', 'Kc'], Marco: ['6d', '7s'] }, ['2d', '3s', '4h', '5c', 'Jd'],
          "Tu hai la scala più bassa (A-2-3-4-5), Marco ha 3-4-5-6-7. Fra due scale vince la più alta: vince Marco."),
        vin('chi-vince', { Tu: ['Td', 'Tc'], Luca: ['Ah', 'Qs'], Sara: ['8s', '7s'] }, ['Ts', '9s', '2h', 'Kd', '6s'],
          "Sorpresa! Vince Sara: 6-7-8-9-10 tutte di picche, scala colore. Il tuo tris di 10 non basta.",
          "Tre giocatori alla fine: chi vince?"),
        gen('kicker'),
        gen('vincitore-casuale', { giocatori: 3 }),
      ],
    },
  ],
  test: [
    sc('cinque-carte', "Che coppia hai?", [
      ['Coppia di Re', false],
      ['Coppia di 3', false],
      ['Coppia di 9', true],
      ['Nessuna coppia', false],
    ], "Il tuo 9 fa coppia con il 9♠ del tavolo.", { carte: ['9d', '3c'], board: ['9s', 'Kh', '6c', '2d', 'Jh'] }),
    ord('ordine-combinazioni', "Dalla più forte alla più debole:",
      ['Coppia', 'Colore', 'Tris', 'Scala'], ['Colore', 'Scala', 'Tris', 'Coppia'],
      "Colore, scala, tris, coppia."),
    vin('chi-vince', { Tu: ['Ks', 'Js'], Luca: ['Ad', 'Qc'] }, ['Ac', '5s', '7s', '3s', '8d'],
      "Vinci tu: cinque picche, colore. Luca ha solo una coppia d'Assi."),
    vin('kicker', { Tu: ['Qd', 'Jd'], Sara: ['Qh', '9c'] }, ['Qs', '8c', '5h', '3d', '2s'],
      "Coppia di Regine per tutti e due: vinci tu col kicker, il Jack batte il 9."),
  ],
};

// ---------------------------------------------------------------------------
// Unità 2: Come si gioca una mano

const U2 = {
  id: 'u2', numero: 2, titolo: 'Come si gioca una mano',
  descrizione: 'Bui, giri di puntata, azioni e showdown',
  colore: '#3b82c4', icona: '💰', personaggio: 'regina',
  adesivo: 'adesivo-bottone-dealer',
  lezioni: [
    {
      id: 'u2-l1', titolo: 'Bui e bottone', tipo: 'teoria',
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
        sc('bui', "Si gioca con big blind da 2 euro. Quanto c'è nel piatto prima che qualcuno parli?", [
          ['2 euro', false, "Manca lo small blind."],
          ['3 euro', true],
          ['4 euro', false],
          ['Niente', false],
        ], "2 euro del big blind più 1 euro dello small blind, che di solito è la metà."),
        sc('bottone', "In questa mano sei il big blind. Cosa sarai nella prossima?", [
          ['Di nuovo big blind', false],
          ['Small blind', true],
          ['Bottone', false, "Al bottone ci arrivi fra due mani."],
        ], "Il bottone si sposta di un posto a sinistra e i bui con lui: chi era big blind diventa small blind, poi bottone."),
        num('bui', "Siete in 6 e per un giro intero, sei mani, foldi sempre. Quanti bb perdi?", 1.5, 'bb',
          "In un giro paghi una volta il big blind e una volta lo small blind: 1 + 0,5 = 1,5 bb. Aspettare gli Assi ha un costo!"),
        sc('bui', "A cosa servono i bui?", [
          ['A pagare il mazziere', false],
          ['A mettere sempre qualcosa in palio, così vale la pena giocare', true],
          ['A decidere chi vince in caso di pareggio', false],
        ], "Con il piatto vuoto converrebbe aspettare solo le mani fortissime. I bui danno un motivo per lottare."),
      ],
    },
    {
      id: 'u2-l2', titolo: 'Le azioni', tipo: 'teoria',
      premio: 'adesivo-all-in',
      schede: [
        s('regina', 'normale', "Quando tocca a te hai poche scelte. Se nessuno ha ancora puntato: check (passi la parola senza mettere niente) oppure bet (punti)."),
        s('regina', 'normale', "Se qualcuno ha già puntato: fold (lasci le carte e il piatto), call (paghi la stessa cifra) oppure raise (rilanci, cioè metti di più)."),
        s('jack', 'felice', "E poi c'è il mio preferito, l'all-in: spingi al centro tutte le fiche che hai davanti. Da lì non decidi più niente fino alla fine della mano."),
        s('re', 'pensa', "Hai meno fiche di quelle che servono per pagare? Puoi chiamare lo stesso con tutto quello che hai: ti giochi solo quella parte del piatto."),
      ],
      esercizi: [
        sc('azioni', "Nessuno ha puntato prima di te. Cosa NON puoi fare?", [
          ['Check', false],
          ['Bet', false],
          ['Call', true],
          ['All-in', false],
        ], "Non c'è nessuna puntata da pagare, quindi non puoi fare call."),
        sc('azioni', "Luca punta 10, Sara rilancia a 30. Tocca a te: quanto costa il call?", [
          ['10', false, "Il 10 di Luca non basta più: Sara ha alzato il prezzo."],
          ['20', false],
          ['30', true],
          ['40', false],
        ], "Devi pareggiare la puntata più alta: 30."),
        vf('azioni', "Hai una mano brutta e nessuno ha puntato: conviene foldare subito.", false,
          "Il check è gratis: perché buttare le carte se puoi vedere la carta dopo senza pagare?"),
        sc('azioni', "Preflop UTG folda e il CO mette 2,5 bb. Che azione ha fatto?", [
          ['Bet', false, "Il big blind conta già come una puntata."],
          ['Call', false],
          ['Raise', true],
        ], "Il big blind è già una puntata: metterci sopra di più è un raise. Entrare per primi così si chiama apertura."),
        sc('azioni', "Hai messo 5 bb nel piatto, poi foldi. Che fine fanno?", [
          ['Ti tornano indietro', false],
          ['Restano nel piatto: li vince un altro', true],
          ['Vanno al big blind', false],
        ], "Quello che è nel piatto non è più tuo. Per questo non si chiama 'tanto ormai ho messo 5'."),
        sc('all-in', "Luca punta 50 e tu hai solo 20 fiche. Puoi chiamare?", [
          ['No, devi foldare', false],
          ['Sì, con le tue 20: giochi solo per quella parte', true],
          ['Sì, e se perdi gli devi 30', false],
        ], "Chiami all-in per 20. Se vinci, da Luca prendi al massimo 20: il resto torna a lui."),
      ],
    },
    {
      id: 'u2-l3', titolo: 'Quattro giri e lo showdown', tipo: 'teoria',
      schede: [
        s('regina', 'normale', "Una mano ha fino a quattro giri di puntata, detti anche strade: preflop (solo le tue 2 carte), flop, turn e river.",
          { carte: ['Ah', 'Kh'], board: ['Qh', 'Jh', '2c', '7s', '9d'] }),
        s('regina', 'pensa', "Preflop parla per primo il giocatore a sinistra del big blind. I bui hanno già messo fiche, quindi chiudono il giro.",
          tav('UTG', 1.5, { SB: ['attivo', 0.5], BB: ['attivo', 1] })),
        s('jack', 'pensa', "Dal flop in poi cambia: parla per primo il giocatore ancora in gioco più vicino a sinistra del bottone. E il bottone parla per ultimo.",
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
        sc('strade', "Al flop Luca fa check, tu punti 4 bb e Luca paga. Cosa succede adesso?", [
          ['Tocca di nuovo a te', false],
          ['Esce il turn', true],
          ['Si girano le carte', false, "Lo showdown arriva solo dopo il river, o se qualcuno è all-in."],
        ], "Avete messo la stessa cifra: il giro è chiuso ed esce la carta dopo."),
        vf('showdown', "Se tutti foldano alla tua puntata, devi comunque mostrare le carte.", false,
          "No: vinci il piatto e le tue carte restano un segreto. È così che funzionano i bluff."),
        vf('ordine-parola', "Preflop, se nessuno rilancia, il big blind può ancora rilanciare.", true,
          "Sì: parla per ultimo e può scegliere fra check e raise, anche se tutti hanno solo pagato."),
      ],
    },
    {
      id: 'u2-l4', titolo: 'Una mano dall\'inizio alla fine', tipo: 'pratica',
      schede: [],
      esercizi: [
        num('piatto', "Sei al BTN con A♥ Q♥. Tutti foldano, tu rilanci a 2,5 bb, lo SB folda e Marco, dal BB, paga. Quanti bb ci sono nel piatto?", 5.5, 'bb',
          "2,5 tuoi + 2,5 di Marco + 0,5 dello SB, che restano lì anche se ha foldato = 5,5 bb.",
          { carte: ['Ah', 'Qh'], ...tav('BTN', 5.5, { UTG: ['fold'], HJ: ['fold'], CO: ['fold'], BTN: ['attivo', 2.5], SB: ['fold', 0.5], BB: ['attivo', 2.5] }) }),
        sc('ordine-parola', "Esce il flop. Restate tu, al BTN, e Marco, al BB. Chi parla per primo?", [
          ['Tu', false, "Il bottone parla per ultimo dal flop in poi."],
          ['Marco', true],
        ], "Dopo il flop il bottone parla sempre per ultimo: tocca a Marco.",
          { carte: ['Ah', 'Qh'], board: ['Qc', '8h', '3h'] }),
        sc('cinque-carte', "Marco fa check. Che mano hai adesso?", [
          ['Un colore già fatto', false, "I cuori sono quattro: ne manca uno."],
          ['Coppia di Regine, e con un altro cuore fai colore', true],
          ['Solo carta alta', false],
          ['Doppia coppia', false],
        ], "La tua Regina fa coppia con quella del tavolo. In più hai quattro cuori: se ne esce un altro è colore.",
          { carte: ['Ah', 'Qh'], board: ['Qc', '8h', '3h'] }),
        num('piatto', "Punti 3 bb e Marco paga. Nel piatto ce n'erano 5,5: quanti sono ora?", 11.5, 'bb',
          "5,5 + 3 tuoi + 3 di Marco = 11,5 bb."),
        sc('combinazioni', "Turn: esce il 5♥. Che combinazione hai?", [
          ['Coppia', false, "C'è di meglio: conta i cuori."],
          ['Colore', true],
          ['Scala', false],
          ['Full', false],
        ], "A, Q, 8, 5 e 3 di cuori: colore all'Asso.",
          { carte: ['Ah', 'Qh'], board: ['Qc', '8h', '3h', '5h'] }),
        sc('chi-vince', "Punti 8 bb e Marco paga. River: 8♦, e ora sul tavolo ci sono due 8. Quale mano ti batte?", [
          ['K♥ J♥', false, "Anche lui avrebbe colore, ma al Re: il tuo è all'Asso."],
          ['A♠ 8♠', false, "Fa tris di 8, e il colore batte il tris."],
          ['Q♠ 8♠', true],
          ['K♠ K♣', false, "Fa solo doppia coppia."],
        ], "Con Q♠ 8♠ avrebbe tre 8 e due Regine: full. Quando il tavolo si accoppia, il full diventa possibile.",
          { carte: ['Ah', 'Qh'], board: ['Qc', '8h', '3h', '5h', '8d'] }),
        vin('showdown', { Tu: ['Ah', 'Qh'], Marco: ['Kh', 'Jh'] }, ['Qc', '8h', '3h', '5h', '8d'],
          "Vinci tu: due colori di cuori, ma il tuo è all'Asso e il suo al Re.", "Fate check tutti e due e si girano le carte. Chi vince?"),
        num('piatto', "Quanti bb ti porti a casa? Al turn nel piatto ce n'erano 11,5, poi avete messo 8 bb a testa.", 27.5, 'bb',
          "11,5 + 8 + 8 = 27,5 bb. Di questi 13,5 li avevi messi tu: hai guadagnato 14 bb."),
      ],
    },
    {
      id: 'u2-l5', titolo: 'Sfida: gioca la mano', tipo: 'sfida',
      schede: [],
      esercizi: [
        num('piatto', "Bui 0,5/1. Il CO rilancia a 3 bb, lo SB paga, il BB folda. Quanti bb nel piatto al flop?", 7, 'bb',
          "3 del CO + 3 dello SB + 1 del BB che ha foldato = 7 bb. Lo 0,5 dello SB è già dentro i suoi 3."),
        vin('chi-vince', { Tu: ['Ad', 'Kd'], Luca: ['Qs', 'Qd'], Marco: ['7c', '6c'] }, ['Kc', 'Qh', '8c', '5c', '2s'],
          "Vince Marco con colore di fiori. Luca ha tris di Regine, tu coppia di Re.", "Tre giocatori allo showdown: chi vince?"),
        sc('strade', "Al turn tutti fanno check. Cosa succede?", [
          ['La mano finisce', false],
          ['Esce il river', true],
          ['Il piatto si divide', false],
        ], "Tutti check: il giro è chiuso ed esce l'ultima carta."),
        vf('all-in', "Siete in due: se tu vai all-in e l'altro paga, nessuno dei due deve più decidere niente.", true,
          "Le fiche sono in mezzo: escono le carte che mancano e si va allo showdown."),
        sc('azioni', "Al river hai una coppia bassa. Luca, che parla prima, fa check. Vuoi arrivare allo showdown senza rischiare: cosa fai?", [
          ['Fold', false, "Butteresti una mano che può vincere, gratis."],
          ['Check', true],
          ['Bet', false],
        ], "Con il check si girano le carte subito, e la tua coppia può bastare."),
        gen('vincitore-casuale'),
        sc('showdown', "Al river punti 10 bb senza avere niente e l'avversario folda la sua coppia. Chi vince il piatto?", [
          ['Tu', true],
          ['Lui, aveva la mano migliore', false, "Chi folda rinuncia al piatto, qualsiasi cosa avesse."],
          ['Si divide', false],
        ], "Tu: hai appena fatto un bluff riuscito. Lui non saprà mai cosa avevi."),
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
// Unità 3: Perché conta la posizione

const U3 = {
  id: 'u3', numero: 3, titolo: 'Perché conta la posizione',
  descrizione: 'I nomi dei posti, il vantaggio di parlare per ultimi, quanti ne hai dietro',
  colore: '#8e5bd0', icona: '🪑', personaggio: 'jack',
  adesivo: 'adesivo-in-posizione',
  lezioni: [
    {
      id: 'u3-l1', titolo: 'I nomi dei sei posti', tipo: 'teoria',
      schede: [
        s('regina', 'normale', "Al tavolo da 6 ogni posto ha un nome. C'è il bottone (BTN), e alla sua sinistra small blind (SB) e big blind (BB).",
          tav('BTN', 1.5, { SB: ['attivo', 0.5], BB: ['attivo', 1] })),
        s('regina', 'pensa', "Poi, sempre a sinistra: UTG ('under the gun', sotto tiro: parla per primo preflop), HJ (hijack) e CO (cutoff, subito prima del bottone).",
          tav('UTG', 1.5, { SB: ['attivo', 0.5], BB: ['attivo', 1] })),
        s('re', 'normale', "Ordine di parola. Preflop: UTG, HJ, CO, BTN, SB, BB. Dal flop in poi: SB, BB, UTG, HJ, CO, BTN."),
        s('jack', 'pensa', "Vedi cosa succede? I bui parlano per ultimi preflop, ma per primi in tutti gli altri giri. Il bottone invece resta l'ultimo dal flop al river."),
      ],
      esercizi: [
        ord('posizioni', "Ordina i posti come parlano preflop, dal primo all'ultimo.",
          ['BTN', 'UTG', 'BB', 'CO', 'SB', 'HJ'], ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
          "Preflop: UTG, HJ, CO, BTN, SB, BB. I bui chiudono perché hanno già messo fiche."),
        sc('posizioni', "Chi siede subito prima del bottone (alla sua destra)?", [
          ['SB', false, "Lo SB è subito dopo, alla sinistra."],
          ['CO', true],
          ['UTG', false],
          ['BB', false],
        ], "Il cutoff (CO): parla subito prima del bottone."),
        ord('posizioni', "Al flop siete rimasti in quattro. Ordinali come parlano dal flop in poi.",
          ['BTN', 'HJ', 'SB', 'BB'], ['SB', 'BB', 'HJ', 'BTN'],
          "Si parte dai bui e si chiude col bottone: SB, BB, HJ, BTN."),
        sc('posizioni', "Sei in HJ. Preflop, quanti giocatori parlano dopo di te?", [
          ['2', false],
          ['3', false],
          ['4', true],
          ['5', false, "5 è per UTG."],
        ], "Dopo l'HJ parlano CO, BTN, SB e BB: quattro giocatori.", tav('HJ', 1.5, { SB: ['attivo', 0.5], BB: ['attivo', 1] })),
        vf('posizioni', "Lo SB parla quasi per ultimo preflop, ma per primo dopo il flop.", true,
          "Esatto, ed è proprio questo che lo rende il posto più scomodo del tavolo."),
      ],
    },
    {
      id: 'u3-l2', titolo: 'Parlare per ultimi', tipo: 'teoria',
      schede: [
        s('jack', 'felice', "Il mio segreto preferito: parlare per ultimo è un superpotere. Quando tocca a te, sai già cosa hanno fatto gli altri. Loro invece decidono alla cieca."),
        s('regina', 'normale', "Si dice 'in posizione' (IP) quando parli dopo l'avversario al flop, al turn e al river. 'Fuori posizione' (OOP) quando parli prima.",
          tav('BTN', 5.5, { UTG: ['fold'], HJ: ['fold'], CO: ['fold'], SB: ['fold'] })),
        s('jack', 'pensa', "Primo vantaggio: le informazioni. Se fa check, spesso non è forte e puoi provare a prenderti il piatto. Se punta forte, lasci perdere spendendo poco."),
        s('re', 'normale', "Secondo: la carta gratis. Ti manca un cuore per il colore e lui fa check? Fai check anche tu e vedi la carta dopo senza pagare.",
          { carte: ['Ah', '8h'], board: ['Kh', '7h', '2c'] }),
        s('re', 'pensa', "Terzo: decidi tu quanto cresce il piatto. Mano forte, punti e lo fai salire. Mano media, check e resta piccolo."),
      ],
      esercizi: [
        sc('in-posizione', "Al flop restate tu, al BTN, e il BB. Chi è in posizione?", [
          ['Il BB', false],
          ['Tu, al BTN', true],
          ['Nessuno dei due', false],
        ], "Dopo il flop il bottone parla per ultimo: sei in posizione.",
          tav('BTN', 5.5, { UTG: ['fold'], HJ: ['fold'], CO: ['fold'], SB: ['fold'] })),
        sc('in-posizione', "Perché è un vantaggio parlare per ultimi?", [
          ['Ricevi carte migliori', false, "Le carte sono a caso per tutti."],
          ['Vedi cosa fanno gli altri prima di decidere', true],
          ['Paghi meno bui', false],
        ], "Più informazioni hai quando decidi, meno sbagli."),
        gen('in-posizione'),
        sc('in-posizione', "Hai quattro cuori e sei in posizione. L'avversario fa check. Come vedi il turn senza spendere niente?", [
          ['Fai check anche tu', true],
          ['Fai call', false, "Non c'è nessuna puntata da pagare."],
          ['Non si può', false],
        ], "Il tuo check chiude il giro ed esce il turn. Se fossi fuori posizione, dopo il tuo check potrebbe puntare lui.",
          { carte: ['Ah', '8h'], board: ['Kh', '7h', '2c'] }),
        sc('in-posizione', "Restano SB e BB. Chi è in posizione dopo il flop?", [
          ['Lo SB', false, "Lo SB parla per primo dopo il flop."],
          ['Il BB', true],
        ], "Fra i due bui parla prima lo SB: il BB è in posizione. Contro tutti gli altri, invece, il BB è fuori."),
        vf('in-posizione', "Se l'avversario fa check, vuol dire per forza che non ha niente.", false,
          "Spesso è debole, ma non sempre: a volte fa check con una mano forte per tenderti una trappola."),
      ],
    },
    {
      id: 'u3-l3', titolo: 'La stessa mano, da due posti', tipo: 'teoria',
      schede: [
        s('jack', 'normale', "Facciamo una prova. Hai A♣ J♦ e il flop è J♠ 8♥ 3♦: coppia di Jack, con l'Asso di fianco. Bella mano. Un solo avversario, 6 bb nel piatto.",
          { carte: ['Ac', 'Jd'], board: ['Js', '8h', '3d'] }),
        s('regina', 'pensa', "Prima versione: parli TU per primo. Se punti e lui rilancia, sei nei guai: è forte o bluffa? Se fai check, può vedere il turn gratis. Ogni scelta è al buio.",
          { carte: ['Ac', 'Jd'], board: ['Js', '8h', '3d'] }),
        s('jack', 'felice', "Seconda versione: parla prima LUI. Fa check? Punti tu, e ti fai pagare dalle mani peggiori. Punta? Conosci già il prezzo e scegli con calma.",
          { carte: ['Ac', 'Jd'], board: ['Js', '8h', '3d'] }),
        s('re', 'normale', "E non succede una volta sola: flop, turn e river, tre decisioni. Chi parla dopo ha il vantaggio tutte e tre le volte, e i piatti crescono a ogni giro."),
        s('asso', 'felice', "Morale: le stesse identiche carte guadagnano di più se parli per ultimo. Ecco perché, quando scegli una mano, guardi prima dove sei seduto!"),
      ],
      esercizi: [
        sc('in-posizione', "Hai coppia di Jack e parli per primo. Fai check: qual è il rischio?", [
          ['Perdi subito il piatto', false],
          ['Lui fa check, vede il turn gratis e magari ti supera', true],
          ['Non puoi più puntare per tutta la mano', false],
        ], "Con una mano buona vuoi che chi insegue paghi. Fuori posizione non puoi essere sicuro che qualcuno punti.",
          { carte: ['Ac', 'Jd'], board: ['Js', '8h', '3d'] }),
        sc('in-posizione', "River. Hai una coppia media, sei in posizione e lui fa check. Cosa puoi fare che fuori posizione non ti riesce mai con certezza?", [
          ['Arrivare allo showdown senza mettere altre fiche', true],
          ['Cambiare una carta', false],
          ['Obbligarlo a puntare', false],
        ], "Il tuo check chiude la mano. Chi parla per primo, dopo il suo check può sempre trovarsi davanti una puntata."),
        sc('in-posizione', "Hai una mano media e parli per primo. Fai check e lui punta forte. Perché è una situazione scomoda?", [
          ['Perché hai già perso', false],
          ['Perché devi decidere adesso, senza sapere se punterà ancora al turn e al river', true],
          ['Perché puoi solo rilanciare', false],
        ], "Pagare oggi può voler dire pagare altre due volte. Chi è in posizione fa queste domande, non le subisce."),
        vf('in-posizione', "Se sei in posizione al flop, contro lo stesso avversario lo sei anche al turn e al river.", true,
          "Dal flop in poi l'ordine di parola non cambia più: il vantaggio dura per tutta la mano."),
        sc('range-posizione', "Hai una mano così così, tipo Q9. Dove preferisci giocarla?", [
          ['Dove parli per primo, così sorprendi', false],
          ['Dove parli per ultimo, così il vantaggio compensa le carte', true],
          ['È uguale, contano solo le carte', false],
        ], "Una mano fortissima si gioca ovunque. È con quelle medie che la posizione fa la differenza fra guadagnare e perdere."),
      ],
    },
    {
      id: 'u3-l4', titolo: 'Quanti ne hai dietro', tipo: 'teoria',
      schede: [
        s('re', 'normale', "C'è un secondo motivo, ed è aritmetica. Una mano davvero forte (coppia di 10 o più, AK, AQ e poche altre) arriva a ciascuno circa 1 volta su 19.",
          { griglia: { evidenzia: ['AA', 'KK', 'QQ', 'JJ', 'TT', 'AKs', 'AKo', 'AQs', 'AQo', 'AJs', 'KQs'] } }),
        s('re', 'pensa', "Uno solo non spaventa. Ma se dietro ne hai cinque, almeno uno ce l'ha circa il 24% delle volte: quasi una mano su quattro!",
          { numeri: [{ etichetta: 'UTG, 5 dietro', valore: '≈ 24%' }, { etichetta: 'HJ, 4 dietro', valore: '≈ 20%' }, { etichetta: 'CO, 3 dietro', valore: '≈ 15%' }, { etichetta: 'BTN, 2 dietro', valore: '≈ 10%' }] }),
        s('regina', 'normale', "I due motivi si sommano. Se apri da UTG e ti chiama HJ, CO o BTN, al flop parlerai prima di lui: fuori posizione, e contro una mano buona.",
          tav('UTG', 1.5, { SB: ['attivo', 0.5], BB: ['attivo', 1] })),
        s('jack', 'felice', "Dal bottone è tutto al contrario: dietro ci sono solo i due bui, e contro tutti e due parlerai per ultimo.",
          tav('BTN', 1.5, { UTG: ['fold'], HJ: ['fold'], CO: ['fold'], SB: ['attivo', 0.5], BB: ['attivo', 1] })),
        s('asso', 'festa', "Regola d'oro: tanti giocatori dietro, poche mani e buone. Pochi giocatori dietro, puoi allargarti!"),
      ],
      esercizi: [
        sc('range-posizione', "Apri da UTG e ti chiama il CO. Al flop chi parla per primo?", [
          ['Tu', true],
          ['Il CO', false],
        ], "Dopo il flop UTG parla prima del CO: sei fuori posizione, per tutta la mano.",
          tav('UTG', 6.5, { HJ: ['fold'], BTN: ['fold'], SB: ['fold'], BB: ['fold'] })),
        num('range-posizione', "Sei in UTG con 5 giocatori dietro. Più o meno, quante volte su 100 almeno uno di loro ha una mano fortissima?", 24, '%',
          "Circa 24: quasi una volta su quattro. Dal bottone, con due soli giocatori dietro, è circa 10.", undefined, 4),
        sc('range-posizione', "Perché una mano media si butta da UTG ma si gioca dal BTN?", [
          ['Perché da UTG si ricevono carte peggiori', false],
          ['Perché da UTG hai più avversari dietro e poi giochi spesso fuori posizione', true],
          ['Perché da UTG rilanciare costa di più', false],
        ], "Due svantaggi insieme: più probabile che qualcuno abbia di meglio, e più difficile giocare dopo il flop."),
        vf('range-posizione', "Hai AA in UTG: meglio foldare, con cinque giocatori dietro è troppo rischioso.", false,
          "Le mani fortissime si giocano da qualsiasi posto. La posizione decide cosa fare con quelle medie."),
        ord('posizioni', "Tutti foldano fino a te. Ordina i posti da chi ha più giocatori dietro a chi ne ha meno.",
          ['CO', 'BTN', 'UTG', 'HJ'], ['UTG', 'HJ', 'CO', 'BTN'],
          "UTG ne ha 5, HJ 4, CO 3, BTN 2: più ti avvicini al bottone, meglio stai."),
        sc('in-posizione', "Apri dal CO. Quale fold ti fa più piacere?", [
          ['Quello del BTN', true, "Era l'unico che poteva parlare dopo di te."],
          ['Quello dello SB', false],
          ['Quello del BB', false],
        ], "Se il BTN folda restano solo i bui, che dopo il flop parlano prima: sei tu l'ultimo."),
      ],
    },
    {
      id: 'u3-l5', titolo: 'In posizione o no?', tipo: 'pratica',
      schede: [],
      esercizi: [
        gen('in-posizione'),
        sc('in-posizione', "Hai aperto dallo SB e il BB ha chiamato. Come stai al flop?", [
          ['In posizione', false],
          ['Fuori posizione', true],
        ], "Lo SB parla per primo contro chiunque, anche contro il BB.",
          tav('SB', 6, { UTG: ['fold'], HJ: ['fold'], CO: ['fold'], BTN: ['fold'] })),
        gen('in-posizione', { giocatori: 3 }),
        sc('in-posizione', "Al flop hai solo un progetto di scala, sei in posizione e l'avversario punta poco. Al turn fa check. Cosa ti offre la posizione?", [
          ['Il river gratis, se vuoi, oppure la possibilità di puntare tu', true],
          ['Niente: dovevi foldare prima', false],
          ['Devi puntare per forza', false],
        ], "Scegli tu: check e vedi l'ultima carta gratis, oppure punti e provi a vincere subito."),
        gen('in-posizione', { giocatori: 2 }),
        sc('range-posizione', "HJ apre. Tu sei al BTN con una mano discreta e puoi chiamare. Qual è il tuo vantaggio?", [
          ['Hai già messo fiche nel piatto', false, "Quello vale per i bui."],
          ['Parlerai dopo di lui in tutti i giri', true],
          ['Lui non può più rilanciare', false],
        ], "Il BTN è in posizione contro tutti: per questo può permettersi di più."),
      ],
    },
    {
      id: 'u3-l6', titolo: 'Sfida: il posto giusto', tipo: 'sfida',
      schede: [],
      esercizi: [
        gen('in-posizione', { giocatori: 3 }),
        sc('range-posizione', "Hai la stessa mano media in tre momenti diversi. Dove rende di più?", [
          ['Da UTG, tutti ancora da parlare', false],
          ['Dal BTN, tutti hanno foldato fino a te', true],
          ['Dallo SB, tutti hanno foldato fino a te', false, "Un solo avversario, ma parlerai sempre per primo."],
        ], "Pochi avversari e posizione garantita: il bottone ha tutti e due i vantaggi."),
        ord('posizioni', "Ordina tutti e sei i posti come parlano dal flop in poi, dal primo all'ultimo.",
          ['CO', 'BB', 'BTN', 'UTG', 'SB', 'HJ'], ['SB', 'BB', 'UTG', 'HJ', 'CO', 'BTN'],
          "SB, BB, UTG, HJ, CO, BTN."),
        vf('in-posizione', "Il CO è in posizione contro tutti tranne il BTN.", true,
          "Dal flop in poi solo il bottone parla dopo il CO."),
        gen('in-posizione', { giocatori: 2 }),
        sc('in-posizione', "Hai una coppia media, sei fuori posizione e vuoi un piatto piccolo. Chi decide davvero quanto crescerà?", [
          ['Tu, perché parli per primo', false],
          ['Il tuo avversario: dopo il tuo check può sempre puntare', true],
          ['Il mazziere', false],
        ], "È il terzo vantaggio della posizione: chi parla per ultimo tiene in mano la grandezza del piatto."),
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
    sc('range-posizione', "Perché da UTG si giocano meno mani che dal bottone?", [
      ['Perché i bui costano di più', false],
      ['Perché hai più avversari dietro e giochi spesso fuori posizione', true],
      ['Perché si ricevono carte peggiori', false],
    ], "Più giocatori che possono avere di meglio, e meno informazioni dopo il flop."),
    sc('in-posizione', "Hai un progetto di colore in posizione e l'avversario fa check al flop. Come vedi il turn gratis?", [
      ['Con un check', true],
      ['Con un call', false],
      ['Non si può', false],
    ], "Il tuo check chiude il giro."),
  ],
};

export const UNITA = [U1, U2, U3];
