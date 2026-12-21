// Range preflop SCRITTI A MANO (100bb, 6-max cash): la prima versione dell'app,
// prima del solver di tools/preflop. Restano qui per confronto e come ripiego per
// gli spot in cui il solver desse risultati strani (vedi MANUALI_100 in range.js).
//
// ATTENZIONE, onestà prima di tutto: sono APPROSSIMAZIONI SCRITTE A MANO,
// ispirate alle soluzioni GTO note e diffuse per questo formato. NON sono l'output
// di un solver: le frequenze miste ai bordi sono plausibili ma indicative, e
// alcuni spot simili (per es. le risposte a una 3bet o a una 4bet) sono
// raggruppati e condividono la stessa strategia.
//
// Formato: stringhe tipo '77+, A9s+, K9s-K6s, AJo+, A5s:0.5' (vedi leggiRange).

// ---------------------------------------------------------------------------
// Dati: aperture (RFI)

export const RFI = {
  UTG: '55+, 44:0.5, 33:0.5, 22:0.5, A2s+, K9s+, K8s:0.5, Q9s+, J9s+, T9s, 98s:0.5, ' +
       '87s:0.5, 76s:0.5, 65s:0.3, AJo+, ATo:0.5, KQo, KJo:0.5',
  HJ: '22+, A2s+, K7s+, K6s:0.5, Q9s+, Q8s:0.5, J9s+, T8s+, 98s, 87s, 76s, 65s:0.5, ' +
      '54s:0.3, ATo+, A9o:0.3, KJo+, KTo:0.5, QJo:0.5',
  CO: '22+, A2s+, K4s+, Q7s+, Q6s:0.5, J8s+, T8s+, T7s:0.5, 97s+, 86s+, 75s+, 65s, 54s, ' +
      'A9o+, A8o:0.5, A5o:0.5, KTo+, QTo+, JTo',
  BTN: '22+, A2s+, K2s+, Q2s+, J4s+, J3s:0.5, T6s+, T5s:0.5, 96s+, 95s:0.3, 85s+, 74s+, ' +
       '64s+, 53s+, 43s, A5o+, A4o:0.5, A3o:0.5, A2o:0.5, K8o+, K7o:0.5, Q9o+, Q8o:0.5, ' +
       'J9o+, T9o, 98o:0.3',
  // SB: raise-or-fold (niente limp), apre a 3bb
  SB: '22+, A2s+, K2s+, Q4s+, Q3s:0.5, J6s+, J5s:0.5, T6s+, 96s+, 85s+, 75s+, 74s:0.5, ' +
      '64s+, 53s+, 43s:0.5, A4o+, A3o:0.5, A2o:0.5, K9o+, K8o:0.5, Q9o+, J9o+, T9o, 98o:0.3',
};

// ---------------------------------------------------------------------------
// Dati: risposta a un'apertura (chiave eroe_apritore). raise = 3bet.
// HJ e CO giocano soprattutto 3bet-o-fold ma con un po' di call (coppie medie,
// suited broadway, qualche suited connector), il BTN chiama di più;
// lo SB gioca 3bet-o-fold; il BB difende largo.

