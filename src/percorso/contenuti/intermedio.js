// Percorso, contenuti intermedi: unità 5-9, per chi conosce già le regole.
//   5. Quali mani giocare     6. Outs e probabilità     7. Pot odds ed equity
//   8. Difendere e attaccare preflop                    9. Il flop
// Formato in docs/percorso-contratto.md.
//
// Campi in più rispetto al contratto (il motore e l'interfaccia possono ignorarli):
//  - `attesa` negli esercizi `decisione` preflop con la mano fissata: l'azione che la spiegazione
//    dà per giusta. Il test controlla che sia proprio quella che il motore GTO preferisce.
//  - `verifica` negli esercizi con un numero o un fatto controllabile: dice al test
//    (test/percorso-intermedio.test.mjs) come rifare il conto. Tipi:
//      outs            { outs: 'colore'|'scala'|'coppia'|'tris'|'full', contro? }  outs ricontati col
//                      valutatore sulle carte della visuale (con `contro`: solo quelli che battono
//                      ancora le carte dell'avversario, cioè gli outs puliti)
//      equitaNecessaria{ piatto, call }   piatto = tutto quello che c'è nel piatto, puntata compresa:
//                      equity necessaria = call / (piatto + call)
//      decisione       { piatto, call, outs, verso, carte: 1|2 }  call giusto se l'equity esatta
//                      degli outs supera quella necessaria (l'opzione giusta comincia con "Call"/"Fold")
//      regola          { outs, carte, corretta? }  regola del 2 e del 4 (corretta: −(outs−8) sopra 8 outs)
//      esatta          { outs, carte }   probabilità esatta degli outs (47 carte al flop, 46 al turn)
//      implicite       { outs, invisibili, piatto, call }  bb da vincere dopo per andare in pari
//      ...e altri descritti nel test (combo, probabilità preflop, texture, range).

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
  const e = { tipo: 'numero', concetto, domanda, ...extra, risposta, tolleranza };
  if (unita) e.unita = unita;
  e.spiegazione = spiegazione;
  return e;
}
function ordina(concetto, domanda, elementi, giusto, spiegazione, extra = {}) {
  return { tipo: 'ordina', concetto, domanda, ...extra, elementi, giusto, spiegazione };
}
const gen = (generatore, concetto, parametri) =>
  (parametri ? { tipo: 'generato', generatore, concetto, parametri } : { tipo: 'generato', generatore, concetto });

// decisione preflop: spot di range.js, con la mano (e l'azione attesa) o senza (mano a caso)
function pre(concetto, spot, mano, attesa, domanda, spiegazione) {
  const s = { modo: 'preflop', ...spot };
  if (mano) s.mano = mano;
  const e = { tipo: 'decisione', concetto, domanda, spot: s };
  if (attesa) e.attesa = attesa;
  e.spiegazione = spiegazione;
  return e;
}
// decisione postflop: spot generato dal motore col filtro
function post(concetto, filtro, domanda, spiegazione) {
  return { tipo: 'decisione', concetto, domanda, spot: { modo: 'postflop', filtro }, spiegazione };
}
const rfi = (hero) => ({ tipo: 'rfi', hero });
const vsOpen = (hero, villain) => ({ tipo: 'vsOpen', hero, villain });
const vs3bet = (hero, villain) => ({ tipo: 'vs3bet', hero, villain });
const squeeze = (hero, villain, caller) => ({ tipo: 'squeeze', hero, villain, caller });

// tavolo con tutti foldati fino all'eroe
function tavoloApertura(heroPos) {
  const ordine = ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'];
  const i = ordine.indexOf(heroPos);
  return {
    heroPos, pot: 1.5,
    posti: ordine.map((pos, k) => {
      const p = { pos, stato: pos === heroPos ? 'hero' : k < i ? 'fold' : 'attivo' };
      if (pos === 'SB') p.puntata = 0.5;
      if (pos === 'BB') p.puntata = 1;
      return p;
    }),
  };
}

