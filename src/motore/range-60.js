// Generato da tools/preflop/esporta.mjs: non modificare a mano (rigenera col solver).
// Range preflop 6-max a 60bb dal solver di tools/preflop (CFR, 2000 iterazioni).
// Per ogni spot: raise e call in notazione testuale, il fold è quel che resta.
// soloCall: lo spot non ha rilancio (l'avversario è già all-in).

export const STACK = 60;
export const INFO = {"iterazioni":2000,"taglie":{"open":2.2,"openSB":2.7,"treBetIP":6.5,"treBetOOP":8.5,"treBetBBvsSB":8,"quattroBetIP":16,"quattroBetOOP":17,"allIn":60,"squeezeIP":9.5,"squeezeSB":10.5,"squeezeBB":10,"quattroBetVsSqueezeIP":60,"quattroBetVsSqueezeOOP":60},"rake":{"quota":0.05,"tetto":1}};

export const SPOT = {
  'rfi|BTN|': {
    raise: '22+, A2s+, K2s+, Q4s+, J7s+, T7s+, 97s+, 86s+, 76s, A2o+, K6o+, Q9o+, Q8o:0.21, J9o+',
    call: '',
  },
  'rfi|CO|': {
    raise: '33+, 22:0.07, A2s+, K5s+, Q8s+, J8s+, T8s+, 98s, A5o+, A4o:0.95, KTo+, K9o:0.1, QTo+',
    call: '',
  },
  'rfi|HJ|': {
    raise: '44+, A2s+, K8s+, K7s:0.83, Q9s+, Q8s:0.14, J9s+, T9s, A7o+, KJo+, KTo:0.14, QJo',
    call: '',
  },
  'rfi|SB|': {
    raise: '33+, A2s+, K2s+, Q4s+, J7s+, T7s+, 98s, A2o+, K6o+, K5o:0.84, Q8o+, JTo, J9o:0.69',
    call: '',
  },
  'rfi|UTG|': {
    raise: '55+, A2s+, K9s+, K8s:0.41, Q9s+, JTs, A9o+, A8o:0.81, KJo+',
    call: '',
  },
  'squeeze|BB|BTN|SB': {
    raise: '88+, 77:0.81, 66:0.27, 44-55, AJs+, KQs, Q7s:0.42, Q6s:0.64, Q5s, Q4s:0.93, JTs:0.67, J8s:0.71, J7s, T7s:0.48, 97s:0.14, 87s:0.41, 76s:0.37, 75s:0.74, 65s:0.52, 64s:0.26, 54s:0.2, AQo+, AJo:0.8, ATo:0.04, A9o:0.84, A7o:0.84, A6o:0.47, A5o:0.05, A4o:0.46, KQo:0.21, KJo:0.19, QJo:0.04, JTo:0.77',
    call: '77:0.19, 66:0.73, 22-33, A2s-ATs, K3s-KJs, K2s:0.71, Q8s+, Q7s:0.58, Q6s:0.36, Q4s:0.05, JTs:0.33, J9s, J8s:0.29, T8s+, T7s:0.52, T6s:0.6, 98s, 97s:0.86, 96s, 87s:0.59, 86s, 85s:0.81, 76s:0.63, 75s:0.26, 65s:0.48, 64s:0.74, 54s:0.8, 53s:0.96, 43s:0.96, AJo:0.2, ATo:0.96, A9o:0.16, A8o, A7o:0.16, A6o:0.53, A5o:0.95, A4o:0.54, A2o-A3o, KQo:0.79, KJo:0.81, KTo, K9o:0.04, QJo:0.96, QTo, JTo:0.23',
  },
  'squeeze|BB|CO|BTN': {
    raise: '77+, 55:0.07, AJs+, ATs:0.51, KJs+, KTs:0.09, QJs, QTs:0.47, JTs:0.1, AQo+',
    call: '66, 55:0.93, 22-44, ATs:0.49, A2s-A9s, KTs:0.91, K9s, QTs:0.53, Q9s, JTs:0.9, J9s, T9s, A8o-AJo, KJo+',
  },
  'squeeze|BB|CO|SB': {
    raise: '99+, 88:0.22, 77:0.08, 55-66, 22:0.9, AQs+, KQs:0.45, Q8s-QTs, T9s:0.57, T8s:0.34, 98s, 97s:0.53, 87s:0.67, 86s:0.38, 76s:0.05, AJo+, A8o-A9o:0.04, KQo, KTo:0.29, QJo:0.09',
    call: '88:0.78, 77:0.92, 33-44, 22:0.1, A2s-AJs, KQs:0.55, K6s-KJs, K5s:0.67, QJs, J8s+, T9s:0.43, T8s:0.66, T7s, 97s:0.47, 87s:0.33, 86s:0.62, 76s:0.95, 75s, 65s, 54s, ATo, A8o-A9o:0.96, A7o, KJo, KTo:0.39, QJo:0.91',
  },
  'squeeze|BB|HJ|BTN': {
    raise: '88+, 77:0.26, AQs+, ATs:0.18, KJs+, KTs:0.35, AKo, AQo:0.9, KQo:0.07',
    call: '77:0.74, 22-66, AJs, ATs:0.82, A4s-A9s, A3s:0.95, KTs:0.65, QTs+, JTs, T9s:0.05, AQo:0.1, A9o-AJo, KQo:0.93',
  },
  'squeeze|BB|HJ|CO': {
    raise: '99+, 88:0.18, AQs+, AJs:0.89, KJs+, QJs:0.77, AKo, AQo:0.78',
    call: '88:0.82, 33-77, 22:0.28, AJs:0.11, A8s-ATs, A7s:0.58, A5s:0.92, KTs:0.37, QJs:0.23, QTs:0.13, JTs:0.49, AQo:0.22, ATo-AJo',
  },
  'squeeze|BB|HJ|SB': {
    raise: 'TT+, 77:0.78, 66:0.11, AKs, AQs:0.95, KTs, QJs:0.75, Q9s-QTs, Q8s:0.9, JTs, T9s:0.84, T8s:0.94, 76s:0.04, AKo, AQo:0.7, AJo:0.84, ATo:0.07, KQo:0.81',
    call: '88-99, 77:0.22, 66:0.89, 22-55, AQs:0.05, A2s-AJs, KJs+, K9s, QJs:0.25, J9s, J8s:0.53, T9s:0.16, T8s:0.06, 97s+, 86s+, 76s:0.96, 65s, AQo:0.3, AJo:0.16, ATo:0.93, A9o, A8o:0.73, KQo:0.19',
  },
  'squeeze|BB|UTG|BTN': {
    raise: '99+, 88:0.75, AQs+, KJs+, KTs:0.18, AKo, AQo:0.6',
    call: '88:0.25, 33-77, A7s-AJs, A5s, KTs:0.82, QTs+, JTs, AQo:0.4, ATo-AJo',
  },
  'squeeze|BB|UTG|CO': {
    raise: '99+, 77:0.33, AQs+, KJs+, KTs:0.25, QJs:0.07, AKo, AQo:0.25',
    call: '88, 77:0.67, 44-66, 33:0.87, ATs-AJs, A9s:0.68, QJs:0.93, QTs:0.05, AQo:0.75, AJo, ATo:0.93',
  },
  'squeeze|BB|UTG|HJ': {
    raise: 'TT+, 99:0.33, AQs+, KJs+, KTs:0.44, AKo',
    call: '99:0.67, 44-88, ATs-AJs, AJo-AQo',
  },
  'squeeze|BB|UTG|SB': {
    raise: 'TT+, 99:0.04, AQs+, ATs:0.77, A9s:0.58, A8s:0.71, A7s:0.06, KJs+, KTs:0.83, AQo+',
    call: '99:0.96, 22-88, AJs, ATs:0.23, A9s:0.42, A8s:0.29, A7s:0.94, A5s, A4s:0.1, KTs:0.17, K9s, Q9s+, J9s+, J8s:0.04, T8s+, 97s+, 87s, 76s, ATo-AJo, KQo',
  },
  'squeeze|BTN|HJ|CO': {
    raise: 'JJ+, TT:0.44, 66:0.13, 55:0.09, AKs, AQs:0.1, KTs+, QJs, QTs:0.54, JTs:0.82, AKo:0.95, AQo:0.77, ATo:0.23, KQo:0.19',
    call: 'TT:0.56, 77-99, 66:0.87, 55:0.91, 44:0.23, AQs:0.9, A9s-AJs, A8s:0.05, AKo:0.05, AQo:0.23, AJo, ATo:0.76',
  },
  'squeeze|BTN|UTG|CO': {
    raise: 'QQ+, JJ:0.89, TT:0.3, 99:0.04, 77:0.16, AKs, ATs:0.22, KTs+, QJs, QTs:0.18, AKo, AQo:0.28, KQo:0.26',
    call: 'JJ:0.11, TT:0.7, 99:0.96, 88, 77:0.84, 66, 55:0.93, AJs-AQs, ATs:0.78, AQo:0.72, AJo',
  },
  'squeeze|BTN|UTG|HJ': {
    raise: 'JJ+, AKs, KTs+, QJs, AKo, AQo:0.22, KQo:0.23',
    call: '66-TT, ATs-AQs, AQo:0.78, AJo',
  },
  'squeeze|CO|UTG|HJ': {
    raise: 'QQ+, TT:0.07, 99:0.08, 88:0.33, 77, AKs, ATs:0.37, KTs+, QJs:0.17, AKo:0.57, AQo:0.8, AJo:0.04, KQo:0.16',
    call: 'JJ, TT:0.93, 99:0.92, 88:0.67, 66:0.96, AJs-AQs, ATs:0.57, AKo:0.43, AQo:0.2, AJo:0.96',
  },
  'squeeze|SB|CO|BTN': {
    raise: '88+, 77:0.37, 66:0.05, 55:0.06, AQs+, AJs:0.97, ATs:0.87, KJs+, QJs, AQo+',
    call: '77:0.63, 66:0.95, 55:0.94, 44, AJs:0.03, ATs:0.13, A9s, A8s:0.96, ATo-AJo',
  },
  'squeeze|SB|HJ|BTN': {
    raise: '88+, 66:0.03, AQs+, ATs:0.83, KJs+, AKo:0.94, AQo:0.73',
    call: '77, 66:0.97, 55, 44:0.28, AJs, ATs:0.17, A9s, AKo:0.06, AQo:0.27, ATo-AJo',
  },
  'squeeze|SB|HJ|CO': {
    raise: '99+, 88:0.09, 66:0.41, AQs+, AJs:0.82, KJs+, AKo, AQo:0.4',
    call: '88:0.91, 77, 66:0.58, 55:0.46, AJs:0.18, ATs, AQo:0.6, AJo',
  },
  'squeeze|SB|UTG|BTN': {
    raise: 'JJ+, TT:0.73, 99:0.26, 66-88, AKs, ATs:0.04, KQs, AKo, AQo:0.75, AJo:0.71',
    call: 'TT:0.27, 99:0.74, 55, AJs-AQs, ATs:0.96, AQo:0.25, AJo:0.28',
  },
  'squeeze|SB|UTG|CO': {
    raise: 'TT+, 99:0.7, 88:0.09, 77:0.23, AQs+, KJs+, AKo, AQo:0.16',
    call: '99:0.3, 88:0.91, 77:0.77, 66, AJs, ATs:0.74, AQo:0.84, AJo',
  },
  'squeeze|SB|UTG|HJ': {
    raise: 'TT+, 99:0.28, 77:0.11, AQs+, KQs, KJs:0.9, AKo',
    call: '99:0.72, 88, 77:0.89, AJs, AQo, AJo:0.9',
  },
  'vs3bet|BTN|BB': {
    raise: 'TT+, 99:0.16, AKs, KQs:0.4, AKo',
    call: '99:0.84, 22-88, A2s-AQs, KQs:0.6, K6s-KJs, K5s:0.12, Q8s+, J8s+, T8s+, T7s:0.95, 97s+, 86s+, 76s, A9o-AQo, KJo+, QJo',
  },
  'vs3bet|BTN|SB': {
    raise: 'JJ+, TT:0.57, AKs, KQs:0.21, KJs:0.32, AKo:0.87',
    call: 'TT:0.43, 22-99, A2s-AQs, KQs:0.79, KJs:0.68, K5s-KTs, Q8s+, J8s+, T7s+, 97s+, 86s+, 76s, AKo:0.13, A9o-AQo, KJo+, QJo:0.09',
  },
  'vs3bet|CO|BB': {
    raise: 'QQ+, JJ:0.5, AKs, K9s:0.06, AKo:0.58',
    call: 'JJ:0.5, 44-TT, 33:0.28, A7s-AQs, A6s:0.91, A2s-A5s, KTs+, K9s:0.94, Q9s+, J9s+, T9s, T8s:0.29, 98s, AKo:0.42, AJo-AQo, KQo',
  },
  'vs3bet|CO|BTN': {
    raise: 'TT+, 99:0.05, 88:0.07, AKs, AKo',
    call: '99:0.95, 88:0.93, 22-77, A2s-AQs, K9s+, K8s:0.23, Q9s+, JTs, J9s:0.38, T8s+, 98s, ATo-AQo, A9o:0.43, KQo',
  },
  'vs3bet|CO|SB': {
    raise: 'QQ+, JJ:0.45, AKs, K9s:0.38, AKo:0.2',
    call: 'JJ:0.55, 33-TT, A2s-AQs, KTs+, K9s:0.62, K8s, Q9s+, J9s+, T8s+, 98s, AKo:0.8, AJo-AQo, ATo:0.41, KQo, KJo:0.19',
  },
  'vs3bet|HJ|BB': {
    raise: 'KK+, QQ:0.96, JJ:0.45, AKs:0.5, KTs:0.12, AKo:0.39',
    call: 'QQ:0.04, JJ:0.55, 66-TT, 55:0.88, AKs:0.5, A8s-AQs, A2s-A5s, KJs+, KTs:0.88, QTs+, JTs, T9s, AKo:0.61, AQo, AJo:0.21, KQo:0.19',
  },
  'vs3bet|HJ|BTN': {
    raise: 'JJ+, AKs, AKo:0.54',
    call: '44-TT, A2s-AQs, KTs+, QTs+, JTs, J9s:0.31, T9s, AKo:0.46, AJo-AQo, ATo:0.23, KQo:0.74',
  },
  'vs3bet|HJ|CO': {
    raise: 'KK+, QQ:0.88, JJ, TT:0.06, AKs, AKo:0.52',
    call: 'QQ:0.12, TT:0.94, 44-99, A7s-AQs, A6s:0.9, A2s-A5s, KTs+, QTs+, JTs, J9s:0.41, T9s, AKo:0.48, AJo-AQo, ATo:0.15, KQo:0.43',
  },
  'vs3bet|HJ|SB': {
    raise: 'KK+, QQ:0.9, JJ:0.46, AKs:0.29, ATs:0.03, AKo:0.42',
    call: 'QQ:0.1, JJ:0.54, 55-TT, 44:0.37, AKs:0.71, AJs-AQs, ATs:0.97, A8s-A9s, A7s:0.42, A2s-A5s, KTs+, QTs+, J9s+, T9s, AKo:0.58, AQo, AJo:0.16, KQo:0.48',
  },
  'vs3bet|SB|BB': {
    raise: '99+, 88:0.15, AJs+, AQo+',
    call: '88:0.85, 33-77, A2s-ATs, K5s+, Q8s+, J8s+, T8s+, 98s, A8o-AJo, A7o:0.24, KTo+, QJo, QTo:0.18',
  },
  'vs3bet|UTG|BB': {
    raise: 'QQ+, AKs:0.45, ATs:0.2, AKo:0.32',
    call: '88-JJ, 77:0.58, 66:0.62, 55:0.1, AKs:0.55, AJs-AQs, ATs:0.8, A9s:0.48, A2s-A5s, KJs+, KTs:0.62, QJs, JTs:0.96, AKo:0.68, AQo',
  },
  'vs3bet|UTG|BTN': {
    raise: 'QQ+, JJ:0.56, AKs, KTs:0.19, AKo:0.4',
    call: 'JJ:0.44, 55-TT, A8s-AQs, A7s:0.65, A2s-A5s, KJs+, KTs:0.65, QJs, JTs, AKo:0.6, AQo, AJo:0.71',
  },
  'vs3bet|UTG|CO': {
    raise: 'KK+, QQ:0.81, JJ:0.72, AKs, KTs:0.11, AKo:0.42',
    call: 'QQ:0.19, JJ:0.28, 55-TT, A9s-AQs, A8s:0.83, A7s:0.19, A6s:0.04, A3s-A5s, A2s:0.77, KJs+, KTs:0.8, QJs:0.96, JTs:0.97, AKo:0.58, AQo, AJo:0.39',
  },
  'vs3bet|UTG|HJ': {
    raise: 'KK+, QQ:0.84, JJ:0.67, AKs:0.84, KTs:0.05, AKo:0.46',
    call: 'QQ:0.16, JJ:0.33, 55-TT, AKs:0.16, A9s-AQs, A8s:0.89, A3s-A5s, A2s:0.04, KJs+, KTs:0.94, QJs, JTs, AKo:0.54, AQo, AJo:0.22',
  },
  'vs3bet|UTG|SB': {
    raise: 'KK+, QQ:0.91, AKs:0.68, AKo:0.26',
    call: 'QQ:0.09, 88-JJ, 77:0.75, 66:0.84, 55:0.4, AKs:0.32, ATs-AQs, A9s:0.95, A2s-A5s, KJs+, KTs:0.81, QJs, QTs:0.94, JTs, AKo:0.74, AQo',
  },
  'vs4bet|BB|BTN': {
    raise: 'KK+, QQ:0.42, AKs:0.96, AKo:0.8',
    call: 'QQ:0.58, 44-JJ, AKs:0.04, A7s-AQs, A4s-A5s, KTs+, QTs+, JTs, T9s, AKo:0.2, AQo, AJo:0.47, KQo:0.17',
  },
  'vs4bet|BB|CO': {
    raise: 'KK+, AKs, AKo:0.66',
    call: '55-QQ, A9s-AQs, KQs:0.97, QJs:0.4, QTs:0.09, AKo:0.34',
  },
  'vs4bet|BB|HJ': {
    raise: 'AA, KK:0.44, AKs, AJs:0.43, AKo:0.36',
    call: 'KK:0.56, TT-QQ, 99:0.75, 77-88, AQs, AJs:0.57, ATs, KQs:0.89, AKo:0.64',
  },
  'vs4bet|BB|SB': {
    raise: 'QQ+, JJ:0.08, AKs, AKo',
    call: 'JJ:0.92, 22-TT, A2s-AQs, K9s+, K6s, Q8s+, J7s+, T7s+, 97s+, 86s+, 75s+, 65s, 54s, AJo-AQo, ATo:0.79, KJo+, QJo',
  },
  'vs4bet|BB|UTG': {
    raise: 'AA, AKs, AQs:0.22, AJs, AKo:0.08',
    call: 'TT-KK, 99:0.86, 88, AQs:0.78, AKo:0.92',
  },
  'vs4bet|BTN|CO': {
    raise: 'KK+, QQ:0.29, AKs:0.08, AKo:0.88',
    call: 'QQ:0.71, TT-JJ, 55-88, AKs:0.92, ATs-AQs, A5s, KJs+, Q9s+, JTs, J9s:0.27, AKo:0.12, AQo',
  },
  'vs4bet|BTN|HJ': {
    raise: 'KK+, AKo:0.79',
    call: 'TT-QQ, 99:0.29, 88:0.84, 77:0.95, 55-66, AJs+, A5s, KQs, AKo:0.21',
  },
  'vs4bet|BTN|UTG': {
    raise: 'AA, KK:0.57, AKs:0.72, AKo:0.42',
    call: 'KK:0.43, TT-QQ, 99:0.5, 88:0.68, 77:0.82, AKs:0.28, AQs, KQs:0.85, AKo:0.58',
  },
  'vs4bet|CO|HJ': {
    raise: 'KK+, AKo:0.8',
    call: 'TT-QQ, 99:0.47, 88:0.75, 77:0.93, 66, 55:0.9, AJs+, A7s:0.93, A5s, KQs, QJs:0.08, AKo:0.2',
  },
  'vs4bet|CO|UTG': {
    raise: 'AA, KK:0.54, AKs:0.75, AKo:0.4',
    call: 'KK:0.46, TT-QQ, 99:0.52, 88:0.79, 77:0.88, AKs:0.25, AQs, KQs:0.56, AKo:0.6',
  },
  'vs4bet|HJ|UTG': {
    raise: 'AA, KK:0.46, AKs:0.77, ATs:0.07, A9s:0.04, AKo:0.34',
    call: 'KK:0.54, TT-QQ, 99:0.24, 88:0.84, 77:0.93, AKs:0.23, AQs, ATs:0.92, AKo:0.66',
  },
  'vs4bet|SB|BTN': {
    raise: 'KK+, QQ:0.38, AKs, AKo:0.77',
    call: 'QQ:0.62, 44-JJ, ATs-AQs, A3s-A5s, KJs+, QTs+, JTs, T9s, AKo:0.23, AQo, KQo:0.27',
  },
  'vs4bet|SB|CO': {
    raise: 'AA, KK:0.83, AKs, AKo:0.52',
    call: 'KK:0.17, 55-QQ, AJs-AQs, KQs, KJs:0.24, AKo:0.48',
  },
  'vs4bet|SB|HJ': {
    raise: 'AA, KK:0.31, AKs:0.93, AJs:0.97, ATs:0.39, AKo:0.25',
    call: 'KK:0.69, TT-QQ, 99:0.75, 77-88, AKs:0.07, AQs, ATs:0.61, KQs:0.63, AKo:0.75',
  },
  'vs4bet|SB|UTG': {
    raise: 'AA, AKs, AQs:0.25, ATs, AKo:0.08',
    call: 'TT-KK, 99:0.65, 88:0.75, AQs:0.75, AKo:0.92',
  },
  'vsOpen|BB|BTN': {
    raise: '44+, A8s+, A7s:0.06, A5s, A4s:0.51, KTs+, QTs+, JTs, T9s:0.51, ATo+, KQo',
    call: '22-33, A7s:0.94, A6s, A4s:0.49, A2s-A3s, K2s-K9s, Q2s-Q9s, J2s-J9s, T9s:0.49, T2s-T8s, 92s+, 82s+, 72s+, 62s+, 52s+, 42s+, 32s, A2o-A9o, K2o-KJo, Q5o+, J7o+, T7o+, 97o+, 96o:0.97, 86o+, 75o+, 65o, 54o',
  },
  'vsOpen|BB|CO': {
    raise: '66+, 55:0.27, ATs+, A9s:0.35, KJs+, KTs:0.16, QTs+, JTs, AQo+, AJo:0.3, KQo:0.05',
    call: '55:0.73, 22-44, A9s:0.65, A2s-A8s, KTs:0.84, K2s-K9s, Q2s-Q9s, J2s-J9s, T2s+, 92s+, 82s+, 73s+, 72s:0.04, 62s+, 52s+, 42s+, 32s, AJo:0.7, A2o-ATo, KQo:0.95, K5o-KJo, Q8o+, J8o+, T8o+, 97o+, 87o, 76o',
  },
  'vsOpen|BB|HJ': {
    raise: '88+, 77:0.97, AQs+, AJs:0.13, ATs:0.25, KQs, KJs:0.94, KTs, QJs, QTs:0.03, AQo+',
    call: '77:0.03, 22-66, AJs:0.87, ATs:0.75, A2s-A9s, KJs:0.06, K2s-K9s, QTs:0.97, Q2s-Q9s, J2s+, T3s+, T2s:0.72, 95s+, 94s:0.51, 84s+, 73s+, 62s+, 52s+, 42s+, 32s, A2o-AJo, K9o+, Q9o+, J9o+, T9o, 98o',
  },
  'vsOpen|BB|SB': {
    raise: '22+, A2s+, K9s+, K6s:0.87, Q8s+, J8s+, J7s:0.74, T7s+, 97s+, 86s+, 76s, 75s:0.07, 65s, 54s, A9o+, A8o:0.51, KJo+, QJo:0.14',
    call: 'K7s-K8s, K6s:0.13, K2s-K5s, Q2s-Q7s, J7s:0.26, J2s-J6s, T2s-T6s, 92s-96s, 82s-85s, 75s:0.93, 72s-74s, 62s-64s, 52s-53s, 42s+, 32s, A8o:0.49, A2o-A7o, K2o-KTo, QJo:0.86, Q3o-QTo, Q2o:0.04, J7o+, T6o+, 96o+, 85o+, 74o+, 64o+, 53o+, 43o',
  },
  'vsOpen|BB|UTG': {
    raise: '99+, 88:0.56, AQs+, AJs:0.08, KJs+, KTs:0.37, QJs, AKo, AQo:0.57',
    call: '88:0.44, 22-77, AJs:0.92, A2s-ATs, KTs:0.63, K2s-K9s, Q2s-QTs, J4s+, T6s+, T5s:0.45, T4s:0.07, 95s+, 84s+, 74s+, 73s:0.35, 63s+, 52s+, 42s+, 32s, AQo:0.43, A2o-AJo, KTo+, QTo+, JTo, T9o',
  },
  'vsOpen|BTN|CO': {
    raise: 'JJ+, TT:0.32, 88:0.53, 66-77, 55:0.75, AJs+, ATs:0.43, A5s:0.08, KQs, KJs:0.16, KTs:0.96, K9s, Q9s+, JTs, J9s:0.69, AJo+, ATo:0.45, KQo, KJo:0.48',
    call: 'TT:0.68, 99, 88:0.47, 55:0.25, 22-44, ATs:0.57, A6s-A9s, A5s:0.92, A2s-A4s, KJs:0.84, KTs:0.04, J9s:0.31, T9s, ATo:0.55, A8o-A9o, KJo:0.52',
  },
  'vsOpen|BTN|HJ': {
    raise: 'JJ+, TT:0.5, 66-99, 55:0.3, AJs+, A5s, KQs, KTs, QJs:0.73, QTs, AQo+, AJo:0.19, KQo:0.69',
    call: 'TT:0.5, 55:0.7, 22-44, A6s-ATs, A2s-A4s, KJs, K9s:0.68, QJs:0.27, JTs, T9s, AJo:0.81, A9o-ATo, KQo:0.31',
  },
  'vsOpen|BTN|UTG': {
    raise: 'TT+, 99:0.79, 88, 77:0.72, AQs+, KQs:0.68, KTs-KJs, QJs, AQo+, KQo:0.59',
    call: '99:0.21, 77:0.28, 33-66, A7s-AJs, A6s:0.9, A3s-A5s, A2s:0.82, KQs:0.32, QTs, JTs, T9s:0.1, ATo-AJo, KQo:0.41',
  },
  'vsOpen|CO|HJ': {
    raise: 'QQ+, JJ:0.47, TT:0.29, 66-99, 55:0.14, AQs+, AJs:0.58, A7s:0.04, A5s, KQs, KJs:0.74, KTs, QJs:0.63, QTs:0.73, AQo+, AJo:0.32, KQo:0.48',
    call: 'JJ:0.53, TT:0.71, 55:0.86, 44:0.94, AJs:0.42, A8s-ATs, A7s:0.94, A4s:0.97, KJs:0.26, QJs:0.37, QTs:0.05, JTs:0.47, AJo:0.68, ATo, KQo:0.5',
  },
  'vsOpen|CO|UTG': {
    raise: 'QQ+, JJ:0.78, TT:0.65, 88-99, 77:0.94, AQs+, KTs+, QJs, QTs:0.04, AQo+, KQo:0.37',
    call: 'JJ:0.22, TT:0.35, 77:0.06, 55-66, A9s-AJs, A8s:0.91, A5s:0.21, ATo-AJo',
  },
  'vsOpen|HJ|UTG': {
    raise: 'QQ+, JJ:0.66, TT:0.76, 99:0.65, 88, 77:0.95, AQs+, ATs:0.45, A9s:0.04, KTs+, QJs, AKo, AQo:0.82, KQo:0.21',
    call: 'JJ:0.34, TT:0.24, 99:0.35, 77:0.05, 66, AJs, ATs:0.55, A9s:0.96, AQo:0.18, AJo, ATo:0.18',
  },
  'vsOpen|SB|BTN': {
    raise: 'TT+, 99:0.84, 55-88, 44:0.36, ATs+, A5s, A4s:0.96, A3s:0.85, KJs+, QTs+, JTs, T9s:0.05, AKo, AQo:0.92, AJo, ATo:0.68, KQo, KJo:0.03',
    call: '99:0.16, 44:0.64, 33, A6s-A9s, A4s:0.04, A3s:0.15, A2s, K9s-KTs, Q9s:0.21, AQo:0.08, ATo:0.32, A7o-A9o, KJo:0.97, KTo:0.92',
  },
  'vsOpen|SB|CO': {
    raise: '66+, 55:0.14, AJs+, KQs, KJs:0.89, QJs, QTs:0.43, JTs:0.95, AQo+, AJo:0.14, KQo:0.24',
    call: '55:0.86, 33-44, A2s-ATs, KJs:0.11, KTs, QTs:0.57, JTs:0.05, AJo:0.86, A9o-ATo, A8o:0.65, KQo:0.76',
  },
  'vsOpen|SB|HJ': {
    raise: '88+, 77:0.69, AQs+, AJs:0.09, ATs:0.1, KQs, KJs:0.69, KTs:0.6, QJs, AKo, AQo:0.89',
    call: '77:0.31, 44-66, AJs:0.91, ATs:0.9, A7s-A9s, A4s-A5s, KJs:0.31, KTs:0.4, AQo:0.11, ATo-AJo, A9o:0.34, KQo',
  },
  'vsOpen|SB|UTG': {
    raise: '99+, 88:0.69, AQs+, ATs:0.05, KJs+, KTs:0.36, QJs:0.21, AKo, AQo:0.48',
    call: '88:0.31, 44-77, 33:0.07, AJs, ATs:0.95, A8s-A9s, A7s:0.27, A5s:0.9, QJs:0.79, AQo:0.52, ATo-AJo',
  },
  'vsSqueeze|BTN|BB|CO|caller': {
    raise: 'JJ+, AKs:0.72',
    call: '22-TT, AKs:0.28, A2s-AQs, K9s+, QTs+, Q9s:0.06, J9s+, T9s, T8s:0.41, 98s, AJo+, KQo',
  },
  'vsSqueeze|BTN|BB|HJ|caller': {
    raise: 'QQ+, AKs, AKo',
    call: '33-JJ, 22:0.44, A9s-AQs, A8s:0.72, A7s:0.53, A6s:0.35, A2s-A5s, KTs+, QTs+, J9s+, T9s, T8s:0.03, 98s:0.05, AQo, AJo:0.25, KQo:0.03',
  },
  'vsSqueeze|BTN|BB|SB|apritore': {
    raise: '77+, 66:0.42, 33:0.04, ATs+, KTs+, QJs:0.92, QTs, JTs:0.6, AJo+, KQo:0.03',
    call: '',
  },
  'vsSqueeze|BTN|BB|UTG|caller': {
    raise: 'QQ+, AKs, AKo',
    call: '55-JJ, 44:0.8, 33:0.24, ATs-AQs, A9s:0.8, A8s:0.27, A7s:0.23, A6s:0.04, A3s-A5s, A2s:0.96, KTs+, QTs+, JTs, J9s:0.08, T9s:0.67, AQo',
  },
  'vsSqueeze|BTN|SB|CO|caller': {
    raise: 'JJ+, AKs, AKo:0.68',
    call: '22-TT, A7s-AQs, A6s:0.61, A2s-A5s, K9s+, QTs+, J9s+, T9s, T8s:0.18, 98s, AKo:0.32, AJo-AQo, KQo',
  },
  'vsSqueeze|BTN|SB|HJ|caller': {
    raise: 'QQ+, AKs, AKo',
    call: '33-JJ, A9s-AQs, A8s:0.04, A2s-A5s, KTs+, QTs+, J9s+, T9s, AQo, AJo:0.25',
  },
  'vsSqueeze|BTN|SB|UTG|caller': {
    raise: 'JJ+, AKs, AKo',
    call: '55-TT, 44:0.41, A8s-AQs, A4s-A5s, K9s+, Q9s+, J8s+, T8s+, 97s+, 87s, AQo, AJo:0.4',
  },
  'vsSqueeze|CO|BB|BTN|apritore': {
    raise: 'QQ+, 66:0.26, AKs, A5s:0.92, A4s:0.04, AKo',
    call: '77-JJ, ATs-AQs, A9s:0.73, KTs+, QTs+, JTs, T9s:0.93, AJo-AQo',
  },
  'vsSqueeze|CO|BB|HJ|caller': {
    raise: 'QQ+, AKs:0.14',
    call: '22-JJ, AKs:0.86, A9s-AQs, A8s:0.77, A7s:0.92, A6s:0.62, A2s-A5s, KTs+, QJs, QTs:0.86, JTs, J9s:0.04, T9s:0.64, AQo+',
  },
  'vsSqueeze|CO|BB|SB|apritore': {
    raise: '99+, 88:0.68, 77:0.15, 44:0.95, AJs+, ATs:0.18, KQs:0.29, KJs, KTs:0.74, AQo+',
    call: '',
  },
  'vsSqueeze|CO|BB|UTG|caller': {
    raise: 'KK+, QQ:0.06, AKs, AKo:0.9',
    call: 'QQ:0.94, 88-JJ, 77:0.97, 66, 55:0.85, 44:0.13, ATs-AQs, A9s:0.81, A8s:0.62, A7s:0.53, A6s:0.27, A2s-A5s, KJs+, KTs:0.14, QJs, QTs:0.83, JTs, AKo:0.1, AQo',
  },
  'vsSqueeze|CO|BTN|HJ|caller': {
    raise: 'QQ+, AKs, AKo:0.69',
    call: '33-JJ, 22:0.73, ATs-AQs, A8s-A9s:0.95, A7s:0.88, A6s:0.31, A2s-A5s, KQs, KJs:0.72, AKo:0.31, AQo, AJo:0.14',
  },
  'vsSqueeze|CO|BTN|UTG|caller': {
    raise: 'KK+, QQ:0.84, AKs, AKo:0.34',
    call: 'QQ:0.16, 66-JJ, 55:0.93, 44:0.46, 33:0.08, ATs-AQs, A9s:0.85, A8s:0.83, A7s:0.79, A6s:0.63, A3s-A5s, A2s:0.93, KQs, AKo:0.66, AQo',
  },
  'vsSqueeze|CO|SB|BTN|apritore': {
    raise: 'QQ+, 66:0.37, 55:0.11, AKs, A5s:0.19, A4s:0.05, AKo',
    call: '88-JJ, 77:0.91, 66:0.15, ATs-AQs, A9s:0.19, A5s:0.09, KTs+, QJs, QTs:0.86, JTs, T9s:0.58, AQo, AJo:0.34',
  },
  'vsSqueeze|CO|SB|HJ|caller': {
    raise: 'QQ+',
    call: '44-JJ, 33:0.77, 22:0.07, ATs+, A9s:0.66, A8s:0.51, A7s:0.61, A6s:0.04, A5s:0.97, A3s-A4s, A2s:0.97, KJs+, KTs:0.88, QTs+, JTs, J9s:0.06, T9s:0.77, AQo+',
  },
  'vsSqueeze|CO|SB|UTG|caller': {
    raise: 'QQ+, AKs:0.19, AKo:0.14',
    call: '66-JJ, 55:0.7, AKs:0.81, ATs-AQs, A9s:0.52, A8s:0.2, A4s-A5s, A3s:0.97, A2s:0.86, KJs+, KTs:0.26, QJs, QTs:0.81, JTs:0.9, J9s:0.03, T9s:0.17, AKo:0.86, AQo',
  },
  'vsSqueeze|HJ|BB|BTN|apritore': {
    raise: 'QQ+, 66:0.32, 55:0.18, AKs, A5s:0.4, AKo',
    call: '77-JJ, 66:0.64, 55:0.45, ATs-AQs, A9s:0.12, A5s:0.58, A4s:0.88, A3s:0.26, KTs+, QTs+, JTs, T9s:0.41, AQo',
  },
  'vsSqueeze|HJ|BB|CO|apritore': {
    raise: 'KK+, QQ:0.56, 66:0.11, AKs, ATs:0.04, A5s:0.51, A4s:0.03, AKo',
    call: 'QQ:0.44, 99-JJ, 88:0.94, 77:0.1, 66:0.15, AJs-AQs, ATs:0.86, KJs+, QJs:0.42, JTs:0.25, AQo',
  },
  'vsSqueeze|HJ|BB|SB|apritore': {
    raise: 'TT+, 99:0.26, 66:0.18, 55, AJs+, A5s:0.2, KQs:0.9, KJs:0.08, AKo, AQo:0.44',
    call: '',
  },
  'vsSqueeze|HJ|BB|UTG|caller': {
    raise: 'KK+',
    call: '55-QQ, 44:0.95, 33:0.33, ATs+, A9s:0.62, A8s:0.59, A7s:0.75, A6s:0.47, A2s-A5s, KJs+, QJs:0.67, AQo+',
  },
  'vsSqueeze|HJ|BTN|CO|apritore': {
    raise: 'QQ+, 88:0.04, 77:0.3, 66:0.07, 55:0.09, AKs, A5s:0.41, AKo',
    call: '99-JJ, 88:0.84, 77:0.36, AJs-AQs, ATs:0.73, KQs, KJs:0.18, AQo',
  },
  'vsSqueeze|HJ|BTN|UTG|caller': {
    raise: 'KK+, QQ:0.81, AKs, AKo:0.74',
    call: 'QQ:0.19, 55-JJ, 44:0.68, ATs-AQs, A9s:0.36, A8s:0.05, A7s:0.04, A2s-A5s, KQs, AKo:0.26, AQo',
  },
  'vsSqueeze|HJ|CO|UTG|caller': {
    raise: 'KK+, AKs, AKo',
    call: '77-QQ, 66:0.9, ATs-AQs, A9s:0.84, A5s:0.05, A4s:0.04, KQs, AQo',
  },
  'vsSqueeze|HJ|SB|BTN|apritore': {
    raise: 'QQ+, 66:0.22, 55:0.23, AKs, A5s:0.23, AKo',
    call: '77-JJ, 66:0.75, 55:0.59, 44:0.03, ATs-AQs, A4s-A5s:0.71, A3s:0.13, KJs+, KTs:0.9, QTs+, JTs, T9s:0.32, AQo',
  },
  'vsSqueeze|HJ|SB|CO|apritore': {
    raise: 'KK+, QQ:0.43, 55:0.03, AKs, A5s:0.37, A4s:0.12, AKo',
    call: 'QQ:0.57, 99-JJ, 88:0.66, 77:0.46, AJs-AQs, ATs:0.49, KQs, KJs:0.88, QJs:0.58, JTs:0.53, AQo:0.91',
  },
  'vsSqueeze|HJ|SB|UTG|caller': {
    raise: 'QQ+',
    call: '66-JJ, 55:0.71, ATs+, A3s-A5s, A2s:0.76, KQs, KJs:0.03, QJs:0.86, AQo+',
  },
  'vsSqueeze|SB|BB|BTN|caller': {
    raise: '88+, AQs+, AJs:0.63, KQs, KJs:0.95, KTs:0.08, AQo+, KQo',
    call: '44-77, 33:0.7, AJs:0.37, A4s-ATs, A3s:0.97, A2s:0.55, KJs:0.05, KTs:0.92, K8s-K9s, K7s:0.04, Q9s+, Q8s:0.94, JTs, J9s:0.95, T9s, 98s:0.17, ATo-AJo, KJo:0.59, QJo:0.87, QTo:0.27',
  },
  'vsSqueeze|SB|BB|CO|caller': {
    raise: '99+, 88:0.97, 77, 66:0.32, AQs+, AKo',
    call: '88:0.03, 66:0.68, 55, 44:0.39, A7s-AJs, A4s-A5s, A3s:0.37, KTs+, QTs+, JTs, AJo-AQo, KQo:0.3',
  },
  'vsSqueeze|SB|BB|HJ|caller': {
    raise: 'TT+, AKs, AKo',
    call: '66-99, 55:0.19, A9s-AQs, A8s:0.94, A5s, A4s:0.88, A3s:0.06, KTs+, QJs, AQo, AJo:0.44',
  },
  'vsSqueeze|SB|BB|UTG|caller': {
    raise: 'JJ+, AKs, AKo',
    call: 'TT, 99:0.71, AQs, AJs:0.43, AQo:0.25',
  },
  'vsSqueeze|UTG|BB|BTN|apritore': {
    raise: 'KK+, QQ:0.36, AKs, A5s:0.5, A4s:0.17, AKo',
    call: 'QQ:0.64, 88-JJ, 77:0.53, 66:0.49, 55:0.27, ATs-AQs, A9s:0.04, A5s:0.46, A4s:0.59, A3s:0.23, KJs+, QJs, QTs:0.44, JTs, AQo',
  },
  'vsSqueeze|UTG|BB|CO|apritore': {
    raise: 'KK+, QQ:0.34, AKs, A5s:0.49, A4s:0.17, AKo',
    call: 'QQ:0.66, 99-JJ, 88:0.47, AJs-AQs, ATs:0.94, KJs+, QJs:0.91, JTs:0.24, AQo',
  },
  'vsSqueeze|UTG|BB|HJ|apritore': {
    raise: 'KK+, QQ:0.1, AKs, AQs:0.08, A5s:0.29, AKo',
    call: 'QQ:0.9, TT-JJ, 99:0.49, 88:0.03, AQs:0.92, AJs, ATs:0.53, A5s:0.36, A4s:0.34, A3s:0.14, KQs, KJs:0.05, AQo:0.54',
  },
  'vsSqueeze|UTG|BB|SB|apritore': {
    raise: 'KK+, QQ:0.36, AKs, A7s:0.13, A5s:0.45, A4s:0.12, AKo',
    call: 'QQ:0.64, 55-JJ, A8s-AQs, A7s:0.5, A6s:0.29, A5s:0.55, A4s:0.88, A2s-A3s, KJs+, QJs:0.96, JTs, AQo, AJo:0.58',
  },
  'vsSqueeze|UTG|BTN|CO|apritore': {
    raise: 'KK+, QQ:0.38, AKs, A5s:0.43, A4s:0.27, A3s:0.03, AKo',
    call: 'QQ:0.62, TT-JJ, 99:0.92, 88:0.38, AQs, AJs:0.97, ATs:0.73, A5s:0.19, A4s:0.24, A3s:0.26, A2s:0.1, KQs:0.94, AQo:0.88',
  },
  'vsSqueeze|UTG|BTN|HJ|apritore': {
    raise: 'KK+, QQ:0.32, AKs, A5s:0.69, AKo',
    call: 'QQ:0.68, TT-JJ, 99:0.6, 88:0.05, AJs-AQs, ATs:0.74, A5s:0.28, A4s:0.31, A3s:0.07, KQs, AQo:0.7',
  },
  'vsSqueeze|UTG|CO|HJ|apritore': {
    raise: 'QQ+, JJ:0.06, 66:0.47, AKs, A5s:0.58, AKo',
    call: '',
  },
  'vsSqueeze|UTG|SB|BTN|apritore': {
    raise: 'JJ+, TT:0.59, 55:0.83, AQs+, KQs:0.09, AKo',
    call: '',
  },
  'vsSqueeze|UTG|SB|CO|apritore': {
    raise: 'KK+, QQ:0.35, AKs, ATs:0.05, A5s:0.29, A4s:0.15, AKo',
    call: 'QQ:0.65, 99-JJ, 88:0.67, AJs-AQs, ATs:0.56, A5s:0.12, A4s:0.1, KQs, KJs:0.74, QJs:0.67, QTs:0.11, JTs:0.44, AQo:0.8',
  },
  'vsSqueeze|UTG|SB|HJ|apritore': {
    raise: 'KK+, QQ:0.11, AKs, AQs:0.15, A5s:0.11, AKo',
    call: 'QQ:0.89, TT-JJ, 99:0.88, 88:0.05, AQs:0.85, AJs, ATs:0.31, A5s:0.39, A4s:0.16, KQs, AQo:0.09',
  },
};