export const VS_OPEN = {
  HJ_UTG: {
    raise: 'QQ+, JJ:0.8, TT:0.5, 99:0.25, AKs, AQs:0.8, AJs:0.5, ATs:0.3, A5s:0.6, A4s:0.4, ' +
           'KQs:0.6, KJs:0.3, QJs:0.2, JTs:0.2, T9s:0.15, AKo, AQo:0.3',
    call: 'JJ:0.2, TT:0.5, 99:0.6, 88:0.6, 77:0.5, 66:0.35, 55:0.25, AQs:0.2, AJs:0.5, ATs:0.5, ' +
          'KQs:0.4, KJs:0.5, KTs:0.3, QJs:0.6, QTs:0.3, JTs:0.6, T9s:0.4, 98s:0.25, 87s:0.15, ' +
          'AQo:0.2',
  },
  CO_UTG: {
    raise: 'QQ+, JJ:0.9, TT:0.6, 99:0.3, 88:0.15, AKs, AQs:0.9, AJs:0.6, ATs:0.4, A5s:0.7, ' +
           'A4s:0.5, A3s:0.2, KQs:0.7, KJs:0.4, KTs:0.2, QJs:0.3, JTs:0.25, T9s:0.2, 98s:0.1, ' +
           'AKo, AQo:0.4, AJo:0.1',
    call: 'JJ:0.1, TT:0.4, 99:0.6, 88:0.7, 77:0.6, 66:0.45, 55:0.35, 44:0.2, AQs:0.1, AJs:0.4, ' +
          'ATs:0.5, A9s:0.15, KQs:0.3, KJs:0.5, KTs:0.4, QJs:0.6, QTs:0.4, JTs:0.65, T9s:0.5, ' +
          '98s:0.4, 87s:0.3, 76s:0.2, AQo:0.25, KQo:0.1',
  },
  CO_HJ: {
    raise: 'JJ+, TT:0.7, 99:0.4, 88:0.2, AKs, AQs, AJs:0.7, ATs:0.5, A9s:0.2, A5s:0.8, A4s:0.6, ' +
           'A3s:0.3, KQs:0.8, KJs:0.5, KTs:0.3, QJs:0.4, QTs:0.2, JTs:0.3, T9s:0.25, 98s:0.15, ' +
           '87s:0.1, AKo, AQo:0.6, AJo:0.2, KQo:0.2',
    call: 'TT:0.3, 99:0.55, 88:0.7, 77:0.7, 66:0.55, 55:0.45, 44:0.3, 33:0.15, AJs:0.3, ' +
          'ATs:0.45, A9s:0.3, A8s:0.15, KQs:0.2, KJs:0.45, KTs:0.5, K9s:0.15, QJs:0.55, QTs:0.55, ' +
          'Q9s:0.15, JTs:0.65, J9s:0.3, T9s:0.6, 98s:0.5, 87s:0.4, 76s:0.3, 65s:0.2, AQo:0.2, ' +
          'AJo:0.15, KQo:0.25',
  },
  BTN_UTG: {
    raise: 'QQ+, JJ:0.5, AKs, AQs:0.5, AJs:0.3, A5s:0.5, A4s:0.4, KQs:0.4, KJs:0.2, AKo, ' +
           'AQo:0.3, 76s:0.15, 65s:0.15',
    call: 'JJ:0.5, TT, 99, 88, 77:0.8, 66:0.6, 55:0.5, 44:0.3, AQs:0.5, AJs:0.7, ATs, A9s:0.3, ' +
          'A5s:0.3, A4s:0.3, KQs:0.6, KJs:0.8, KTs:0.6, QJs:0.9, QTs:0.5, JTs:0.9, T9s:0.7, ' +
          '98s:0.5, 87s:0.4, 76s:0.3, 65s:0.2, AQo:0.5, AJo:0.2, KQo:0.3',
  },
  BTN_HJ: {
    raise: 'QQ+, JJ:0.6, TT:0.3, AKs, AQs:0.6, AJs:0.4, ATs:0.2, A5s:0.6, A4s:0.5, A3s:0.2, ' +
           'KQs:0.5, KJs:0.3, K9s:0.15, QJs:0.2, AKo, AQo:0.4, AJo:0.15, 76s:0.2, 65s:0.2, 54s:0.1',
    call: 'JJ:0.4, TT:0.7, 99, 88, 77, 66:0.7, 55:0.6, 44:0.4, 33:0.3, 22:0.3, AQs:0.4, AJs:0.6, ' +
          'ATs:0.8, A9s:0.5, A8s:0.3, A5s:0.4, A4s:0.4, KQs:0.5, KJs:0.7, KTs:0.8, K9s:0.3, ' +
          'QJs:0.8, QTs:0.7, Q9s:0.3, JTs, J9s:0.4, T9s:0.9, T8s:0.3, 98s:0.7, 87s:0.6, 76s:0.5, ' +
          '65s:0.4, 54s:0.2, AQo:0.6, AJo:0.5, KQo:0.5, KJo:0.15',
  },
  BTN_CO: {
    raise: 'JJ+, TT:0.5, 99:0.2, AKs, AQs, AJs:0.6, ATs:0.4, A9s:0.2, A5s:0.7, A4s:0.6, A3s:0.4, ' +
           'A2s:0.2, KQs:0.7, KJs:0.5, KTs:0.3, K9s:0.3, QJs:0.4, QTs:0.3, Q9s:0.2, JTs:0.3, ' +
           'J9s:0.2, T9s:0.2, 87s:0.2, 76s:0.25, 65s:0.25, 54s:0.2, AKo, AQo:0.7, AJo:0.4, ' +
           'ATo:0.15, KQo:0.4, KJo:0.15',
    call: 'TT:0.5, 99:0.8, 88, 77, 66, 55:0.8, 44:0.6, 33:0.5, 22:0.5, AJs:0.4, ATs:0.6, A9s:0.6, ' +
          'A8s:0.5, A7s:0.3, A6s:0.2, A5s:0.3, A4s:0.3, A3s:0.2, KQs:0.3, KJs:0.5, KTs:0.7, ' +
          'K9s:0.4, QJs:0.6, QTs:0.7, Q9s:0.4, JTs:0.7, J9s:0.5, T9s:0.8, T8s:0.4, 98s:0.8, ' +
          '97s:0.2, 87s:0.6, 76s:0.5, 65s:0.4, 54s:0.2, AQo:0.3, AJo:0.5, ATo:0.3, KQo:0.5, ' +
          'KJo:0.3, QJo:0.2',
  },
  SB_UTG: {
    raise: 'TT+, 99:0.5, 88:0.2, AKs, AQs, AJs:0.8, ATs:0.5, KQs:0.8, KJs:0.4, QJs:0.3, ' +
           'JTs:0.2, A5s:0.6, A4s:0.4, AKo, AQo:0.6, AJo:0.1',
    call: '',
  },
  SB_HJ: {
    raise: 'TT+, 99:0.6, 88:0.3, 77:0.15, AKs, AQs, AJs:0.9, ATs:0.6, A9s:0.2, KQs:0.9, KJs:0.5, ' +
           'KTs:0.3, QJs:0.4, QTs:0.2, JTs:0.3, T9s:0.15, A5s:0.7, A4s:0.5, A3s:0.2, AKo, ' +
           'AQo:0.7, AJo:0.3, KQo:0.2',
    call: '',
  },
  SB_CO: {
    raise: '99+, 88:0.6, 77:0.4, 66:0.2, AKs, AQs, AJs, ATs:0.8, A9s:0.4, A8s:0.3, A5s:0.8, ' +
           'A4s:0.7, A3s:0.4, A2s:0.3, KQs, KJs:0.7, KTs:0.5, K9s:0.2, QJs:0.6, QTs:0.4, JTs:0.5, ' +
           'J9s:0.15, T9s:0.3, 98s:0.2, 87s:0.15, 76s:0.15, AKo, AQo, AJo:0.5, ATo:0.2, KQo:0.5, ' +
           'KJo:0.15',
    call: '',
  },
  SB_BTN: {
    raise: '77+, 66:0.6, 55:0.5, 44:0.3, A8s+, A7s:0.7, A6s:0.6, A5s, A4s, A3s:0.7, A2s:0.6, ' +
           'KTs+, K9s:0.6, K8s:0.3, QTs+, Q9s:0.5, JTs, J9s:0.5, T9s:0.6, T8s:0.3, 98s:0.5, ' +
           '87s:0.4, 76s:0.4, 65s:0.4, 54s:0.3, ATo+, A9o:0.4, A8o:0.2, KJo+, KTo:0.4, QJo:0.4, ' +
           'QTo:0.2, JTo:0.2',
    call: '',
  },
  BB_UTG: {
    raise: 'QQ+, JJ:0.5, AKs, AQs:0.5, A5s:0.5, A4s:0.3, KQs:0.3, AKo:0.8, 76s:0.1, 65s:0.1',
    // difesa ~28%: tutti i suited giocabili, connector e un po' di offsuit broadway
    call: 'JJ:0.5, 22-TT, AQs:0.5, A6s-AJs, A5s:0.5, A4s:0.7, A2s-A3s, KQs:0.7, K8s-KJs, ' +
          'K7s:0.85, K6s:0.7, K5s:0.6, K4s:0.6, K3s:0.45, K2s:0.4, Q9s-QJs, Q8s:0.9, Q7s:0.5, ' +
          'Q6s:0.5, Q5s:0.25, Q4s:0.1, J9s-JTs, J8s:0.8, J7s:0.55, J6s:0.1, T8s-T9s, T7s:0.7, ' +
          'T6s:0.15, 98s, 97s:0.8, 96s:0.4, 87s, 86s:0.6, 85s:0.35, 76s:0.9, 75s:0.7, 74s:0.1, ' +
          '65s:0.9, 64s:0.6, 63s:0.1, 54s:0.85, 53s:0.55, 43s:0.4, AKo:0.2, AJo-AQo, ATo, ' +
          'A9o:0.7, A8o:0.35, A7o:0.15, A5o:0.3, KQo, KJo, KTo:0.8, K9o:0.2, QJo:0.9, QTo:0.6, ' +
          'JTo:0.7, T9o:0.3',
  },
  BB_HJ: {
    raise: 'QQ+, JJ:0.6, TT:0.2, AKs, AQs:0.6, AJs:0.2, A5s:0.6, A4s:0.4, A3s:0.2, KQs:0.4, ' +
           'K9s:0.1, 76s:0.15, 65s:0.15, 54s:0.1, AKo:0.8, AQo:0.2',
    // difesa ~29-30%
    call: 'JJ:0.4, TT:0.8, 22-99, AQs:0.4, AJs:0.8, A6s-ATs, A5s:0.4, A4s:0.6, A3s:0.8, A2s, ' +
          'KQs:0.6, KTs-KJs, K9s:0.9, K8s, K7s:0.9, K6s:0.8, K5s:0.7, K4s:0.7, K3s:0.55, ' +
          'K2s:0.5, QTs-QJs, Q9s, Q8s:0.9, Q7s:0.6, Q6s:0.4, Q5s:0.4, Q4s:0.15, J9s-JTs, ' +
          'J8s:0.85, J7s:0.65, J6s:0.15, T8s-T9s, T7s:0.6, T6s:0.2, 98s, 97s:0.85, 96s:0.5, 87s, ' +
          '86s:0.7, 85s:0.4, 76s:0.85, 75s:0.6, 74s:0.15, 65s:0.85, 64s:0.7, 63s:0.15, 54s:0.8, ' +
          '53s:0.45, 43s:0.3, AKo:0.2, AQo:0.8, AJo, ATo, A9o:0.8, A8o:0.45, A7o:0.25, A5o:0.4, ' +
          'KQo, KJo, KTo:0.85, K9o:0.35, QJo, QTo:0.7, JTo:0.8, J9o:0.25, T9o:0.4',
  },
  BB_CO: {
    raise: 'JJ+, TT:0.4, AKs, AQs, AJs:0.4, ATs:0.2, A5s:0.7, A4s:0.6, A3s:0.3, KQs:0.6, ' +
           'KJs:0.3, K9s:0.2, Q9s:0.15, J9s:0.15, 87s:0.15, 76s:0.2, 65s:0.2, 54s:0.15, AKo, ' +
           'AQo:0.5, AJo:0.2, KQo:0.15',
    call: 'TT:0.6, 22-99, AJs:0.6, ATs:0.8, A6s-A9s, A5s:0.3, A4s:0.4, A3s:0.7, A2s, KQs:0.4, ' +
          'KJs:0.7, KTs, K9s:0.8, K2s-K8s, QJs, QTs, Q9s:0.85, Q6s-Q8s, Q5s:0.5, Q4s:0.3, JTs, ' +
          'J9s:0.85, J7s-J8s, J6s:0.3, T9s, T7s-T8s, T6s:0.3, 98s, 96s-97s, 87s:0.85, 85s-86s, ' +
          '76s:0.8, 74s-75s, 65s:0.8, 64s, 63s:0.3, 54s:0.85, 53s:0.6, 43s:0.4, AQo:0.5, ' +
          'AJo:0.8, ATo, A9o, A8o:0.7, A7o:0.3, A5o:0.3, KQo:0.85, KJo, KTo, K9o:0.5, QJo, QTo, ' +
          'Q9o:0.3, JTo, J9o:0.3, T9o:0.5, 98o:0.2',
  },
  BB_BTN: {
    raise: 'TT+, 99:0.4, AJs+, ATs:0.5, A5s:0.7, A4s:0.7, A3s:0.5, A2s:0.4, KQs:0.7, KJs:0.5, ' +
           'KTs:0.4, K9s:0.3, K8s:0.2, K7s:0.2, QJs:0.4, QTs:0.3, Q9s:0.3, JTs:0.4, J9s:0.3, ' +
           'T9s:0.4, T8s:0.2, 98s:0.3, 97s:0.2, 87s:0.3, 76s:0.3, 65s:0.3, 54s:0.3, AKo, AQo, ' +
           'AJo:0.6, ATo:0.3, A5o:0.2, KQo:0.5, KJo:0.3, K9o:0.1, QJo:0.15',
    call: '99:0.6, 22-88, ATs:0.5, A6s-A9s, A5s:0.3, A4s:0.3, A3s:0.5, A2s:0.6, KQs:0.3, ' +
          'KJs:0.5, KTs:0.6, K9s:0.7, K8s:0.8, K7s:0.8, K2s-K6s, QJs:0.6, QTs:0.7, Q9s:0.7, ' +
          'Q2s-Q8s, JTs:0.6, J9s:0.7, J2s-J8s, T9s:0.6, T8s:0.8, T2s-T7s, 98s:0.7, 97s:0.8, ' +
          '94s-96s, 93s:0.5, 92s:0.3, 87s:0.7, 84s-86s, 83s:0.4, 76s:0.7, 73s-75s, 72s:0.3, ' +
          '65s:0.7, 63s-64s, 62s:0.3, 54s:0.7, 52s-53s, 43s, 42s:0.7, 32s:0.5, AJo:0.4, ' +
          'ATo:0.7, A2o-A9o, A5o:0.8, KQo:0.5, KJo:0.7, KTo, K9o:0.9, K7o-K8o, K6o:0.7, K5o:0.5, ' +
          'K4o:0.3, QJo:0.85, Q8o-QTo, Q7o:0.4, J8o-JTo, J7o:0.4, T8o-T9o, T7o:0.5, 98o, ' +
          '97o:0.6, 87o, 86o:0.3, 76o:0.7, 75o:0.2, 65o:0.5, 54o:0.3',
  },
  BB_SB: {
    raise: 'TT+, 99:0.5, 88:0.3, ATs+, A9s:0.3, A5s:0.6, A4s:0.6, A3s:0.4, A2s:0.3, KJs+, ' +
           'KTs:0.5, K9s:0.4, K8s:0.3, QJs:0.6, QTs:0.5, Q9s:0.3, JTs:0.5, J9s:0.3, T9s:0.4, ' +
           'T8s:0.2, 98s:0.3, 87s:0.3, 76s:0.3, 65s:0.3, 54s:0.2, AJo+, ATo:0.6, A9o:0.3, ' +
           'A8o:0.2, A5o:0.3, KQo:0.7, KJo:0.5, KTo:0.3, QJo:0.3, QTo:0.15, JTo:0.15, K9o:0.15, ' +
           'Q9o:0.1, J9o:0.1, T9o:0.1',
    call: '99:0.5, 88:0.7, 22-77, A9s:0.7, A6s-A8s, A5s:0.4, A4s:0.4, A3s:0.6, A2s:0.7, ' +
          'KTs:0.5, K9s:0.6, K8s:0.7, K2s-K7s, QJs:0.4, QTs:0.5, Q9s:0.7, Q2s-Q8s, JTs:0.5, ' +
          'J9s:0.7, J3s-J8s, J2s:0.6, T9s:0.6, T8s:0.8, T3s-T7s, T2s:0.4, 98s:0.7, 94s-97s, ' +
          '93s:0.4, 87s:0.7, 84s-86s, 83s:0.3, 76s:0.7, 74s-75s, 73s:0.5, 65s:0.7, 63s-64s, ' +
          '54s:0.8, 53s, 52s:0.4, 43s, 42s:0.4, 32s:0.3, ATo:0.4, A9o:0.7, A8o:0.8, A6o-A7o, ' +
          'A5o:0.7, A2o-A4o, KQo:0.3, KJo:0.5, KTo:0.7, K9o:0.85, K5o-K8o, K4o:0.6, K3o:0.3, ' +
          'QJo:0.7, QTo:0.85, Q9o:0.9, Q7o-Q8o, Q6o:0.4, JTo:0.85, J9o:0.9, J8o, J7o:0.5, ' +
          'T9o:0.9, T8o, T7o:0.6, 98o, 97o:0.6, 87o, 86o:0.4, 76o, 75o:0.2, 65o:0.6, 54o:0.4',
  },
};