// =================================================================================================
// Unità 5: quali mani giocare
// =================================================================================================
const U5 = {
  id: 'u5', numero: 5, titolo: 'Quali mani giocare',
  descrizione: 'Mani premium, suited, connesse, coppie piccole e aperture per posizione',
  colore: '#d9822b', icona: '🖐️', personaggio: 'regina',
  adesivo: 'adesivo-coppia-d-assi',
  lezioni: [
    {
      id: 'u5-l1', titolo: 'Le mani premium', tipo: 'teoria',
      schede: [
        sc('regina', 'normale', "Bentornato al tavolo. Con due carte in mano esistono 169 mani diverse, e non valgono tutte uguale: quasi tutte finiscono nel mazzo degli scarti.",
          { griglia: { evidenzia: [] } }),
        sc('regina', 'felice', 'In cima ci sono le premium: AA, KK, QQ e AK. Con queste rilanci quasi sempre, da qualsiasi posto.',
          { griglia: { evidenzia: ['AA', 'KK', 'QQ', 'AKs', 'AKo'] } }),
        sc('re', 'pensa', 'Contiamo. Una coppia precisa, come AA, si può avere in 6 modi. AK in 16: 4 dello stesso seme e 12 di semi diversi.',
          { carte: ['As', 'Ah'], numeri: [n('Coppia', '6 combo'), n('Suited', '4 combo'), n('Offsuit', '12 combo')] }),
        sc('asso', 'festa', 'AA ti arriva in media una volta ogni 221 mani. Quando la vedi, festeggia… ma in silenzio!'),
      ],
      esercizi: [
        scelta('mani-premium', 'Quale di queste è una mano premium?', [
          si('A♠ K♦', 'AK è fra le quattro mani premium, anche offsuit.'),
          no('K♣ J♦'),
          no('A♥ 9♥'),
          no('7♠ 6♠'),
        ], 'Le premium sono AA, KK, QQ e AK: le mani che rilanci da ogni posizione.'),
        numero('combinazioni', 'Quante combinazioni diverse ha una coppia precisa, per esempio KK?', 6, 0, null,
          'Con 4 re nel mazzo puoi fare 6 coppie diverse: ♠♥, ♠♦, ♠♣, ♥♦, ♥♣, ♦♣.', { verifica: { combo: ['KK'] } }),
        numero('combinazioni', 'Quante combinazioni ha AK, contando suited e offsuit?', 16, 0, null,
          '4 assi per 4 re fanno 16: 4 dello stesso seme e 12 di semi diversi.', { verifica: { combo: ['AKs', 'AKo'] } }),
        vf('combinazioni', 'AK suited e AK offsuit escono con la stessa frequenza.', false,
          'AK offsuit ha 12 combinazioni, AK suited solo 4: l’offsuit capita tre volte più spesso.', { verifica: { combo: ['AKs', 'AKo'] } }),
        scelta('combinazioni', 'Ogni quante mani, in media, ti arriva AA?', [
          si('Una ogni 221'),
          no('Una ogni 50'),
          no('Una ogni 13'),
          no('Una ogni 1000'),
        ], 'Le mani di partenza sono 1326 e AA ne copre 6: 1326 ÷ 6 = 221.', { verifica: { ogniQuante: { mano: 'AA', valore: 221 } } }),
        vf('mani-premium', 'Se vanno all-in prima del flop, Q♠Q♥ è un po’ favorita contro A♦K♣.', true,
          'QQ contro AK offsuit vince circa 56 volte su 100: un testa o croce un po’ a favore della coppia.',
          { visuale: { mani: [{ nome: 'Tu', carte: ['Qs', 'Qh'] }, { nome: 'Avversario', carte: ['Ad', 'Kc'] }] },
            verifica: { equity: { mie: ['Qs', 'Qh'], contro: ['Ad', 'Kc'], almeno: 0.52, alPiu: 0.6 } } }),
      ],
    },
    {
      id: 'u5-l2', titolo: 'Suited, connesse e coppie piccole', tipo: 'teoria',
      schede: [
        sc('regina', 'normale', 'Suited vuol dire stesso seme. Ti regala qualche colore in più: con due carte di cuori arrivi al colore entro il river circa 6 volte su 100.',
          { carte: ['Jh', 'Th'] }),
        sc('jack', 'pensa', 'Le connesse, come 9-8 o T-9, fanno scale. Quando colpiscono vincono piatti grossi, ma da sole valgono poco.',
          { carte: ['9s', '8s'] }),
        sc('re', 'pensa', 'Le coppie piccole puntano al tris: lo trovi al flop circa il 12% delle volte, più o meno una volta su 8. Per questo cercano piatti dove si può vincere tanto.',
          { carte: ['5d', '5c'], numeri: [n('Tris al flop', '≈ 12%')] }),
        sc('regina', 'normale', 'Le offsuit scollegate, come K-7 o J-4, si buttano quasi sempre: niente colore, poche scale, e se fai coppia il kicker è debole.',
          { carte: ['Kc', '7d'] }),
      ],
      esercizi: [
        numero('coppie-piccole', 'Hai una coppia in mano. Quante volte su 100 trovi almeno il tris al flop?', 12, 2, '%',
          'Il conto esatto dà 11,8%: circa una volta su 8. Le altre volte, con una coppia piccola, spesso devi lasciar perdere.',
          { visuale: { carte: ['5d', '5c'] }, verifica: { probabilita: 'tris-al-flop' } }),
        numero('suited', 'Hai due carte dello stesso seme. Quante volte su 100 arrivi al colore di quel seme entro il river?', 6, 1.5, '%',
          'Servono almeno tre carte del tuo seme fra le cinque del board: succede il 6,4% delle volte. È un piccolo extra, non un motivo per giocare qualsiasi suited.',
          { visuale: { carte: ['Jh', 'Th'] }, verifica: { probabilita: 'colore-suited' } }),
        vf('suited', 'Essere suited trasforma una mano debole in una mano forte.', false,
          'Il seme aggiunge solo qualche punto percentuale. J4 suited resta una mano debole.'),
        scelta('connesse', 'Quale di queste mani fa più scale usando tutte e due le carte?', [
          si('9♠ 8♠', 'Fa le scale da 5-9 fino a 8-Q: quattro scale diverse.'),
          no('A♦ 2♣', 'Con tutte e due le carte fa solo la scala A-5.'),
          no('K♥ 7♣', 'Troppo lontane: nessuna scala le usa tutte e due.'),
          no('Q♦ 3♦'),
        ], 'Più le carte sono vicine, più scale possono fare insieme.'),
        scelta('coppie-piccole', 'Hai 4♠ 4♥. Cosa speri di vedere al flop?', [
          si('Un 4, per fare tris'),
          no('Due picche'),
          no('Un asso'),
          no('Tre carte alte'),
        ], 'Una coppia piccola vive di tris: senza, su quasi tutti i flop c’è una carta più alta che ti batte.',
        { visuale: { carte: ['4s', '4h'] } }),
        scelta('mani-premium', 'Quale di queste mani butti più volentieri?', [
          si('J♣ 4♦'),
          no('J♠ T♠'),
          no('6♥ 6♣'),
          no('A♣ Q♦'),
        ], 'J4 offsuit è scollegata, non ha seme comune e fa coppie con kicker scarso.'),
        vf('apertura', 'K7 offsuit è una mano da aprire da UTG.', false,
          'Da UTG il motore la butta sempre: con cinque giocatori dietro serve una mano molto più forte.',
          { visuale: { carte: ['Kc', '7d'] }, verifica: { preflop: { spot: rfi('UTG'), mano: 'K7o', afferma: 'raise' } } }),
      ],
    },
    {
      id: 'u5-l3', titolo: 'La posizione decide le aperture', tipo: 'teoria',
      schede: [
        sc('regina', 'normale', 'Al tavolo da sei i posti sono UTG, HJ, CO, BTN e i due bui, SB e BB. Dopo il flop il BTN parla per ultimo: vede cosa fanno gli altri prima di decidere.',
          { tavolo: tavoloApertura('BTN') }),
        sc('re', 'pensa', 'Più giocatori restano da parlare dopo di te, più è probabile che uno abbia una mano forte. Da UTG ne hai cinque dietro, dal BTN solo due.'),
        sc('regina', 'pensa', 'Per questo le aperture si allargano man mano che ti avvicini al BTN. Il motore apre circa così:',
          { numeri: [n('UTG', '≈ 17%'), n('HJ', '≈ 21%'), n('CO', '≈ 28%'), n('BTN', '≈ 41%')] }),
        sc('asso', 'felice', 'Dal BTN puoi aprire mani come K9o o J7s che da UTG butteresti. Stessa mano, posto diverso, scelta diversa!',
          { carte: ['Ks', '9d'], tavolo: tavoloApertura('BTN') }),
      ],
      esercizi: [
        ordina('posizione', 'Ordina i posti da chi apre meno mani a chi ne apre di più.', ['BTN', 'UTG', 'CO', 'HJ'], ['UTG', 'HJ', 'CO', 'BTN'],
          'Più giocatori hai dietro, meno mani apri: UTG ne ha cinque, il BTN solo i due bui.',
          { verifica: { aperture: true } }),
        pre('apertura', rfi('UTG'), 'K9o', 'fold', 'Tutti foldano fino a te in UTG. Che fai?',
          'Da UTG K9o si butta: è dominata da AK, KQ e KJ che chi sta dietro può avere.'),
        pre('apertura', rfi('BTN'), 'K9o', 'raise', 'Stessa mano, ma ora sei al BTN. Che fai?',
          'Dal BTN restano solo i bui: K9o è abbastanza forte per rilanciare.'),
        pre('apertura', rfi('UTG'), '55', 'raise', 'Sei in UTG con una coppia di 5. Che fai?',
          'Il motore apre 55 anche da UTG: quando fa tris vince piatti grossi.'),
        pre('apertura', rfi('CO'), 'A5o', 'raise', 'Sei al CO, tutti foldano. Che fai con A5 offsuit?',
          'Dal CO gli assi offsuit fino ad A5 si aprono: dietro restano solo tre giocatori.'),
        vf('posizione', 'Dal BTN si aprono più mani che da UTG.', true,
          'Il motore apre circa il 41% delle mani dal BTN e il 17% da UTG.', { verifica: { apertura: { piu: 'BTN', meno: 'UTG' } } }),
        numero('posizione', 'Più o meno, che percentuale di mani apre il BTN quando tutti foldano?', 41, 6, '%',
          'Circa il 41%: due mani su cinque. Da UTG è meno della metà di così.', { verifica: { aperturaPercentuale: 'BTN' } }),
      ],
    },
    {
      id: 'u5-l4', titolo: 'Apri o folda?', tipo: 'pratica',
      schede: [],
      esercizi: [
        gen('preflop-apertura', 'apertura', { hero: 'UTG' }),
        pre('apertura', rfi('HJ'), 'QJo', 'raise', 'Sei in HJ, tutti foldano. Che fai?',
          'Dall’HJ QJ offsuit entra nel range di apertura.'),
        gen('preflop-apertura', 'apertura', { hero: 'HJ' }),
        pre('apertura', rfi('CO'), 'JTo', 'fold', 'Sei al CO con JT offsuit. Che fai?',
          'Il motore la butta dal CO: offsuit e senza carte alte, spesso dominata.'),
        gen('preflop-apertura', 'apertura', { hero: 'CO' }),
        pre('apertura', rfi('BTN'), '22', 'raise', 'Sei al BTN con 22. Che fai?',
          'Dal BTN tutte le coppie si aprono: contro i bui anche 22 vale qualcosa.'),
        gen('preflop-apertura', 'apertura', { hero: 'BTN' }),
        gen('preflop-apertura', 'apertura', { hero: 'SB' }),
      ],
    },
    {
      id: 'u5-l5', titolo: 'Ripasso: mani e posizioni', tipo: 'ripasso',
      schede: [],
      esercizi: [
        scelta('mani-premium', 'Quale gruppo contiene solo mani premium?', [
          si('AA, KK, QQ, AK'),
          no('AA, KK, JT, 98'),
          no('AK, AQ, AJ, AT'),
          no('22, 33, 44, 55'),
        ], 'Le premium sono le quattro mani in cima alla griglia: AA, KK, QQ e AK.'),
        numero('combinazioni', 'Quante combinazioni ha una mano offsuit come AQo?', 12, 0, null,
          '4 assi per 4 donne fanno 16; togli le 4 dello stesso seme e restano 12.', { verifica: { combo: ['AQo'] } }),
        vf('coppie-piccole', 'Con 3♣3♦ fai tris al flop più o meno una volta su 8.', true,
          'Circa l’11,8% delle volte: poco meno di una su 8.', { verifica: { probabilita: 'tris-al-flop', almeno: 10, alPiu: 13.5 } }),
        pre('apertura', rfi('UTG'), 'KTo', 'fold', 'Sei in UTG con KT offsuit. Che fai?',
          'Da UTG KTo si butta: troppe mani migliori dietro.'),
        pre('apertura', rfi('BTN'), 'J7s', 'raise', 'Sei al BTN con J7 suited. Che fai?',
          'Dal BTN il motore la apre: c’è il seme e restano solo i bui.'),
        gen('preflop-apertura', 'apertura', { hero: 'CO' }),
        gen('preflop-apertura', 'apertura', { hero: 'HJ' }),
      ],
    },
    {
      id: 'u5-l6', titolo: 'Sfida: il tuo range', tipo: 'sfida',
      schede: [],
      esercizi: [
        numero('combinazioni', 'Quante sono, in tutto, le combinazioni di coppie (da 22 ad AA)?', 78, 0, null,
          '13 coppie per 6 combinazioni ciascuna: 78. Una mano su 17 è una coppia.', { verifica: { comboCoppie: true } }),
        pre('apertura', rfi('UTG'), 'A5o', 'fold', 'Sei in UTG con A5 offsuit. Che fai?',
          'Da UTG gli assi offsuit deboli si buttano: quando trovi un asso, spesso qualcuno ha un kicker migliore.'),
        pre('apertura', rfi('HJ'), 'A9o', 'raise', 'Sei in HJ con A9 offsuit. Che fai?',
          'Dall’HJ A9o si apre: il range si allarga già rispetto a UTG.'),
        pre('apertura', rfi('SB'), 'K2s', 'raise', 'Sei in SB, tutti foldano. Hai K2 suited. Che fai?',
          'Contro il solo BB, dallo SB il motore apre molto largo: anche K2s.'),
        pre('apertura', rfi('UTG'), 'J7s', 'fold', 'Sei in UTG con J7 suited. Che fai?',
          'Da UTG il seme non basta: J7s si butta.'),
        gen('preflop-apertura', 'apertura', { hero: 'BTN' }),
        gen('preflop-apertura', 'apertura', { hero: 'SB' }),
        scelta('posizione', 'Perché dal BTN si aprono più mani che da UTG?', [
          si('Restano solo i due bui da parlare, e dopo il flop parli per ultimo'),
          no('Perché il BTN paga meno per aprire'),
          no('Perché i bui foldano sempre'),
          no('Non è vero: si aprono le stesse mani'),
        ], 'Meno giocatori dietro e la posizione dopo il flop: due vantaggi insieme.'),
      ],
    },
  ],
  test: [
    scelta('mani-premium', 'Quale di queste è una mano premium?', [
      no('K♣ J♦'), si('Q♠ Q♥'), no('A♥ 9♥'), no('8♠ 7♠'),
    ], 'Le premium sono AA, KK, QQ e AK.'),
    numero('combinazioni', 'Quante combinazioni ha AK, contando suited e offsuit?', 16, 0, null,
      '4 assi per 4 re: 16 combinazioni.', { verifica: { combo: ['AKs', 'AKo'] } }),
    pre('apertura', rfi('UTG'), 'K9o', 'fold', 'Tutti foldano fino a te in UTG. Che fai?',
      'Da UTG K9o si butta: troppe mani migliori dietro.'),
    vf('posizione', 'Dal BTN si aprono più mani che da UTG.', true,
      'Il BTN apre circa il 41% delle mani, UTG circa il 17%.', { verifica: { apertura: { piu: 'BTN', meno: 'UTG' } } }),
  ],
};