// ---------------------------------------------------------------------------
// Dati: l'eroe ha aperto e riceve una 3bet. raise = 4bet. Raggruppati per
// larghezza dell'apertura (stretta UTG/HJ, media CO, larga BTN/SB) e per
// posizione postflop dell'eroe contro chi ha fatto 3bet.

export const VS_3BET = {
  stretta_oop: { // UTG/HJ contro 3bet di HJ/CO/BTN
    raise: 'AA:0.85, KK, QQ:0.4, AKs:0.7, AKo:0.5, A5s:0.3, A4s:0.2',
    call: 'AA:0.15, QQ:0.6, JJ, TT, 99:0.6, 88:0.3, AKs:0.3, AQs, AJs:0.7, ATs:0.3, KQs:0.8, ' +
          'KJs:0.4, QJs:0.4, JTs:0.4, T9s:0.2, AKo:0.5, AQo:0.4, A5s:0.3, A4s:0.2',
  },
  stretta_ip: { // UTG/HJ contro 3bet dei bui
    raise: 'AA:0.8, KK, QQ:0.4, AKs:0.6, AKo:0.6, A5s:0.4, A4s:0.2, A3s:0.1',
    call: 'AA:0.2, QQ:0.6, JJ, TT, 99, 88:0.7, 77:0.5, 66:0.3, AKs:0.4, AQs, AJs, ATs:0.7, ' +
          'A9s:0.2, KQs, KJs:0.8, KTs:0.5, QJs:0.8, QTs:0.4, JTs:0.8, T9s:0.6, 98s:0.4, 87s:0.3, ' +
          '76s:0.3, AKo:0.4, AQo:0.7, AJo:0.2, KQo:0.3, A5s:0.4, A4s:0.4',
  },
  media_oop: { // CO contro 3bet del BTN
    raise: 'AA:0.8, KK, QQ:0.5, JJ:0.15, AKs:0.7, AKo:0.6, AQs:0.2, A5s:0.4, A4s:0.3, A3s:0.2, ' +
           'K9s:0.1',
    call: 'AA:0.2, QQ:0.5, JJ:0.85, TT, 99:0.8, 88:0.5, 77:0.3, AKs:0.3, AQs:0.8, AJs:0.8, ' +
          'ATs:0.5, KQs:0.8, KJs:0.5, KTs:0.3, QJs:0.5, JTs:0.5, T9s:0.3, AKo:0.4, AQo:0.6, ' +
          'A5s:0.3, A4s:0.2',
  },
  media_ip: { // CO contro 3bet dei bui
    raise: 'AA:0.8, KK, QQ:0.5, JJ:0.2, AKs:0.6, AKo:0.6, AQo:0.1, A5s:0.4, A4s:0.4, A3s:0.2, ' +
           'K9s:0.15, K8s:0.1',
    call: 'AA:0.2, QQ:0.5, JJ:0.8, TT, 99, 88, 77:0.7, 66:0.5, 55:0.3, AKs:0.4, AQs, AJs, ATs, ' +
          'A9s:0.4, A8s:0.2, KQs, KJs, KTs:0.8, K9s:0.3, QJs, QTs:0.7, Q9s:0.2, JTs, J9s:0.4, ' +
          'T9s:0.8, 98s:0.6, 87s:0.5, 76s:0.4, 65s:0.3, AKo:0.4, AQo:0.8, AJo:0.4, KQo:0.5, ' +
          'A5s:0.4, A4s:0.4',
  },
  larga_ip: { // BTN contro 3bet dei bui
    raise: 'AA:0.75, KK, QQ:0.6, JJ:0.25, AKs:0.6, AKo:0.7, AQo:0.2, A5s:0.5, A4s:0.4, A3s:0.3, ' +
           'A2s:0.2, K9s:0.2, K8s:0.15, Q9s:0.1',
    call: 'AA:0.25, QQ:0.4, JJ:0.75, TT, 99, 88, 77, 66:0.7, 55:0.5, 44:0.3, AKs:0.4, AQs, AJs, ' +
          'ATs, A9s:0.6, A8s:0.4, A7s:0.3, KQs, KJs, KTs, K9s:0.5, QJs, QTs, Q9s:0.5, JTs, ' +
          'J9s:0.6, T9s, T8s:0.4, 98s:0.8, 87s:0.7, 76s:0.6, 65s:0.5, 54s:0.4, AKo:0.3, AQo:0.8, ' +
          'AJo:0.6, ATo:0.3, KQo:0.6, KJo:0.3, QJo:0.2, A5s:0.5, A4s:0.5, A3s:0.3',
  },
  larga_oop: { // SB contro 3bet del BB
    raise: 'AA:0.8, KK, QQ:0.6, JJ:0.3, AKs:0.7, AKo:0.7, AQo:0.2, A5s:0.4, A4s:0.4, A3s:0.3, ' +
           'K9s:0.2, K8s:0.15',
    call: 'AA:0.2, QQ:0.4, JJ:0.7, TT, 99, 88:0.8, 77:0.6, 66:0.4, 55:0.3, AKs:0.3, AQs, AJs, ' +
          'ATs:0.9, A9s:0.5, A8s:0.3, KQs, KJs:0.9, KTs:0.7, K9s:0.3, QJs:0.9, QTs:0.6, JTs:0.8, ' +
          'J9s:0.3, T9s:0.6, 98s:0.4, 87s:0.3, 76s:0.3, AKo:0.3, AQo:0.8, AJo:0.5, ATo:0.2, ' +
          'KQo:0.5, KJo:0.2, A5s:0.4, A4s:0.4, A3s:0.3',
  },
};

// ---------------------------------------------------------------------------
// Dati: l'eroe ha fatto 3bet e l'apritore fa 4bet. raise = all-in.
// Raggruppati per larghezza dell'apertura avversaria e posizione dell'eroe.

export const VS_4BET = {
  stretta_ip: { // HJ/CO/BTN contro 4bet di UTG/HJ
    raise: 'AA:0.7, KK:0.8, QQ:0.2, AKs:0.4, AKo:0.4',
    call: 'AA:0.3, KK:0.2, QQ:0.7, JJ:0.4, AKs:0.6, AKo:0.4, AQs:0.4, A5s:0.1',
  },
  stretta_oop: { // SB/BB contro 4bet di UTG/HJ
    raise: 'AA, KK, QQ:0.3, AKs:0.6, AKo:0.5',
    call: 'QQ:0.5, JJ:0.3, AKs:0.4, AKo:0.3, AQs:0.3',
  },
  larga_ip: { // BTN contro 4bet del CO, BB contro 4bet dello SB
    raise: 'AA:0.7, KK, QQ:0.6, JJ:0.2, AKs:0.6, AKo:0.6, A5s:0.15',
    call: 'AA:0.3, QQ:0.4, JJ:0.6, TT:0.5, 99:0.2, AKs:0.4, AKo:0.4, AQs:0.8, AJs:0.4, KQs:0.5, ' +
          'AQo:0.4, A5s:0.2, A4s:0.1',
  },
  larga_oop: { // SB/BB contro 4bet di CO/BTN
    raise: 'AA, KK, QQ:0.7, JJ:0.3, AKs:0.7, AKo:0.7, A5s:0.15',
    call: 'QQ:0.3, JJ:0.5, TT:0.4, AKs:0.3, AKo:0.3, AQs:0.6, AJs:0.2, KQs:0.3, AQo:0.2, A5s:0.15',
  },
};