// =================================================================================================
// Unità 6: outs e probabilità
// =================================================================================================
const U6 = {
  id: 'u6', numero: 6, titolo: 'Outs e probabilità',
  descrizione: 'Contare gli outs e trasformarli in percentuali con la regola del 2 e del 4',
  colore: '#c9a227', icona: '🎲', personaggio: 're',
  adesivo: 'adesivo-conta-outs',
  lezioni: [
    {
      id: 'u6-l1', titolo: 'Cosa sono gli outs', tipo: 'teoria',
      schede: [
        sc('re', 'normale', 'Sono il Re di Quadri e amo i conti. Un out è una carta che, se esce, ti dà la mano che speri. Contarli è il primo passo di ogni decisione.'),
        sc('re', 'pensa', 'Progetto di colore: hai quattro carte di cuori. Il seme ha 13 carte e 4 le vedi già: ne restano 9. Nove outs.',
          { carte: ['Ah', 'Kh'], board: ['Qh', '7h', '2c'], numeri: [n('Colore', '9 outs')] }),
        sc('re', 'normale', 'Scala bilaterale: con 8-7 su 6-5-K ti va bene un 9 o un 4. Quattro più quattro: 8 outs.',
          { carte: ['8s', '7d'], board: ['6h', '5c', 'Kd'], numeri: [n('Scala bilaterale', '8 outs')] }),
        sc('jack', 'pensa', 'Scala a incastro, o gutshot: ti serve una carta sola nel mezzo. Con 9-8 su 6-5-K va bene solo un 7: 4 outs.',
          { carte: ['9s', '8d'], board: ['6h', '5c', 'Kd'], numeri: [n('Gutshot', '4 outs')] }),
        sc('regina', 'normale', 'Due carte più alte del board, come A-K su 9-6-3: un asso o un re ti danno la coppia migliore. Sono 6 outs, ma non sempre bastano a vincere.',
          { carte: ['Ac', 'Kd'], board: ['9h', '6s', '3c'], numeri: [n('Due overcard', '6 outs')] }),
      ],
      esercizi: [
        numero('outs', 'Quanti outs hai per il colore?', 9, 0, 'outs',
          'Le cuori sono 13: due in mano e due sul board. Ne restano 9.',
          { visuale: { carte: ['Jh', '9h'], board: ['Kh', '6h', '2s'] }, verifica: { outs: 'colore' } }),
        numero('outs', 'Quanti outs hai per la scala?', 8, 0, 'outs',
          'T-9-8-7: ti va bene un J o un 6, quattro carte ciascuno. Scala bilaterale, 8 outs.',
          { visuale: { carte: ['Ts', '9c'], board: ['8d', '7h', '2s'] }, verifica: { outs: 'scala' } }),
        numero('outs', 'Quanti outs hai per la scala?', 4, 0, 'outs',
          'J-T-_-8-7: manca solo il 9. È un gutshot, 4 outs.',
          { visuale: { carte: ['Js', 'Tc'], board: ['8h', '7d', '2c'] }, verifica: { outs: 'scala' } }),
        numero('outs', 'Quante carte ti danno una coppia più alta di tutto il board?', 6, 0, 'outs',
          'Tre assi e tre re: 6 outs per la coppia più alta.',
          { visuale: { carte: ['Ac', 'Kd'], board: ['9h', '6s', '3c'] }, verifica: { outs: 'coppia' } }),
        numero('outs', 'Hai una coppia di 7. Quanti outs hai per il tris?', 2, 0, 'outs',
          'Restano solo due 7 nel mazzo: 2 outs. Ecco perché le coppie piccole senza tris valgono poco.',
          { visuale: { carte: ['7c', '7d'], board: ['Ks', '9h', '2c'] }, verifica: { outs: 'tris' } }),
        scelta('outs', 'Al flop hai un progetto di colore. Quante carte del tuo seme restano da uscire?', [
          si('9'), no('13'), no('4'), no('11'),
        ], 'Il seme ha 13 carte, ne vedi 4 (due in mano e due sul board): ne restano 9.'),
        vf('outs', 'Un gutshot ha la metà degli outs di una scala bilaterale.', true,
          'Il gutshot aspetta un solo valore (4 carte), la bilaterale due (8 carte).'),
      ],
    },
    {
      id: 'u6-l2', titolo: 'Progetti doppi e outs sporchi', tipo: 'teoria',
      schede: [
        sc('re', 'pensa', 'Colore e scala bilaterale insieme? Non sommare a occhi chiusi: 9 + 8 fa 17, ma due carte contano per tutti e due i progetti. Gli outs veri sono 15.',
          { carte: ['9h', '8h'], board: ['7h', '6h', '2c'], numeri: [n('Colore', '9'), n('Scala, senza cuori', '6'), n('Totale', '15 outs')] }),
        sc('re', 'normale', 'Un out è sporco quando completa la tua mano ma ne regala una ancora migliore all’avversario.'),
        sc('jack', 'pensa', 'Esempio: tu hai 9♣8♣ e aspetti la scala, lui ha due cuori. Se esce J♥ o 6♥ tu fai scala, ma lui fa colore. Quei due outs non valgono niente.',
          { mani: [{ nome: 'Tu', carte: ['9c', '8c'] }, { nome: 'Lui', carte: ['Ah', '3h'] }], board: ['Th', '7h', '2s', 'Kc'] }),
        sc('regina', 'normale', 'Quando non vedi le sue carte, sui board pericolosi togli qualche out per prudenza. Meglio un conto un po’ basso che uno troppo ottimista.'),
      ],
      esercizi: [
        numero('outs', 'Colore più scala bilaterale: quanti outs hai in tutto?', 15, 0, 'outs',
          '9 cuori, più T e 5 degli altri tre semi (6 carte): 15 outs.',
          { visuale: { carte: ['9h', '8h'], board: ['7h', '6h', '2c'] }, verifica: { outs: 'scala' } }),
        numero('outs', 'Colore più gutshot: quanti outs hai in tutto?', 12, 0, 'outs',
          '9 cuori per il colore, più i tre 9 che non sono di cuori per la scala: 12.',
          { visuale: { carte: ['Qh', 'Jh'], board: ['Th', '8h', '3c'] }, verifica: { outs: 'scala' } }),
        numero('outs-sporchi', 'Vedi le carte di tutti e due. Quanti outs puliti hai per la scala?', 6, 0, 'outs',
          'J e 6 sono 8 carte, ma J♥ e 6♥ danno il colore all’avversario: restano 6 outs puliti.',
          { visuale: { mani: [{ nome: 'Tu', carte: ['9c', '8c'] }, { nome: 'Avversario', carte: ['Ah', '3h'] }], board: ['Th', '7h', '2s', 'Kc'] },
            verifica: { outs: 'scala', contro: ['Ah', '3h'] } }),
        vf('outs', 'Con progetto di colore e scala bilaterale insieme hai 17 outs.', false,
          'Due carte del tuo seme completano anche la scala: si contano una volta sola. Sono 15.'),
        scelta('outs-sporchi', 'Hai A♥4♥ e speri nel colore. L’avversario ha già il tris di 9. Quale cuori è un out sporco?', [
          si('2♥', 'Ti dà il colore, ma accoppia il 2 del board: lui fa full.'),
          no('K♥'),
          no('7♥'),
          no('J♥'),
        ], 'Una carta che accoppia il board dà il full a chi ha il tris: il tuo colore perde.',
        { visuale: { mani: [{ nome: 'Tu', carte: ['Ah', '4h'] }, { nome: 'Avversario', carte: ['9s', 'Qd'] }], board: ['9h', '9c', '5h', '2d'] },
          verifica: { sporco: { contro: ['9s', 'Qd'], verso: 'colore', carte: { '2♥': '2h', 'K♥': 'Kh', '7♥': '7h', 'J♥': 'Jh' } } } }),
        vf('outs-sporchi', 'Un out sporco può far vincere l’avversario proprio quando completi il tuo progetto.', true,
          'È la definizione: completi la tua mano, ma la sua diventa ancora più forte.'),
      ],
    },
    {
      id: 'u6-l3', titolo: 'La regola del 2 e del 4', tipo: 'teoria',
      schede: [
        sc('re', 'normale', 'Contati gli outs, come diventano percentuali? Trucco veloce: moltiplica per 2 se vedi una carta sola, per 4 se ne vedi due.'),
        sc('re', 'pensa', 'Progetto di colore al turn: 9 × 2 = 18%. Il conto esatto è 9 su 46 carte, cioè 19,6%. Ci siamo quasi.',
          { numeri: [n('Regola del 2', '18%'), n('Esatto', '19,6%')] }),
        sc('re', 'felice', 'Al flop, se sei all-in e vedi turn e river: 9 × 4 = 36%. Il conto esatto dà 35%.',
          { numeri: [n('Regola del 4', '36%'), n('Esatto', '35%')] }),
        sc('regina', 'pensa', 'Attenzione: la regola del 4 vale solo se vedrai davvero due carte, per esempio quando sei all-in. Se al turn ti possono puntare ancora, conta una carta alla volta.'),
        sc('re', 'sorpresa', 'Con tanti outs il 4 esagera: con 15 outs dice 60%, ma il vero è 54%. Correzione: togli un punto per ogni out sopra 8. 60 − 7 = 53.',
          { numeri: [n('15 × 4', '60%'), n('Corretto', '53%'), n('Esatto', '54%')] }),
      ],
      esercizi: [
        numero('regola-2-4', 'Al turn hai 8 outs. Con la regola del 2, che probabilità hai di colpire al river?', 16, 1, '%',
          '8 × 2 = 16%. Il conto esatto è 8 su 46: 17,4%.', { verifica: { regola: { outs: 8, carte: 1 } } }),
        numero('regola-2-4', 'Al flop sei all-in con 9 outs. Con la regola del 4, che probabilità hai di colpire entro il river?', 36, 1, '%',
          '9 × 4 = 36%. Il conto esatto è 35%.', { verifica: { regola: { outs: 9, carte: 2 } } }),
        numero('regola-2-4', 'Al turn hai un gutshot (4 outs). Con la regola del 2, che probabilità hai?', 8, 1, '%',
          '4 × 2 = 8%. Esatto: 4 su 46, 8,7%. Poco: meno di una volta su 10.', { verifica: { regola: { outs: 4, carte: 1 } } }),
        scelta('regola-2-4', 'Al flop sei all-in con 12 outs. Qual è la stima migliore?', [
          si('Circa 45%'), no('Circa 24%'), no('Circa 60%'), no('Circa 12%'),
        ], '12 × 4 = 48, meno 4 di correzione: 44%. Il conto esatto dà 45%.', { verifica: { esatta: { outs: 12, carte: 2 } } }),
        vf('regola-2-4', 'Al flop, se non sei all-in, per decidere un call conviene contare una carta sola.', true,
          'Al turn potresti dover pagare di nuovo: il call di adesso ti compra solo il turn. Regola del 2.'),
        numero('regola-2-4', 'Al flop sei all-in con 15 outs. Usa la regola del 4 con la correzione (togli gli outs sopra 8).', 53, 2, '%',
          '15 × 4 = 60, meno 7: 53%. Il conto esatto è 54%.', { verifica: { regola: { outs: 15, carte: 2, corretta: true } } }),
      ],
    },
    {
      id: 'u6-l4', titolo: 'Conta e stima', tipo: 'pratica',
      schede: [],
      esercizi: [
        gen('outs', 'outs'),
        numero('outs', 'Quanti outs hai per la scala?', 8, 0, 'outs',
          '6-5-4-3: ti va bene un 7 o un 2. Bilaterale: 8 outs.',
          { visuale: { carte: ['6d', '5d'], board: ['4c', '3s', 'Qh'] }, verifica: { outs: 'scala' } }),
        gen('regola-2-4', 'regola-2-4'),
        gen('outs', 'outs'),
        numero('regola-2-4', 'Hai il progetto di colore dell’immagine e sei all-in al flop. Regola del 4: che probabilità hai?', 36, 1, '%',
          '9 outs × 4 = 36%.', { visuale: { carte: ['Kd', 'Td'], board: ['8d', '4d', '2s'] }, verifica: { regola: { outs: 9, carte: 2 }, outs: 'colore' } }),
        gen('regola-2-4', 'regola-2-4'),
        gen('outs', 'outs'),
        gen('regola-2-4', 'regola-2-4'),
      ],
    },
    {
      id: 'u6-l5', titolo: 'Ripasso: outs', tipo: 'ripasso',
      schede: [],
      esercizi: [
        numero('outs', 'Hai doppia coppia. Quanti outs hai per il full?', 4, 0, 'outs',
          'Due re e due 9 ancora nel mazzo: 4 outs per il full.',
          { visuale: { carte: ['Kc', '9d'], board: ['Ks', '9h', '2c'] }, verifica: { outs: 'full' } }),
        numero('outs', 'Quanti outs hai per il colore?', 9, 0, 'outs',
          'Quattro picche in vista: ne restano 9.',
          { visuale: { carte: ['As', '3s'], board: ['Js', '8s', '5d'] }, verifica: { outs: 'colore' } }),
        vf('regola-2-4', 'Con 9 outs al turn hai circa il 18-20% di fare colore al river.', true,
          'Regola del 2: 18%. Esatto: 19,6%.', { verifica: { esatta: { outs: 9, carte: 1 }, almeno: 17, alPiu: 21 } }),
        gen('outs', 'outs'),
        gen('regola-2-4', 'regola-2-4'),
        scelta('outs-sporchi', 'Quando un out è sporco?', [
          si('Quando completa la tua mano ma ne dà una migliore all’avversario'),
          no('Quando è una carta bassa'),
          no('Quando esce al river invece che al turn'),
          no('Quando è dello stesso seme della tua mano'),
        ], 'Lo sporco non sta nella carta, ma in cosa regala all’avversario.'),
        gen('outs', 'outs'),
      ],
    },
    {
      id: 'u6-l6', titolo: 'Sfida: il contatore', tipo: 'sfida',
      schede: [],
      esercizi: [
        ordina('outs', 'Ordina i progetti dal meno outs al più outs.',
          ['Colore', 'Gutshot', 'Colore + scala bilaterale', 'Due overcard', 'Scala bilaterale'],
          ['Gutshot', 'Due overcard', 'Scala bilaterale', 'Colore', 'Colore + scala bilaterale'],
          'Gutshot 4, due overcard 6, bilaterale 8, colore 9, colore più bilaterale 15.'),
        numero('outs', 'Colore più scala bilaterale: quanti outs?', 15, 0, 'outs',
          '9 quadri, più Q e 7 degli altri semi (6 carte): 15.',
          { visuale: { carte: ['Jd', 'Td'], board: ['9d', '8d', '3s'] }, verifica: { outs: 'scala' } }),
        numero('regola-2-4', 'Al flop sei all-in con 8 outs. Regola del 4?', 32, 1, '%',
          '8 × 4 = 32%. Esatto: 31,5%.', { verifica: { regola: { outs: 8, carte: 2 } } }),
        scelta('regola-2-4', 'Al turn hai 6 outs. Quale probabilità è più vicina al vero?', [
          si('Circa 13%'), no('Circa 24%'), no('Circa 6%'), no('Circa 30%'),
        ], '6 × 2 = 12%. Esatto: 6 su 46, 13%.', { verifica: { esatta: { outs: 6, carte: 1 } } }),
        gen('outs', 'outs'),
        gen('regola-2-4', 'regola-2-4'),
        numero('outs-sporchi', 'Vedi le carte di tutti e due. Quanti outs puliti hai per il colore?', 7, 0, 'outs',
          'Le picche sono 9, ma il 9♠ gli dà il poker e il 2♠ accoppia il board e gli dà il full: ne restano 7 puliti.',
          { visuale: { mani: [{ nome: 'Tu', carte: ['As', 'Ts'] }, { nome: 'Avversario', carte: ['9c', '9d'] }], board: ['Ks', '9h', '4s', '2c'] },
            verifica: { outs: 'colore', contro: ['9c', '9d'] } }),
        gen('outs', 'outs'),
      ],
    },
  ],
  test: [
    numero('outs', 'Quanti outs hai per il colore?', 9, 0, 'outs',
      'Le cuori sono 13, ne vedi 4: ne restano 9.',
      { visuale: { carte: ['Jh', '9h'], board: ['Kh', '6h', '2s'] }, verifica: { outs: 'colore' } }),
    numero('outs', 'Quanti outs hai per la scala?', 4, 0, 'outs',
      'Manca solo il 9: gutshot, 4 outs.',
      { visuale: { carte: ['Js', 'Tc'], board: ['8h', '7d', '2c'] }, verifica: { outs: 'scala' } }),
    numero('regola-2-4', 'Al flop sei all-in con 9 outs. Con la regola del 4, che probabilità hai?', 36, 1, '%',
      '9 × 4 = 36%.', { verifica: { regola: { outs: 9, carte: 2 } } }),
  ],
};