// ---------------------------------------------------------------------------
// Dati: piatti a tre. Qualcuno apre, un altro chiama, tocca all'eroe.
// raise = squeeze, call = overcall. Chiave: posizione dell'eroe + larghezza
// dell'apertura (stretta = UTG/HJ, media = CO). Chi chiama un'apertura è HJ,
// CO o BTN (lo SB nel nostro modello gioca 3bet-o-fold, il BB chiuderebbe
// l'azione), quindi l'apritore è UTG, HJ o CO e dal CO/BTN si squeeza solo
// contro aperture strette.
// Rispetto a una 3bet normale lo squeeze è più stretto e più polarizzato (c'è
// più forza in giro e due giocatori da far foldare); l'overcall privilegia le
// mani che giocano bene multiway (coppie per il set, suited). Il BB chiude
// l'azione col prezzo buono e overcalla largo; lo SB è quasi squeeze-o-fold.

export const SQUEEZE = {
  CO_stretta: { // UTG apre, HJ chiama
    raise: 'QQ+, JJ:0.4, AKs, AKo:0.7, AQs:0.4, A5s:0.4, A4s:0.25, KQs:0.2',
    call: 'JJ:0.5, TT:0.8, 99:0.7, 88:0.6, 77:0.5, 66:0.4, 55:0.3, 44:0.2, AQs:0.4, AJs:0.5, ' +
          'ATs:0.4, KQs:0.5, KJs:0.45, QJs:0.5, JTs:0.55, T9s:0.4, 98s:0.25, AKo:0.1',
  },
  BTN_stretta: { // UTG/HJ apre, HJ/CO chiama
    raise: 'QQ+, JJ:0.35, AKs, AKo:0.65, AQs:0.3, A5s:0.4, A4s:0.3, A3s:0.1, KQs:0.15, ' +
           '76s:0.1, 65s:0.1, 54s:0.05',
    call: 'JJ:0.65, TT:0.9, 99:0.85, 88:0.8, 77:0.75, 66:0.65, 55:0.55, 44:0.45, 33:0.35, ' +
          '22:0.35, AQs:0.6, AJs:0.65, ATs:0.55, A9s:0.15, A5s:0.25, A4s:0.2, KQs:0.65, ' +
          'KJs:0.65, KTs:0.45, QJs:0.7, QTs:0.45, JTs:0.75, J9s:0.25, T9s:0.65, 98s:0.55, ' +
          '87s:0.45, 76s:0.4, 65s:0.35, 54s:0.2, AQo:0.2, AKo:0.1',
  },
  SB_stretta: { // UTG/HJ apre, qualcuno chiama: quasi squeeze-o-fold
    raise: 'QQ+, JJ:0.6, TT:0.2, AKs, AKo:0.85, AQs:0.5, AJs:0.15, KQs:0.3, A5s:0.5, A4s:0.35, ' +
           'A3s:0.15, 76s:0.1, 65s:0.1',
    call: 'JJ:0.15, TT:0.2, 99:0.2, 88:0.2, 77:0.15, 66:0.1, AQs:0.1, KQs:0.1',
  },
  SB_media: { // il CO apre, il BTN chiama
    raise: 'JJ+, TT:0.6, 99:0.25, AKs, AQs:0.8, AJs:0.4, ATs:0.2, KQs:0.5, KJs:0.2, QJs:0.1, ' +
           'A5s:0.6, A4s:0.5, A3s:0.3, A2s:0.15, K9s:0.1, 87s:0.1, 76s:0.15, 65s:0.15, ' +
           '54s:0.1, AKo, AQo:0.5, AJo:0.1',
    call: 'TT:0.2, 99:0.3, 88:0.3, 77:0.25, 66:0.2, 55:0.1, AQs:0.1, AJs:0.15, KQs:0.15, JTs:0.1',
  },
  BB_stretta: { // UTG/HJ apre, qualcuno chiama: il BB chiude l'azione
    raise: 'QQ+, JJ:0.35, AKs, AKo:0.6, AQs:0.25, A5s:0.4, A4s:0.2, KQs:0.1',
    call: 'JJ:0.65, 22-TT, AKo:0.4, AQs:0.75, A6s-AJs, A5s:0.6, A4s:0.8, A2s-A3s, KQs:0.9, ' +
          'K9s-KJs, K8s:0.8, K7s:0.6, K6s:0.5, K5s:0.4, K4s:0.25, Q9s-QJs, Q8s:0.6, Q7s:0.25, ' +
          'J9s-JTs, J8s:0.6, J7s:0.2, T8s-T9s, T7s:0.35, 98s, 97s:0.6, 87s, 86s:0.4, 76s, ' +
          '75s:0.3, 65s, 64s:0.25, 54s:0.9, 53s:0.2, 43s:0.1, AQo, AJo:0.85, ATo:0.5, KQo:0.8, ' +
          'KJo:0.5, KTo:0.2, QJo:0.4, QTo:0.1, JTo:0.25',
  },
  BB_media: { // il CO apre, il BTN chiama
    raise: 'QQ+, JJ:0.6, TT:0.25, AKs, AQs:0.6, AJs:0.2, KQs:0.35, A5s:0.55, A4s:0.45, A3s:0.2, ' +
           'K9s:0.1, 76s:0.15, 65s:0.15, 54s:0.1, AKo, AQo:0.35',
    call: 'JJ:0.4, TT:0.75, 22-99, AQs:0.4, AJs:0.8, A6s-ATs, A5s:0.45, A4s:0.55, A3s:0.8, A2s, ' +
          'KQs:0.65, KJs, KTs, K9s:0.9, K8s, K7s:0.85, K6s:0.75, K5s:0.65, K4s:0.5, K3s:0.35, ' +
          'K2s:0.3, QJs, QTs, Q9s, Q8s:0.85, Q7s:0.55, Q6s:0.4, Q5s:0.25, JTs, J9s, J8s:0.85, ' +
          'J7s:0.5, T9s, T8s, T7s:0.6, T6s:0.15, 98s, 97s:0.85, 96s:0.35, 87s, 86s:0.7, ' +
          '85s:0.25, 76s:0.85, 75s:0.6, 74s:0.15, 65s:0.85, 64s:0.5, 54s:0.9, 53s:0.45, ' +
          '43s:0.3, AQo:0.65, AJo, ATo:0.85, A9o:0.45, A8o:0.2, A5o:0.15, KQo, KJo:0.85, ' +
          'KTo:0.6, K9o:0.15, QJo:0.75, QTo:0.5, Q9o:0.1, JTo:0.6, J9o:0.15, T9o:0.3, 98o:0.1',
  },
};

// ---------------------------------------------------------------------------
// Dati: l'eroe era nel piatto (aveva aperto o chiamato) e arriva uno squeeze.
// raise = 4bet. Raggruppati per ruolo, larghezza dell'apertura (solo per
// l'apritore) e posizione dell'eroe sullo squeezer. Chi ha chiamato ha un range
// "capped" (le mani migliori le avrebbe rilanciate) e folda molto più spesso;
// AA e KK compaiono comunque, per completezza, come 4bet.

export const VS_SQUEEZE = {
  apritore_stretta_oop: { // UTG/HJ ha aperto, squeeze da CO/BTN, il caller parla dopo
    raise: 'AA:0.8, KK, QQ:0.5, AKs:0.7, AKo:0.6, A5s:0.2',
    call: 'AA:0.2, QQ:0.5, JJ:0.8, TT:0.6, 99:0.3, AKs:0.3, AKo:0.3, AQs:0.8, AJs:0.4, ' +
          'KQs:0.5, QJs:0.2, JTs:0.2',
  },
  apritore_stretta_ip: { // UTG/HJ ha aperto, squeeze dai bui
    raise: 'AA:0.75, KK, QQ:0.55, AKs:0.65, AKo:0.65, A5s:0.25, A4s:0.15',
    call: 'AA:0.25, QQ:0.45, JJ:0.85, TT:0.7, 99:0.45, 88:0.2, AKs:0.35, AKo:0.3, AQs:0.85, ' +
          'AJs:0.5, ATs:0.2, KQs:0.6, KJs:0.2, QJs:0.3, JTs:0.3, T9s:0.15, AQo:0.25',
  },
  apritore_media_ip: { // il CO ha aperto, il BTN ha chiamato, squeeze dai bui
    raise: 'AA:0.75, KK, QQ:0.6, JJ:0.15, AKs:0.65, AKo:0.7, A5s:0.3, A4s:0.2, A3s:0.1',
    call: 'AA:0.25, QQ:0.4, JJ:0.8, TT:0.8, 99:0.55, 88:0.35, 77:0.15, AKs:0.35, AKo:0.3, ' +
          'AQs:0.9, AJs:0.65, ATs:0.35, KQs:0.75, KJs:0.4, KTs:0.15, QJs:0.4, JTs:0.4, ' +
          'T9s:0.25, 98s:0.1, AQo:0.45, AJo:0.1',
  },
  caller_oop: { // HJ/CO ha chiamato, squeeze da CO/BTN, l'apritore ha foldato
    raise: 'AA, KK, QQ:0.3, AKs:0.5, AKo:0.5, A5s:0.1',
    call: 'QQ:0.7, JJ:0.6, TT:0.4, 99:0.2, AKs:0.5, AKo:0.4, AQs:0.5, AJs:0.15, KQs:0.25',
  },
  caller_ip: { // HJ/CO/BTN ha chiamato, squeeze dai bui, l'apritore ha foldato
    raise: 'AA, KK, QQ:0.35, AKs:0.5, AKo:0.5, A5s:0.15, A4s:0.1',
    call: 'QQ:0.65, JJ:0.75, TT:0.6, 99:0.4, 88:0.2, AKs:0.5, AKo:0.4, AQs:0.6, AJs:0.3, ' +
          'KQs:0.4, QJs:0.15, JTs:0.2, T9s:0.1',
  },
};