// =================================================================================================
// Unità 7: pot odds ed equity
// =================================================================================================
const U7 = {
  id: 'u7', numero: 7, titolo: 'Pot odds ed equity',
  descrizione: 'Quanto spesso devi vincere per chiamare, e quando conviene',
  colore: '#2e86c1', icona: '🧮', personaggio: 're',
  adesivo: 'adesivo-calcolatrice',
  lezioni: [
    {
      id: 'u7-l1', titolo: 'Il prezzo del call', tipo: 'teoria',
      schede: [
        sc('re', 'normale', 'Ogni call ha un prezzo. La domanda giusta è: quanto spesso devo vincere perché questo call non mi faccia perdere soldi?'),
        sc('re', 'pensa', 'Nel piatto ci sono 10bb e l’avversario punta 5bb. Ora il piatto è 15bb e tu paghi 5bb. Se chiami, il piatto finale è 20bb.',
          { numeri: [n('Piatto con la puntata', '15bb'), n('Da pagare', '5bb'), n('Piatto finale', '20bb')] }),
        sc('re', 'felice', 'Equity necessaria = call ÷ (piatto + call) = 5 ÷ 20 = 25%. Ti basta vincere una volta su 4.',
          { numeri: [n('Equity necessaria', '25%')] }),
        sc('regina', 'normale', 'Le misure tornano sempre, imparale: un terzo di piatto vuole il 20%, metà il 25%, due terzi il 29%, tutto il piatto il 33%.',
          { numeri: [n('1/3 di piatto', '20%'), n('1/2 piatto', '25%'), n('2/3 di piatto', '29%'), n('Piatto', '33%')] }),
      ],
      esercizi: [
        numero('pot-odds', 'Nel piatto ci sono 12bb, l’avversario punta 4bb. Che equity ti serve per chiamare?', 20, 1, '%',
          'Piatto con la puntata 16bb, call 4bb: 4 ÷ 20 = 20%.',
          { visuale: { numeri: [n('Piatto con la puntata', '16bb'), n('Da pagare', '4bb')] }, verifica: { equitaNecessaria: { piatto: 16, call: 4 } } }),
        numero('pot-odds', 'Nel piatto ci sono 8bb, l’avversario punta 8bb. Che equity ti serve?', 33, 1, '%',
          'Piatto con la puntata 16bb, call 8bb: 8 ÷ 24 = 33%. Puntata da piatto: un terzo.',
          { visuale: { numeri: [n('Piatto con la puntata', '16bb'), n('Da pagare', '8bb')] }, verifica: { equitaNecessaria: { piatto: 16, call: 8 } } }),
        numero('pot-odds', 'Nel piatto ci sono 20bb, l’avversario punta 15bb. Che equity ti serve?', 30, 1, '%',
          'Piatto con la puntata 35bb, call 15bb: 15 ÷ 50 = 30%.',
          { visuale: { numeri: [n('Piatto con la puntata', '35bb'), n('Da pagare', '15bb')] }, verifica: { equitaNecessaria: { piatto: 35, call: 15 } } }),
        scelta('pot-odds', 'Ti puntano metà del piatto. Quanta equity ti serve per chiamare?', [
          si('25%'), no('50%'), no('33%'), no('20%'),
        ], 'Piatto 1, puntata 0,5: paghi 0,5 per un piatto finale di 2. 0,5 ÷ 2 = 25%.',
        { verifica: { equitaNecessaria: { piatto: 1.5, call: 0.5 } } }),
        vf('pot-odds', 'Più grande è la puntata dell’avversario, meno equity ti serve per chiamare.', false,
          'È il contrario: una puntata grande costa di più, quindi devi vincere più spesso.'),
        numero('pot-odds', 'Nel piatto ci sono 10bb, l’avversario punta 20bb (il doppio del piatto). Che equity ti serve?', 40, 1, '%',
          'Piatto con la puntata 30bb, call 20bb: 20 ÷ 50 = 40%.',
          { visuale: { numeri: [n('Piatto con la puntata', '30bb'), n('Da pagare', '20bb')] }, verifica: { equitaNecessaria: { piatto: 30, call: 20 } } }),
        scelta('pot-odds', 'Il piatto, con la puntata, è di 15bb e devi pagare 5bb. Che quota ti offre il piatto?', [
          si('3 a 1'), no('2 a 1'), no('4 a 1'), no('1 a 3'),
        ], '15 contro 5: 3 a 1. Vinci 3 per ogni 1 che rischi, quindi ti basta vincere 1 volta su 4 (25%).',
        { verifica: { quota: { piatto: 15, call: 5 } } }),
      ],
    },
    {
      id: 'u7-l2', titolo: 'Equity contro prezzo', tipo: 'teoria',
      schede: [
        sc('re', 'normale', 'Ora metti insieme le due cose: l’equity (dagli outs) e il prezzo (dalle pot odds). Equity più alta del prezzo: call. Più bassa: fold.'),
        sc('re', 'pensa', 'Turn, progetto di colore: 9 outs, circa il 20%. Ti puntano metà piatto e serve il 25%. 20 è meno di 25: fold.',
          { carte: ['Kh', 'Jh'], board: ['9h', '4h', '2c', '6s'], numeri: [n('Equity', '≈ 20%'), n('Serve', '25%')] }),
        sc('jack', 'felice', 'Se invece ti puntano un quarto del piatto, serve solo il 17%. Il tuo 20% basta: call. Stesse carte, prezzo diverso, scelta diversa.',
          { numeri: [n('Equity', '≈ 20%'), n('Serve', '17%')] }),
        sc('regina', 'normale', 'All-in al flop? Vedrai turn e river: conta l’equity con la regola del 4.'),
      ],
      esercizi: [
        scelta('equity-vs-prezzo', 'Turn. Nel piatto ci sono 20bb e l’avversario punta 4bb. Hai 8 outs. Che fai?', [
          si('Call', 'Serve il 14%, e 8 outs al river valgono circa il 17%.'),
          no('Fold'),
        ], 'Piatto con la puntata 24bb, call 4bb: serve 4 ÷ 28 = 14%. Con 8 outs hai 8 su 46, il 17%: il call guadagna.',
        { visuale: { carte: ['Ts', '9c'], board: ['8d', '7h', '2s', 'Kc'], numeri: [n('Piatto con la puntata', '24bb'), n('Da pagare', '4bb')] },
          verifica: { decisione: { piatto: 24, call: 4, outs: 8, verso: 'scala', carte: 1 } } }),
        scelta('equity-vs-prezzo', 'Turn. Nel piatto ci sono 20bb e l’avversario punta 10bb. Hai un progetto di colore. Che fai?', [
          no('Call'),
          si('Fold', 'Serve il 25%, e il colore al river arriva solo il 20% delle volte circa.'),
        ], 'Piatto con la puntata 30bb, call 10bb: serve 10 ÷ 40 = 25%. 9 outs su 46 fanno il 19,6%: troppo poco.',
        { visuale: { carte: ['Kh', 'Jh'], board: ['9h', '4h', '2c', '6s'], numeri: [n('Piatto con la puntata', '30bb'), n('Da pagare', '10bb')] },
          verifica: { decisione: { piatto: 30, call: 10, outs: 9, verso: 'colore', carte: 1 } } }),
        scelta('equity-vs-prezzo', 'Flop. Nel piatto ci sono 30bb e l’avversario va all-in per 30bb. Hai colore e scala bilaterale. Che fai?', [
          si('Call', 'Vedi due carte con 15 outs: più del 50%.'),
          no('Fold'),
        ], 'Serve 30 ÷ 90 = 33%. Con 15 outs e due carte da vedere hai il 54%: call senza pensarci.',
        { visuale: { carte: ['Jd', 'Td'], board: ['9d', '8d', '3s'], numeri: [n('Piatto con la puntata', '60bb'), n('Da pagare', '30bb')] },
          verifica: { decisione: { piatto: 60, call: 30, outs: 15, verso: 'scala', carte: 2 } } }),
        scelta('equity-vs-prezzo', 'Turn. Nel piatto ci sono 10bb e l’avversario punta 10bb. Hai un gutshot. Che fai?', [
          no('Call'),
          si('Fold', 'Serve il 33% e ne hai meno del 9%.'),
        ], 'Puntata da piatto: serve il 33%. 4 outs su 46 sono l’8,7%. Fold.',
        { visuale: { carte: ['Js', 'Tc'], board: ['8h', '7d', '2c', 'Ks'], numeri: [n('Piatto con la puntata', '20bb'), n('Da pagare', '10bb')] },
          verifica: { decisione: { piatto: 20, call: 10, outs: 4, verso: 'scala', carte: 1 } } }),
        scelta('equity-vs-prezzo', 'Flop. Nel piatto ci sono 20bb e l’avversario va all-in per 40bb. Hai un progetto di colore. Che fai?', [
          no('Call'),
          si('Fold', 'Serve il 40%, il colore entro il river arriva il 35% delle volte.'),
        ], 'Piatto con la puntata 60bb, call 40bb: serve il 40%. 9 outs con due carte da vedere fanno il 35%: per poco, ma è fold.',
        { visuale: { carte: ['6h', '5h'], board: ['Kh', '9h', '3c'], numeri: [n('Piatto con la puntata', '60bb'), n('Da pagare', '40bb')] },
          verifica: { decisione: { piatto: 60, call: 40, outs: 9, verso: 'colore', carte: 2 } } }),
        vf('equity-vs-prezzo', 'Se la tua equity è più alta dell’equity necessaria, il call guadagna nel lungo periodo.', true,
          'Vuol dire che vinci più spesso di quanto il prezzo richieda: in media il call rende.'),
      ],
    },
    {
      id: 'u7-l3', titolo: 'Implied odds, in breve', tipo: 'teoria',
      schede: [
        sc('jack', 'normale', 'A volte il prezzo sembra caro, ma se colpisci vincerai altre fiche nelle strade dopo. Quelle fiche future si chiamano implied odds.'),
        sc('re', 'pensa', 'Esempio: turn, 4 outs, devi pagare 10bb e nel piatto ce ne sono 20. Vinci 4 volte su 46: le altre 42 perdi 10bb, 420bb in tutto.',
          { numeri: [n('Vinci', '4 volte su 46'), n('Perdi', '42 × 10bb = 420bb')] }),
        sc('re', 'normale', 'Nelle 4 vittorie devi recuperare quei 420bb: 105bb a vittoria. Nel piatto ce ne sono già 20, quindi al river ne servono altri 85. Tantissimi.',
          { numeri: [n('Serve a vittoria', '105bb'), n('Già nel piatto', '20bb'), n('Da vincere dopo', '85bb')] }),
        sc('regina', 'normale', 'Le implied odds sono buone quando il tuo progetto è nascosto e l’avversario ha una mano forte che pagherà. Sono scarse quando il progetto si vede o gli stack sono corti.'),
      ],
      esercizi: [
        scelta('implied-odds', 'Turn: hai 4 outs, devi pagare 10bb, nel piatto ci sono 20bb (con la puntata). Quanto devi vincere in più al river, come minimo, per andare in pari?', [
          si('Circa 85bb'), no('Circa 20bb'), no('Circa 10bb'), no('Circa 300bb'),
        ], 'Perdi 42 volte 10bb = 420bb; nelle 4 vittorie servono 105bb a volta, e 20 ci sono già: mancano 85bb.',
        { verifica: { implicite: { outs: 4, invisibili: 46, piatto: 20, call: 10 } } }),
        numero('implied-odds', 'Turn: hai 9 outs, devi pagare 10bb, nel piatto ci sono 30bb (con la puntata). Quanto devi vincere in più al river, come minimo?', 11, 2, 'bb',
          'Perdi 37 volte 10bb = 370bb; nelle 9 vittorie servono 41bb a volta, 30 ci sono già: ne mancano circa 11.',
          { verifica: { implicite: { outs: 9, invisibili: 46, piatto: 30, call: 10 } } }),
        vf('implied-odds', 'Le implied odds contano di più quando gli stack sono profondi.', true,
          'Con tante fiche dietro c’è più da vincere dopo, quando colpisci.'),
        vf('implied-odds', 'Se l’avversario è già all-in, le implied odds non esistono.', true,
          'Non ha più fiche da mettere: dopo non c’è niente in più da vincere.'),
        scelta('implied-odds', 'In quale caso le implied odds sono migliori?', [
          si('Hai una coppia piccola e speri nel tris contro chi ha una coppia alta', 'Il tris è nascosto e lui, con la coppia alta, pagherà.'),
          no('Sul board ci sono già 4 picche e speri nella quinta', 'Se esce la picche lo vede anche lui: non ti paga.'),
          no('Dietro restano solo 2bb', 'Non c’è quasi niente da vincere dopo.'),
          no('La tua carta fa scala anche a lui'),
        ], 'Servono due cose: un progetto che non si vede e un avversario con una mano che paga.'),
        scelta('implied-odds', 'Completi il colore con la terza cuori sul board. Perché a volte l’avversario non paga più?', [
          si('Vede anche lui che il colore è possibile e rallenta'),
          no('Perché le cuori valgono meno'),
          no('Perché al river non si può puntare'),
          no('Perché il colore perde sempre contro il tris'),
        ], 'Un progetto che si vede rende meno: chi ha una coppia alta diventa prudente.'),
      ],
    },
    {
      id: 'u7-l4', titolo: 'Call o fold?', tipo: 'pratica',
      schede: [],
      esercizi: [
        gen('pot-odds', 'pot-odds'),
        gen('equity-necessaria', 'pot-odds'),
        scelta('equity-vs-prezzo', 'Turn. Nel piatto ci sono 15bb e l’avversario punta 3bb. Hai il progetto di colore. Che fai?', [
          si('Call', 'Serve il 14%, il colore al river arriva quasi il 20% delle volte.'),
          no('Fold'),
        ], 'Piatto con la puntata 18bb, call 3bb: serve 3 ÷ 21 = 14%. 9 outs su 46 fanno il 19,6%: call.',
        { visuale: { carte: ['Ac', 'Tc'], board: ['Qc', '7c', '3d', '2h'], numeri: [n('Piatto con la puntata', '18bb'), n('Da pagare', '3bb')] },
          verifica: { decisione: { piatto: 18, call: 3, outs: 9, verso: 'colore', carte: 1 } } }),
        gen('pot-odds', 'pot-odds'),
        scelta('equity-vs-prezzo', 'Turn. Nel piatto ci sono 30bb e l’avversario punta 6bb. Hai una scala bilaterale. Che fai?', [
          si('Call', 'Serve il 14%, ne hai il 17%.'),
          no('Fold'),
        ], 'Piatto con la puntata 36bb, call 6bb: 6 ÷ 42 = 14%. 8 outs su 46 sono il 17,4%: call.',
        { visuale: { carte: ['6d', '5d'], board: ['4c', '3s', 'Qh', 'Kc'], numeri: [n('Piatto con la puntata', '36bb'), n('Da pagare', '6bb')] },
          verifica: { decisione: { piatto: 36, call: 6, outs: 8, verso: 'scala', carte: 1 } } }),
        gen('equity-necessaria', 'pot-odds'),
        scelta('equity-vs-prezzo', 'Turn. Nel piatto ci sono 12bb e l’avversario punta 12bb. Hai la scala bilaterale. Che fai?', [
          no('Call'),
          si('Fold', 'Serve il 33%, ne hai il 17%.'),
        ], 'Puntata da piatto: serve il 33%. 8 outs al river sono il 17,4%. Senza grandi implied odds è fold.',
        { visuale: { carte: ['Ts', '9s'], board: ['8c', '7d', '2h', '3c'], numeri: [n('Piatto con la puntata', '24bb'), n('Da pagare', '12bb')] },
          verifica: { decisione: { piatto: 24, call: 12, outs: 8, verso: 'scala', carte: 1 } } }),
        gen('pot-odds', 'pot-odds'),
      ],
    },
    {
      id: 'u7-l5', titolo: 'Ripasso: prezzi e probabilità', tipo: 'ripasso',
      schede: [],
      esercizi: [
        numero('pot-odds', 'Ti puntano un terzo del piatto. Che equity ti serve per chiamare?', 20, 1, '%',
          'Piatto 3, puntata 1: paghi 1 per un piatto finale di 5. 20%.', { verifica: { equitaNecessaria: { piatto: 4, call: 1 } } }),
        numero('pot-odds', 'Ti puntano due terzi del piatto. Che equity ti serve?', 29, 1, '%',
          'Piatto 3, puntata 2: paghi 2 su un piatto finale di 7. 28,6%.', { verifica: { equitaNecessaria: { piatto: 5, call: 2 } } }),
        numero('regola-2-4', 'Al turn hai 9 outs. Con la regola del 2, che probabilità hai?', 18, 1, '%',
          '9 × 2 = 18%. Esatto: 19,6%.', { verifica: { regola: { outs: 9, carte: 1 } } }),
        gen('equity-necessaria', 'pot-odds'),
        vf('implied-odds', 'Con le implied odds si può chiamare anche quando l’equity è un po’ sotto il prezzo.', true,
          'Se, quando colpisci, vinci altre fiche dopo, il prezzo vero del call è più basso.'),
        gen('outs', 'outs'),
        gen('pot-odds', 'pot-odds'),
      ],
    },
    {
      id: 'u7-l6', titolo: 'Sfida: la calcolatrice', tipo: 'sfida',
      schede: [],
      esercizi: [
        numero('pot-odds', 'Nel piatto ci sono 18bb, l’avversario punta 6bb. Che equity ti serve?', 20, 1, '%',
          'Piatto con la puntata 24bb, call 6bb: 6 ÷ 30 = 20%. Un terzo di piatto, 20%.',
          { visuale: { numeri: [n('Piatto con la puntata', '24bb'), n('Da pagare', '6bb')] }, verifica: { equitaNecessaria: { piatto: 24, call: 6 } } }),
        scelta('equity-vs-prezzo', 'Flop. Nel piatto ci sono 20bb e l’avversario va all-in per 20bb. Hai colore e gutshot. Che fai?', [
          si('Call', 'Vedi due carte con 12 outs: circa il 45%, e ne serve il 33%.'),
          no('Fold'),
        ], 'Serve 20 ÷ 60 = 33%. 12 outs con turn e river: 45%. Call.',
        { visuale: { carte: ['Qh', 'Jh'], board: ['Th', '8h', '3c'], numeri: [n('Piatto con la puntata', '40bb'), n('Da pagare', '20bb')] },
          verifica: { decisione: { piatto: 40, call: 20, outs: 12, verso: 'scala', carte: 2 } } }),
        scelta('equity-vs-prezzo', 'Turn. Nel piatto ci sono 16bb e l’avversario punta 12bb. Hai il progetto di colore. Che fai?', [
          no('Call'),
          si('Fold', 'Serve il 30%, ne hai circa il 20%.'),
        ], 'Piatto con la puntata 28bb, call 12bb: 12 ÷ 40 = 30%. 9 outs al river: 19,6%. Fold.',
        { visuale: { carte: ['Kd', 'Qd'], board: ['8d', '5d', '2c', '3h'], numeri: [n('Piatto con la puntata', '28bb'), n('Da pagare', '12bb')] },
          verifica: { decisione: { piatto: 28, call: 12, outs: 9, verso: 'colore', carte: 1 } } }),
        numero('implied-odds', 'Turn: hai 8 outs, devi pagare 8bb e nel piatto ce ne sono 24 (con la puntata). Quanto devi vincere in più al river, come minimo?', 14, 2, 'bb',
          'Perdi 38 volte 8bb = 304bb; nelle 8 vittorie servono 38bb a volta, 24 ci sono già: ne mancano 14.',
          { verifica: { implicite: { outs: 8, invisibili: 46, piatto: 24, call: 8 } } }),
        gen('equity-necessaria', 'pot-odds'),
        gen('pot-odds', 'pot-odds'),
        gen('regola-2-4', 'regola-2-4'),
      ],
    },
  ],
  test: [
    numero('pot-odds', 'Nel piatto ci sono 10bb, l’avversario punta 5bb. Che equity ti serve per chiamare?', 25, 1, '%',
      'Piatto con la puntata 15bb, call 5bb: 5 ÷ 20 = 25%.', { verifica: { equitaNecessaria: { piatto: 15, call: 5 } } }),
    scelta('pot-odds', 'Ti puntano tutto il piatto. Quanta equity ti serve per chiamare?', [
      si('33%'), no('50%'), no('25%'), no('100%'),
    ], 'Piatto 1, puntata 1: paghi 1 per un piatto finale di 3.', { verifica: { equitaNecessaria: { piatto: 2, call: 1 } } }),
    scelta('equity-vs-prezzo', 'Turn. Nel piatto ci sono 20bb e l’avversario punta 10bb. Hai un progetto di colore. Che fai?', [
      no('Call'), si('Fold'),
    ], 'Serve il 25%, il colore al river arriva il 19,6% delle volte.',
    { visuale: { carte: ['Kh', 'Jh'], board: ['9h', '4h', '2c', '6s'] },
      verifica: { decisione: { piatto: 30, call: 10, outs: 9, verso: 'colore', carte: 1 } } }),
  ],
};

// =================================================================================================
// Unità 8: difendere e attaccare preflop
// =================================================================================================
const U8 = {
  id: 'u8', numero: 8, titolo: 'Difendere e attaccare preflop',
  descrizione: '3bet per valore e come bluff, difesa dal BB, contro la 3bet e lo squeeze',
  colore: '#2f8f5b', icona: '⚔️', personaggio: 'jack',
  adesivo: 'adesivo-tre-bet',
  lezioni: [
    {
      id: 'u8-l1', titolo: 'La 3bet: valore e bluff', tipo: 'teoria',
      schede: [
        sc('jack', 'felice', 'Qualcuno apre e tu rilanci: è una 3bet. Si fa per due motivi. Per valore, perché la tua mano è migliore della sua. O come bluff, per fargliela buttare.'),
        sc('regina', 'normale', 'Per valore: AA, KK, QQ, AK. Vuoi che ti paghino mani peggiori.',
          { griglia: { evidenzia: ['AA', 'KK', 'QQ', 'AKs', 'AKo'] } }),
        sc('jack', 'pensa', 'Per bluff scelgo mani come A5 suited: se mi chiamano posso ancora fare colore o scala, e il mio asso rende meno probabile che lui abbia AA o AK.',
          { carte: ['As', '5s'] }),
        sc('jack', 'normale', 'E perché non A5 offsuit? Perché quando ti chiamano ha poco su cui contare. Dallo SB contro il BTN il motore fa 3bet con A5s e butta A5o.',
          { carte: ['Ad', '5c'] }),
      ],
      esercizi: [
        pre('3bet', vsOpen('SB', 'BTN'), 'A5s', 'raise', 'Il BTN apre, sei in SB con A5 suited. Che fai?',
          'Bluff da manuale: l’asso blocca le sue mani migliori e il seme ti lascia giocare se ti chiama.'),
        pre('3bet', vsOpen('SB', 'BTN'), 'A5o', 'fold', 'Stessa situazione, ma con A5 offsuit. Che fai?',
          'Senza seme la mano gioca male quando la 3bet viene chiamata: fold.'),
        pre('3bet', vsOpen('BB', 'BTN'), 'AA', 'raise', 'Il BTN apre, sei in BB con AA. Che fai?',
          '3bet per valore: vuoi far entrare più fiche possibile con la mano migliore.'),
        pre('3bet', vsOpen('BTN', 'UTG'), 'KQs', 'raise', 'UTG apre, sei al BTN con KQ suited. Che fai?',
          'Il motore fa 3bet: KQs è forte e giocherai in posizione.'),
        scelta('3bet', 'Perché A5 suited è un buon bluff da 3bet?', [
          si('Ha un asso che toglie AA e AK all’avversario, e può fare colore e scala'),
          no('Perché è una mano premium'),
          no('Perché vince quasi sempre se viene chiamata'),
          no('Perché le carte basse spaventano'),
        ], 'Un buon bluff toglie mani forti all’avversario e ha ancora possibilità se viene chiamato.'),
        vf('3bet', 'Una 3bet per valore vuole essere chiamata da mani peggiori.', true,
          'È il senso del valore: far mettere fiche a chi ha meno di te.'),
        scelta('3bet', 'Quale di queste è una 3bet per valore?', [
          si('K♠ K♦'), no('A♣ 5♣', 'Questa è più un bluff.'), no('7♦ 6♣'), no('2♠ 2♥'),
        ], 'KK è una delle mani più forti: rilanci perché vuoi essere pagato.'),
      ],
    },
    {
      id: 'u8-l2', titolo: 'Difendere il big blind', tipo: 'teoria',
      schede: [
        sc('regina', 'normale', 'In BB hai già messo 1bb. Se il BTN apre a 2.5bb, ti costa solo 1.5bb vedere il flop.',
          { tavolo: { heroPos: 'BB', pot: 4, posti: [
            { pos: 'UTG', stato: 'fold' }, { pos: 'HJ', stato: 'fold' }, { pos: 'CO', stato: 'fold' },
            { pos: 'BTN', stato: 'attivo', puntata: 2.5 }, { pos: 'SB', stato: 'fold', puntata: 0.5 }, { pos: 'BB', stato: 'hero', puntata: 1 }] } }),
        sc('re', 'pensa', 'Il piatto è 2.5 + 1 + 0.5 = 4bb e tu paghi 1.5bb: ti serve circa il 27% di equity. Tante mani ce l’hanno.',
          { numeri: [n('Piatto', '4bb'), n('Da pagare', '1.5bb'), n('Equity necessaria', '≈ 27%')] }),
        sc('regina', 'felice', 'Per questo contro il BTN il BB difende più di metà delle mani. Il motore chiama anche con K2s, Q8o e 98o.',
          { griglia: { evidenzia: ['K2s', 'Q8o', '98o'] } }),
        sc('jack', 'pensa', 'Contro UTG invece stringi: il suo range è forte e giochi fuori posizione. Lì K9o va buttata.',
          { carte: ['Kh', '9c'] }),
      ],
      esercizi: [
        numero('difesa-bb', 'Il CO apre a 2.5bb, tu sei in BB. Che equity ti serve per chiamare?', 27, 1.5, '%',
          'Piatto 2.5 + 0.5 + 1 = 4bb, paghi 1.5bb: 1.5 ÷ 5.5 = 27%.', { verifica: { equitaNecessaria: { piatto: 4, call: 1.5 } } }),
        numero('difesa-bb', 'Lo SB apre a 3bb, tu sei in BB. Che equity ti serve per chiamare?', 33, 1.5, '%',
          'Piatto 3 + 1 = 4bb, paghi 2bb: 2 ÷ 6 = 33%. Più caro che contro il BTN.', { verifica: { equitaNecessaria: { piatto: 4, call: 2 } } }),
        pre('difesa-bb', vsOpen('BB', 'BTN'), 'K2s', 'call', 'Il BTN apre, sei in BB con K2 suited. Che fai?',
          'Prezzo buono e un re col seme: il motore difende chiamando.'),
        pre('difesa-bb', vsOpen('BB', 'BTN'), '76o', 'fold', 'Il BTN apre, sei in BB con 76 offsuit. Che fai?',
          'Anche col prezzo scontato, le offsuit basse si buttano: fold.'),
        pre('difesa-bb', vsOpen('BB', 'UTG'), 'K9o', 'fold', 'UTG apre, sei in BB con K9 offsuit. Che fai?',
          'Contro il range forte di UTG, K9o è dominata troppo spesso: fold.'),
        pre('difesa-bb', vsOpen('BB', 'BTN'), 'Q8o', 'call', 'Il BTN apre, sei in BB con Q8 offsuit. Che fai?',
          'Contro il BTN il range si allarga: Q8o si difende col call.'),
        vf('difesa-bb', 'In BB si difendono più mani contro il BTN che contro UTG.', true,
          'Il motore difende più di metà delle mani contro il BTN, poco più di un quarto contro UTG.',
          { verifica: { difesa: { piu: 'BTN', meno: 'UTG' } } }),
        scelta('difesa-bb', 'Perché il BB difende tante mani?', [
          si('Ha già messo 1bb, quindi il call costa poco'),
          no('Perché parla per ultimo dopo il flop'),
          no('Perché il BTN bluffa sempre'),
          no('Perché in BB le carte valgono di più'),
        ], 'Il buio già messo rende il prezzo basso. Ma attento: dopo il flop il BB parla prima, ed è uno svantaggio.'),
      ],
    },
    {
      id: 'u8-l3', titolo: 'Contro la 3bet, e lo squeeze', tipo: 'teoria',
      schede: [
        sc('regina', 'normale', 'Hai aperto e ti arriva una 3bet. Le scelte sono tre: fold, call o 4bet. E ora il prezzo è più caro.'),
        sc('re', 'pensa', 'Apri dal BTN a 2.5bb e il BB rilancia a 10bb. Nel piatto ci sono 13bb e tu paghi 7.5bb: ti serve circa il 37%.',
          { numeri: [n('Piatto', '13bb'), n('Da pagare', '7.5bb'), n('Equity necessaria', '≈ 37%')] }),
        sc('jack', 'normale', 'Si chiamano le coppie medie e le suited che giocano bene dopo il flop, come 77 o 76s. Le offsuit deboli come A8o si buttano.',
          { griglia: { evidenzia: ['77', '76s', 'A8o'] } }),
        sc('jack', 'felice', 'Lo squeeze: uno apre, un altro chiama e tu rilanci forte. Nel piatto ci sono soldi morti, e chi ha solo chiamato di rado ha una mano fortissima.',
          { tavolo: { heroPos: 'BB', pot: 6.5, posti: [
            { pos: 'UTG', stato: 'fold' }, { pos: 'HJ', stato: 'fold' }, { pos: 'CO', stato: 'attivo', puntata: 2.5 },
            { pos: 'BTN', stato: 'attivo', puntata: 2.5 }, { pos: 'SB', stato: 'fold', puntata: 0.5 }, { pos: 'BB', stato: 'hero', puntata: 1 }] } }),
      ],
      esercizi: [
        numero('contro-3bet', 'Hai aperto dal BTN a 2.5bb, il BB fa 3bet a 10bb. Nel piatto ci sono 13bb. Che equity ti serve per chiamare?', 37, 1.5, '%',
          'Paghi 7.5bb: 7.5 ÷ (13 + 7.5) = 36,6%.', { verifica: { equitaNecessaria: { piatto: 13, call: 7.5 } } }),
        pre('contro-3bet', vs3bet('BTN', 'BB'), '77', 'call', 'Hai aperto dal BTN con 77 e il BB fa 3bet. Che fai?',
          'Una coppia media gioca bene in posizione e può fare tris: call.'),
        pre('contro-3bet', vs3bet('BTN', 'BB'), 'A8o', 'fold', 'Hai aperto dal BTN con A8 offsuit e il BB fa 3bet. Che fai?',
          'Contro una 3bet, A8o è dominata da AQ, AK e simili: fold.'),
        pre('contro-3bet', vs3bet('BTN', 'BB'), 'AA', 'raise', 'Hai aperto dal BTN con AA e il BB fa 3bet. Che fai?',
          '4bet per valore: hai la mano migliore possibile.'),
        pre('contro-3bet', vs3bet('CO', 'BTN'), 'KJo', 'fold', 'Hai aperto dal CO con KJ offsuit e il BTN fa 3bet. Che fai?',
          'KJo contro una 3bet, e fuori posizione: fold.'),
        pre('squeeze', squeeze('BB', 'CO', 'BTN'), 'TT', 'raise', 'Il CO apre, il BTN chiama. Sei in BB con TT. Che fai?',
          'Squeeze per valore: TT è avanti a quasi tutte le mani che chiamano, e i soldi morti sono tanti.'),
        pre('squeeze', squeeze('BB', 'CO', 'BTN'), 'A8o', 'fold', 'Il CO apre, il BTN chiama. Sei in BB con A8 offsuit. Che fai?',
          'In un piatto a tre A8o soffre: fold.'),
        vf('contro-3bet', 'Contro una 3bet conviene chiamare con tutte le mani con cui hai aperto.', false,
          'Il prezzo è più alto e il range che fa 3bet è più forte: molte aperture vanno buttate.'),
      ],
    },
    {
      id: 'u8-l4', titolo: 'Al tavolo preflop', tipo: 'pratica',
      schede: [],
      esercizi: [
        gen('preflop-difesa-bb', 'difesa-bb'),
        gen('preflop-3bet', '3bet'),
        pre('difesa-bb', vsOpen('BB', 'BTN'), '98o', 'call', 'Il BTN apre, sei in BB con 98 offsuit. Che fai?',
          'Prezzo buono contro un range largo: il motore difende.'),
        gen('preflop-difesa-bb', 'difesa-bb'),
        pre('contro-3bet', vs3bet('BTN', 'BB'), '76s', 'call', 'Hai aperto dal BTN con 76 suited e il BB fa 3bet. Che fai?',
          'Suited e connessa, in posizione: call.'),
        gen('preflop-3bet', '3bet'),
        pre('contro-3bet', vs3bet('CO', 'BTN'), null, null, 'Hai aperto dal CO e il BTN fa 3bet. Che fai?',
          'Contro la 3bet in posizione del BTN: call con coppie e suited buone, 4bet con le più forti, fold con le offsuit deboli.'),
        gen('preflop-difesa-bb', 'difesa-bb'),
      ],
    },
    {
      id: 'u8-l5', titolo: 'Ripasso: 3bet e difesa', tipo: 'ripasso',
      schede: [],
      esercizi: [
        scelta('3bet', 'Quale di queste mani è un buon bluff da 3bet?', [
          si('A♦ 5♦'), no('7♣ 2♦'), no('K♠ K♥', 'Questa è una 3bet per valore.'), no('Q♠ 9♦'),
        ], 'L’asso blocca le mani forti dell’avversario e il seme lascia speranze se ti chiamano.'),
        pre('difesa-bb', vsOpen('BB', 'BTN'), 'T7o', 'fold', 'Il BTN apre, sei in BB con T7 offsuit. Che fai?',
          'Anche in BB qualche mano si butta: T7o è troppo debole.'),
        pre('difesa-bb', vsOpen('BB', 'UTG'), '98s', 'call', 'UTG apre, sei in BB con 98 suited. Che fai?',
          'Le suited connesse giocano bene col prezzo del BB anche contro UTG: call.'),
        numero('difesa-bb', 'Il BTN apre a 2.5bb, sei in BB. Che equity ti serve per chiamare?', 27, 1.5, '%',
          'Piatto 4bb, paghi 1.5bb: 27%.', { verifica: { equitaNecessaria: { piatto: 4, call: 1.5 } } }),
        gen('preflop-3bet', '3bet'),
        gen('preflop-difesa-bb', 'difesa-bb'),
        pre('contro-3bet', vs3bet('BTN', 'BB'), 'QJo', 'fold', 'Hai aperto dal BTN con QJ offsuit e il BB fa 3bet. Che fai?',
          'Offsuit senza asso contro una 3bet: fold.'),
      ],
    },
    {
      id: 'u8-l6', titolo: 'Sfida: guerra preflop', tipo: 'sfida',
      schede: [],
      esercizi: [
        pre('3bet', vsOpen('SB', 'BTN'), 'KQo', 'raise', 'Il BTN apre, sei in SB con KQ offsuit. Che fai?',
          'Dallo SB il motore preferisce la 3bet al call: giocare fuori posizione in un piatto piccolo è scomodo.'),
        pre('difesa-bb', vsOpen('BB', 'BTN'), 'J8o', 'call', 'Il BTN apre, sei in BB con J8 offsuit. Che fai?',
          'Contro il BTN il BB difende largo: call.'),
        pre('contro-3bet', vs3bet('BTN', 'BB'), 'JJ', 'raise', 'Hai aperto dal BTN con JJ e il BB fa 3bet. Che fai?',
          'Il motore fa 4bet: contro il range largo di 3bet del BB, JJ è forte.'),
        pre('contro-3bet', vs3bet('CO', 'BTN'), '99', 'call', 'Hai aperto dal CO con 99 e il BTN fa 3bet. Che fai?',
          'Troppo forte per buttarla, non abbastanza per la 4bet: call.'),
        pre('squeeze', squeeze('BB', 'CO', 'BTN'), 'AA', 'raise', 'Il CO apre, il BTN chiama. Sei in BB con AA. Che fai?',
          'Squeeze per valore, e grande: vuoi giocare contro un solo avversario.'),
        numero('contro-3bet', 'Hai aperto dal BTN a 2.5bb e lo SB fa 3bet a 10bb. Nel piatto ci sono 13.5bb (anche il BB). Che equity ti serve per chiamare?', 36, 1.5, '%',
          'Paghi 7.5bb: 7.5 ÷ (13.5 + 7.5) = 35,7%.', { verifica: { equitaNecessaria: { piatto: 13.5, call: 7.5 } } }),
        gen('preflop-3bet', '3bet'),
        gen('preflop-difesa-bb', 'difesa-bb'),
      ],
    },
  ],
  test: [
    pre('3bet', vsOpen('SB', 'BTN'), 'A5s', 'raise', 'Il BTN apre, sei in SB con A5 suited. Che fai?',
      'Bluff da 3bet: asso bloccante e seme.'),
    pre('difesa-bb', vsOpen('BB', 'BTN'), 'K2s', 'call', 'Il BTN apre, sei in BB con K2 suited. Che fai?',
      'Prezzo scontato e un re col seme: call.'),
    numero('difesa-bb', 'Il BTN apre a 2.5bb, sei in BB. Che equity ti serve per chiamare?', 27, 1.5, '%',
      'Piatto 4bb, paghi 1.5bb: 27%.', { verifica: { equitaNecessaria: { piatto: 4, call: 1.5 } } }),
    pre('contro-3bet', vs3bet('BTN', 'BB'), 'A8o', 'fold', 'Hai aperto dal BTN con A8 offsuit e il BB fa 3bet. Che fai?',
      'A8o contro una 3bet è dominata: fold.'),
  ],
};