// ---------------------------------------------------------------------------
// Da spot a testi: { raise, call } scritti a mano per lo spot (100bb).

const ORDINE_POSTFLOP = { SB: 0, BB: 1, UTG: 2, HJ: 3, CO: 4, BTN: 5 };
const ORDINE = { UTG: 0, HJ: 1, CO: 2, BTN: 3, SB: 4, BB: 5 };
const inPosizione = (a, b) => ORDINE_POSTFLOP[a] > ORDINE_POSTFLOP[b];

function larghezzaApertura(pos) {
  if (pos === 'UTG' || pos === 'HJ') return 'stretta';
  if (pos === 'CO') return 'media';
  return 'larga';
}

// spot già controllato; null se a mano non c'è (per es. lo SB che chiama)
export function testiManuali(spot) {
  const { tipo, hero, villain } = spot;
  if (tipo === 'rfi') return RFI[hero] ? { raise: RFI[hero], call: '' } : null;
  if (tipo === 'vsOpen') return VS_OPEN[hero + '_' + villain] || null;
  const ip = inPosizione(hero, villain) ? 'ip' : 'oop';
  if (tipo === 'vs3bet') return VS_3BET[larghezzaApertura(hero) + '_' + ip] || null;
  if (tipo === 'vs4bet') {
    const larg = larghezzaApertura(villain) === 'stretta' ? 'stretta' : 'larga';
    return VS_4BET[larg + '_' + ip] || null;
  }
  if (tipo === 'squeeze') {
    if (spot.caller === 'SB') return null;
    return SQUEEZE[hero + '_' + larghezzaApertura(villain)] || null;
  }
  if (tipo === 'vsSqueeze') {
    const ruolo = spot.ruolo || (ORDINE[hero] < ORDINE[spot.altro] ? 'apritore' : 'caller');
    if (hero === 'SB' || spot.altro === 'SB') return null;
    if (ruolo === 'apritore') return VS_SQUEEZE['apritore_' + larghezzaApertura(hero) + '_' + ip] || null;
    return VS_SQUEEZE['caller_' + ip] || null;
  }
  return null;
}