// =================================================================================================
// Unità 9: il flop
// =================================================================================================
const U9 = {
  id: 'u9', numero: 9, titolo: 'Il flop',
  descrizione: 'Texture del board, vantaggio di range e di nuts, c-bet piccola, grande o check',
  colore: '#8e44ad', icona: '🃏', personaggio: 'regina',
  adesivo: 'adesivo-flop',
  lezioni: [
    {
      id: 'u9-l1', titolo: 'Leggere il board', tipo: 'teoria',
      schede: [
        sc('regina', 'normale', 'Prima della tua mano, guarda il board. La sua texture ti dice chi è contento e chi no.'),
        sc('regina', 'pensa', 'Secco: carte lontane fra loro e di semi diversi, come K♠7♦2♣. Pochi progetti possibili.',
          { board: ['Ks', '7d', '2c'] }),
        sc('jack', 'pensa', 'Bagnato: carte vicine e due dello stesso seme, come J♥T♥8♣. Tanti progetti di scala e colore.',
          { board: ['Jh', 'Th', '8c'] }),
        sc('regina', 'normale', 'Accoppiato: due carte uguali, come 8-8-3. Monotone: tutte e tre dello stesso seme, come K♥8♥4♥.',
          { board: ['Kh', '8h', '4h'] }),
      ],
      esercizi: [
        scelta('texture', 'Com’è questo flop?', [
          si('Secco'), no('Bagnato'), no('Monotone'), no('Accoppiato'),
        ], 'Carte lontane e tre semi diversi: pochissimi progetti.', { visuale: { board: ['Qs', '7h', '2d'] }, verifica: { texture: 'secco' } }),
        scelta('texture', 'Com’è questo flop?', [
          no('Secco'), si('Bagnato'), no('Monotone'), no('Accoppiato'),
        ], 'Tre carte vicine e due cuori: scale e colori in arrivo.', { visuale: { board: ['9h', '8h', '6c'] }, verifica: { texture: 'bagnato' } }),
        scelta('texture', 'Com’è questo flop?', [
          no('Bagnato'), no('Monotone'), si('Accoppiato'), no('Connesso'),
        ], 'Due 5: board accoppiato.', { visuale: { board: ['5s', '5d', 'Jc'] }, verifica: { texture: 'accoppiato' } }),
        scelta('texture', 'Com’è questo flop?', [
          no('Secco'), no('Accoppiato'), si('Monotone'), no('Arcobaleno'),
        ], 'Tre picche: monotone. Chi ha due picche ha già colore.', { visuale: { board: ['As', '9s', '4s'] }, verifica: { texture: 'monotone' } }),
        scelta('texture', 'Quale di questi flop è il più bagnato?', [
          no('K♠ 7♦ 2♣'), si('J♥ T♥ 8♣'), no('A♦ A♣ 4♠'), no('Q♠ 6♦ 2♥'),
        ], 'J-T-8 con due cuori: scale e colore possibili. Gli altri sono quasi senza progetti.', { verifica: { piuBagnato: true } }),
        vf('texture', 'Su un board bagnato ci sono più progetti possibili che su uno secco.', true,
          'È proprio cosa vuol dire bagnato: tante combinazioni che diventano scala o colore.'),
      ],
    },
    {
      id: 'u9-l2', titolo: 'Chi ha il vantaggio', tipo: 'teoria',
      schede: [
        sc('regina', 'normale', 'Vantaggio di range: chi, con tutte le mani che può avere, sta meglio su questo board. Vantaggio di nuts: chi ha più mani fortissime.'),
        sc('regina', 'pensa', 'Il BTN apre, il BB chiama. Su K♠7♦2♣ il BTN ha più re forti e coppie alte: circa il 59% di equity. Il vantaggio è suo.',
          { board: ['Ks', '7d', '2c'], numeri: [n('BTN', '≈ 59%'), n('BB', '≈ 41%')] }),
        sc('jack', 'sorpresa', 'Su 7♥6♥5♣ è quasi metà e metà, e il BB ha più doppie coppie, tris e scale: ha chiamato con tante carte basse. Il vantaggio di nuts passa a lui.',
          { board: ['7h', '6h', '5c'], numeri: [n('BTN', '≈ 51%'), n('BB', '≈ 49%')] }),
        sc('regina', 'felice', 'La regola: chi ha il vantaggio punta spesso. Chi non ce l’ha va più piano.'),
      ],
      esercizi: [
        scelta('vantaggio-range', 'Il BTN apre, il BB chiama. Su quale flop il BTN ha più vantaggio?', [
          si('A♠ K♦ 3♣'), no('7♥ 6♥ 5♣'), no('6♠ 5♦ 4♣'), no('8♣ 7♣ 6♦'),
        ], 'Le carte alte colpiscono il range di chi apre: assi e re forti sono soprattutto suoi.',
        { verifica: { vantaggio: { apre: 'BTN', chiama: 'BB', massimo: true } } }),
        vf('vantaggio-nuts', 'Il BTN apre, il BB chiama. Su 7♥6♥5♣ il BB ha più mani fortissime (doppie coppie, tris, scale) del BTN.', true,
          'Il BB difende con tante carte basse e connesse: su questo board si trasformano in mani fortissime.',
          { visuale: { board: ['7h', '6h', '5c'] }, verifica: { nuts: { apre: 'BTN', chiama: 'BB', piu: 'BB' } } }),
        vf('vantaggio-range', 'Chi ha aperto preflop ha sempre il vantaggio di range al flop.', false,
          'Spesso sì, ma sui board bassi e connessi il vantaggio si riduce o passa a chi ha chiamato.'),
        scelta('vantaggio-nuts', 'Cos’è il vantaggio di nuts?', [
          si('Avere più mani fortissime dell’avversario su quel board'),
          no('Avere la mano migliore in questo momento'),
          no('Essere in posizione'),
          no('Avere più fiche'),
        ], 'Conta quante mani al top ha ciascun range, non solo la media.'),
        scelta('vantaggio-range', 'UTG apre, il BB chiama. Flop A♠ K♦ 3♣. Chi ha il vantaggio di range?', [
          si('UTG'), no('Il BB'), no('Sono pari'),
        ], 'UTG apre un range forte, pieno di assi e re: questo flop è fatto per lui.',
        { visuale: { board: ['As', 'Kd', '3c'] }, verifica: { vantaggio: { apre: 'UTG', chiama: 'BB', board: ['As', 'Kd', '3c'], chi: 'apre' } } }),
        vf('vantaggio-nuts', 'Su un board basso e connesso, chi difende dal BB ha spesso più tris e doppie coppie di chi ha aperto.', true,
          'Il BB chiama con tante mani basse che chi apre butta: sui board bassi colpiscono.',
          { verifica: { nuts: { apre: 'BTN', chiama: 'BB', board: ['6s', '5d', '4c'], piu: 'BB' } } }),
      ],
    },
    {
      id: 'u9-l3', titolo: 'C-bet o check', tipo: 'teoria',
      schede: [
        sc('regina', 'normale', 'La c-bet è la puntata al flop di chi ha rilanciato preflop. Può essere piccola, un terzo del piatto, o grande, tre quarti.'),
        sc('regina', 'felice', 'Board secco e tuo, come K♠7♦2♣: punta spesso e piccolo, anche con mani deboli. Il motore qui punta quasi 9 volte su 10, quasi sempre un terzo.',
          { board: ['Ks', '7d', '2c'] }),
        sc('jack', 'pensa', 'Board basso e bagnato, come 7♥6♥5♣: punta meno spesso e, quando punti, più grande. Con le mani forti e con i progetti.',
          { board: ['7h', '6h', '5c'] }),
        sc('regina', 'pensa', 'Quando fare check? Con le mani medie che non vogliono un rilancio, quando il board aiuta l’avversario, e ogni tanto con una mano forte per tendere una trappola.'),
      ],
      esercizi: [
        scelta('cbet', 'Sei al BTN, il BB fa check su K♠7♦2♣. Quale strategia è la più sensata?', [
          si('Puntare spesso e piccolo'),
          no('Puntare sempre grande'),
          no('Fare sempre check'),
          no('Andare all-in'),
        ], 'Board secco e favorevole a te: la puntata piccola fa lavorare tutto il range e costa poco.',
        { visuale: { board: ['Ks', '7d', '2c'] } }),
        scelta('cbet', 'Su 7♥6♥5♣, dopo BTN contro BB, cosa cambia rispetto a K♠7♦2♣?', [
          si('Si punta meno spesso, e più grande'),
          no('Si punta di più, e più piccolo'),
          no('Non cambia niente'),
          no('Si va sempre all-in'),
        ], 'Il vantaggio non è più tuo: si punta con meno mani, ma quando si punta la puntata è più grande.'),
        vf('check', 'Con una mano media, come una seconda coppia, spesso conviene fare check.', true,
          'Se punti, ti pagano soprattutto mani migliori e le peggiori foldano: col check controlli il piatto.'),
        vf('cbet', 'La c-bet piccola funziona bene quando hai il vantaggio di range.', true,
          'Con il vantaggio, anche una puntata piccola mette pressione su tutto il range avversario.'),
        scelta('check', 'In quale caso il check è più sensato per chi ha aperto?', [
          si('Su un board basso e connesso che aiuta chi ha chiamato dal BB'),
          no('Su A-K-3 di semi diversi dopo aver aperto da UTG'),
          no('Su K-7-2 secco dopo aver aperto dal BTN'),
          no('Mai: chi apre deve sempre puntare'),
        ], 'Quando il board favorisce l’avversario, puntare sempre ti costa: meglio fare check più spesso.'),
        gen('texture-flop', 'texture'),
        post('cbet', { strada: 'flop', ruolo: 'aggressore' }, 'Hai rilanciato preflop. Tocca a te al flop.',
          'Guarda la texture e chi ha il vantaggio: board secco e tuo, punta spesso e piccolo; board che aiuta l’avversario, più check.'),
      ],
    },
    {
      id: 'u9-l4', titolo: 'Al flop', tipo: 'pratica',
      schede: [],
      esercizi: [
        gen('texture-flop', 'texture'),
        post('cbet', { strada: 'flop', ruolo: 'aggressore' }, 'Hai rilanciato preflop. Che fai al flop?',
          'Texture, vantaggio, forza della mano: tre domande prima di puntare.'),
        gen('cbet', 'cbet'),
        post('cbet', { strada: 'flop', ruolo: 'aggressore' }, 'Hai rilanciato preflop. Che fai al flop?',
          'Su board secchi e tuoi la puntata piccola va con quasi tutto; sui board bagnati scegli meglio.'),
        post('check', { strada: 'flop', ruolo: 'difensore' }, 'Hai chiamato preflop. Tocca a te al flop.',
          'Da difensore conta il prezzo che ti fanno pagare e quanto il board ti aiuta.'),
        gen('texture-flop', 'texture'),
        gen('cbet', 'cbet'),
        post('check', { strada: 'flop', ruolo: 'difensore' }, 'Hai chiamato preflop. Che fai al flop?',
          'Se ti puntano, confronta la tua equity con il prezzo; se puoi puntare tu, guarda chi ha il vantaggio.'),
      ],
    },
    {
      id: 'u9-l5', titolo: 'Ripasso: texture e c-bet', tipo: 'ripasso',
      schede: [],
      esercizi: [
        scelta('texture', 'Com’è questo flop?', [
          si('Monotone'), no('Secco'), no('Accoppiato'), no('Arcobaleno'),
        ], 'Tre cuori: monotone.', { visuale: { board: ['Kh', '8h', '4h'] }, verifica: { texture: 'monotone' } }),
        scelta('texture', 'Quale di questi flop è il più secco?', [
          no('9♥ 8♥ 7♣'), no('J♠ T♠ 4♦'), si('K♣ 8♦ 3♥'), no('7♦ 6♦ 5♦'),
        ], 'K-8-3 di tre semi diversi: niente colori e pochissime scale.', { verifica: { piuSecco: true } }),
        scelta('vantaggio-range', 'Il BTN apre, il BB chiama. Su quale flop il BTN ha più vantaggio?', [
          no('6♠ 5♦ 4♣'), si('K♠ 7♦ 2♣'), no('7♥ 6♥ 5♣'), no('8♣ 7♣ 6♦'),
        ], 'Le carte alte e lontane colpiscono soprattutto il range di chi apre.',
        { verifica: { vantaggio: { apre: 'BTN', chiama: 'BB', massimo: true } } }),
        gen('texture-flop', 'texture'),
        gen('cbet', 'cbet'),
        post('cbet', { strada: 'flop', ruolo: 'aggressore' }, 'Hai rilanciato preflop. Che fai al flop?',
          'Ricorda: vantaggio e texture decidono quanto spesso e quanto grande.'),
        vf('cbet', 'Su un board secco favorevole a te, conviene puntare piccolo.', true,
          'Basta poco per mettere in difficoltà le mani deboli dell’avversario, e rischi poco con le tue.'),
      ],
    },
    {
      id: 'u9-l6', titolo: 'Sfida: padrone del flop', tipo: 'sfida',
      schede: [],
      esercizi: [
        scelta('texture', 'Quale di questi flop è il più bagnato?', [
          no('A♠ 7♦ 2♣'), no('Q♥ Q♣ 5♦'), si('T♦ 9♦ 7♠'), no('K♥ 9♣ 3♠'),
        ], 'T-9-7 con due quadri: tante scale e un colore possibile.', { verifica: { piuBagnato: true } }),
        vf('vantaggio-nuts', 'Il BTN apre, il BB chiama. Su K♠7♦2♣ il BB ha più mani fortissime del BTN.', false,
          'Su K-7-2 il BTN ha più tris e doppie coppie: il vantaggio di nuts è suo.',
          { visuale: { board: ['Ks', '7d', '2c'] }, verifica: { nuts: { apre: 'BTN', chiama: 'BB', board: ['Ks', '7d', '2c'], piu: 'BB' } } }),
        scelta('cbet', 'Su quale di questi flop il BTN, dopo il check del BB, punta più spesso?', [
          si('K♠ 7♦ 2♣'), no('7♥ 6♥ 5♣'), no('9♥ 8♥ 6♣'),
        ], 'Board secco e alto: vantaggio di range al BTN, che punta quasi sempre piccolo.',
        { verifica: { cbetPiuSpesso: true } }),
        post('cbet', { strada: 'flop', ruolo: 'aggressore' }, 'Hai rilanciato preflop. Che fai al flop?',
          'Texture, vantaggio, forza della mano.'),
        post('check', { strada: 'flop', ruolo: 'difensore' }, 'Hai chiamato preflop. Che fai al flop?',
          'Prezzo, equity e posizione.'),
        gen('cbet', 'cbet'),
        gen('texture-flop', 'texture'),
        post('cbet', { strada: 'flop', ruolo: 'aggressore' }, 'Ultimo flop della sfida: che fai?',
          'Hai visto tutto: texture, vantaggio di range e di nuts, misura della puntata.'),
      ],
    },
  ],
  test: [
    scelta('texture', 'Com’è questo flop?', [
      si('Secco'), no('Bagnato'), no('Monotone'), no('Accoppiato'),
    ], 'Carte lontane e semi diversi.', { visuale: { board: ['Ks', '7d', '2c'] }, verifica: { texture: 'secco' } }),
    scelta('vantaggio-range', 'Il BTN apre, il BB chiama. Su quale flop il BTN ha più vantaggio?', [
      si('A♠ K♦ 3♣'), no('7♥ 6♥ 5♣'), no('6♠ 5♦ 4♣'),
    ], 'Le carte alte colpiscono il range di chi apre.', { verifica: { vantaggio: { apre: 'BTN', chiama: 'BB', massimo: true } } }),
    scelta('cbet', 'Sei al BTN, il BB fa check su K♠7♦2♣. Quale strategia è la più sensata?', [
      si('Puntare spesso e piccolo'), no('Puntare sempre grande'), no('Fare sempre check'),
    ], 'Board secco e tuo: puntata piccola con tutto il range.', { visuale: { board: ['Ks', '7d', '2c'] } }),
  ],
};

export const UNITA = [U5, U6, U7, U8, U9];
export default UNITA;
