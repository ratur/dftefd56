// Generato da tools/preflop/esporta.mjs: non modificare a mano (rigenera col solver).
// Range preflop 6-max a 40bb dal solver di tools/preflop (CFR, 2000 iterazioni).
// Per ogni spot: raise e call in notazione testuale, il fold è quel che resta.
// soloCall: lo spot non ha rilancio (l'avversario è già all-in).

export const STACK = 40;
export const INFO = {"iterazioni":2000,"taglie":{"open":2.1,"openSB":2.5,"treBetIP":5.5,"treBetOOP":7,"treBetBBvsSB":6.5,"quattroBetIP":40,"quattroBetOOP":40,"allIn":40,"squeezeIP":8,"squeezeSB":9,"squeezeBB":8.5,"quattroBetVsSqueezeIP":40,"quattroBetVsSqueezeOOP":40},"rake":{"quota":0.05,"tetto":1}};

export const SPOT = {
  'rfi|BTN|': {
    raise: '22+, A2s+, K2s+, Q3s+, J6s+, T7s+, 97s+, 96s:0.77, 86s+, 76s, 65s:0.9, A2o+, K6o+, K5o:0.96, Q8o+, J9o+, T9o:0.53',
    call: '',
  },
  'rfi|CO|': {
    raise: '22+, A2s+, K4s+, Q8s+, Q7s:0.53, J8s+, T8s+, 98s, 87s, A4o+, K9o+, QTo+, JTo:0.41',
    call: '',
  },
  'rfi|HJ|': {
    raise: '33+, 22:0.83, A2s+, K7s+, K6s:0.29, Q8s+, J9s+, T9s, 98s, A7o+, KTo+, QJo',
    call: '',
  },
  'rfi|SB|': {
    raise: '22+, A2s+, K2s+, Q2s+, J4s+, T6s+, 97s+, 96s:0.37, 87s, A2o+, K4o+, K3o:0.53, Q6o+, J8o+, T9o',
    call: '',
  },
  'rfi|UTG|': {
    raise: '33+, A2s+, K8s+, Q9s+, J9s+, T9s, A8o+, KJo+, QJo:0.29',
    call: '',
  },
  'squeeze|BB|BTN|SB': {
    raise: '66+, 55:0.48, AJs+, KQs, JTs, T9s, 97s+, 96s:0.67, 87s:0.75, 76s:0.29, AQo+, AJo:0.93, A9o:0.49, A7o:0.04, A6o:0.3, KQo, KJo:0.3, QJo, JTo:0.16',
    call: '55:0.52, 22-44, A2s-ATs, K2s-KJs, Q4s+, Q3s:0.31, J7s-J9s, J6s:0.9, T6s-T8s, 96s:0.33, 87s:0.25, 85s-86s, 76s:0.71, 75s, 64s+, 54s, 53s:0.62, 43s:0.91, AJo:0.07, ATo, A9o:0.51, A8o, A7o:0.96, A6o:0.7, A2o-A5o, KJo:0.7, K9o-KTo, Q9o-QTo, JTo:0.84',
  },
  'squeeze|BB|CO|BTN': {
    raise: '77+, AJs+, ATs:0.1, KQs, KJs:0.05, QJs, QTs:0.97, JTs:0.2, AKo, AQo:0.11, AJo:0.25, KQo:0.68',
    call: '22-66, ATs:0.9, A2s-A9s, KJs:0.95, K9s-KTs, K8s:0.13, QTs:0.03, Q9s, JTs:0.8, J9s, T8s+, 98s, AQo:0.89, AJo:0.75, A7o-ATo, KQo:0.32, KTo-KJo, QJo',
  },
  'squeeze|BB|CO|SB': {
    raise: '77+, 66:0.32, AJs+, KQs:0.05, QJs, QTs:0.46, Q9s:0.4, Q8s:0.64, T9s:0.42, T8s:0.96, 98s, 87s:0.21, AQo+, AJo:0.42, ATo:0.29, A8o:0.09, KQo, QJo:0.75',
    call: '66:0.68, 22-55, A2s-ATs, KQs:0.95, K4s-KJs, QTs:0.54, Q9s:0.6, Q8s:0.36, Q7s, Q6s:0.24, J7s+, T9s:0.58, T8s:0.04, T7s, 96s-97s, 87s:0.79, 86s, 75s+, 65s, 54s, AJo:0.58, ATo:0.71, A9o, A8o:0.91, A5o-A7o, A4o:0.06, KTo-KJo, QJo:0.25, QTo',
  },
  'squeeze|BB|HJ|BTN': {
    raise: '99+, 88:0.34, AQs+, KQs, KJs:0.62, QJs, AKo, AQo:0.82',
    call: '88:0.66, 33-77, A2s-AJs, KJs:0.38, K9s-KTs, Q9s-QTs, J9s+, T9s, AQo:0.18, A9o-AJo, KJo+',
  },
  'squeeze|BB|HJ|CO': {
    raise: '88+, AJs+, KQs, QJs:0.57, AKo, AQo:0.12, AJo:0.05',
    call: '44-77, A3s-ATs, KTs-KJs, QJs:0.43, QTs, JTs, T9s:0.14, AQo:0.88, AJo:0.95, A9o-ATo, KQo',
  },
  'squeeze|BB|HJ|SB': {
    raise: '99+, 88:0.05, 77, 66:0.39, AQs+, K9s:0.94, K7s:0.94, QTs:0.3, Q9s, Q8s:0.94, T9s:0.08, 98s:0.17, 97s:0.15, AKo, AQo:0.89, AJo, KQo:0.67, QJo:0.26',
    call: '88:0.95, 66:0.61, 22-55, A2s-AJs, KTs+, K9s:0.06, K8s, K7s:0.06, K6s, K5s:0.44, QJs, QTs:0.7, Q8s:0.06, J8s+, T9s:0.92, T8s, T7s:0.79, 98s:0.83, 97s:0.85, 86s+, 75s+, 65s, 54s, AQo:0.11, A7o-ATo, KQo:0.33, KJo, KTo:0.11, QJo:0.74',
  },
  'squeeze|BB|UTG|BTN': {
    raise: '99+, AQs+, KJs+, AKo, AQo:0.5',
    call: '33-88, A4s-AJs, A3s:0.47, KTs, QTs+, JTs, T9s:0.65, AQo:0.5, ATo-AJo, A9o:0.48, KQo',
  },
  'squeeze|BB|UTG|CO': {
    raise: '99+, AKs, AQs:0.89, KQs, KJs:0.36, QJs:0.8, AKo',
    call: '44-88, AQs:0.11, A7s-AJs, A5s, A4s:0.1, KJs:0.64, KTs, QJs:0.2, QTs, JTs, ATo-AQo, KQo',
  },
  'squeeze|BB|UTG|HJ': {
    raise: '99+, AKs, AQs:0.6, KQs, KJs:0.49, QJs:0.04, AKo, KQo:0.09',
    call: '55-88, AQs:0.4, A9s-AJs, KJs:0.51, KTs, QJs:0.96, QTs, JTs, ATo-AQo, KQo:0.04',
  },
  'squeeze|BB|UTG|SB': {
    raise: 'TT+, 99:0.08, 77-88:0.36, AQs+, KTs:0.72, K9s:0.11, K8s:0.44, K7s:0.05, QJs:0.27, QTs, Q9s:0.31, Q8s:0.05, JTs, J8s:0.08, T9s:0.71, T8s:0.56, AKo, AQo:0.83, A8o:0.13, KQo:0.67, KJo:0.05',
    call: '99:0.92, 77-88:0.64, 22-66, A2s-AJs, KJs+, KTs:0.28, K9s:0.89, K8s:0.35, K7s:0.26, QJs:0.73, Q9s:0.68, J9s, J8s:0.72, T9s:0.29, T8s:0.44, 97s+, 86s+, 76s, 65s, AQo:0.17, A9o-AJo, A8o:0.36, KQo:0.33, KJo:0.63',
  },
  'squeeze|BTN|HJ|CO': {
    raise: 'JJ+, TT:0.61, 99:0.16, AKs, KJs+, QJs:0.34, JTs, AKo, AQo:0.79, AJo:0.04, KQo:0.19',
    call: 'TT:0.39, 99:0.84, 55-88, A8s-AQs, KTs, QJs:0.66, QTs:0.96, AQo:0.21, AJo:0.96, ATo',
  },
  'squeeze|BTN|UTG|CO': {
    raise: 'QQ+, JJ:0.35, 99, 88:0.2, AKs, KJs+, KTs:0.22, QJs, QTs:0.43, AKo, AQo:0.09, AJo:0.06, KQo:0.03',
    call: 'JJ:0.65, TT, 88:0.8, 66-77, 55:0.95, A9s-AQs, AQo:0.91, AJo:0.94, ATo',
  },
  'squeeze|BTN|UTG|HJ': {
    raise: 'QQ+, JJ:0.78, AKs, KJs+, KTs:0.53, QJs, AKo, KQo:0.21',
    call: 'JJ:0.22, 66-TT, ATs-AQs, AJo-AQo',
  },
  'squeeze|CO|UTG|HJ': {
    raise: 'QQ+, JJ:0.53, AKs, KJs+, KTs:0.63, QJs, AKo, KQo:0.03',
    call: 'JJ:0.47, 77-TT, 66:0.23, ATs-AQs, AJo-AQo',
  },
  'squeeze|SB|CO|BTN': {
    raise: '88+, AQs+, AJs:0.07, KJs+, QJs, AQo+',
    call: '55-77, AJs:0.93, A8s-ATs, KTs, ATo-AJo',
  },
  'squeeze|SB|HJ|BTN': {
    raise: '99+, 88:0.28, AQs+, KJs+, AQo+',
    call: '88:0.72, 55-77, A9s-AJs, ATo-AJo',
  },
  'squeeze|SB|HJ|CO': {
    raise: '99+, 88:0.64, AJs+, KQs, KJs:0.5, AKo, AJo:0.06',
    call: '88:0.36, 66-77, A9s-ATs, KJs:0.49, AQo, AJo:0.94, ATo:0.51',
  },
  'squeeze|SB|UTG|BTN': {
    raise: 'TT+, 99:0.68, AQs+, KQs, KJs:0.85, AKo, AQo:0.33',
    call: '99:0.32, 66-88, 55:0.81, ATs-AJs, AQo:0.67, AJo',
  },
  'squeeze|SB|UTG|CO': {
    raise: 'TT+, 99:0.96, AKs, AQs:0.04, AJs:0.88, KQs, KJs:0.56, AKo, AJo:0.05',
    call: '99:0.04, 66-88, AQs:0.96, AJs:0.12, ATs, AQo, AJo:0.95',
  },
  'squeeze|SB|UTG|HJ': {
    raise: 'TT+, 99:0.09, AKs, KQs, KJs:0.3, AKo',
    call: '99:0.91, 77-88, AJs-AQs, ATs:0.59, AJo-AQo',
  },
  'vs3bet|BTN|BB': {
    raise: 'TT+, 55:0.55, 44:0.54, 33:0.08, AKs, AQs:0.52, A5s:0.05, KQs:0.72, KTs-KJs, QJs:0.97, QTs:0.18, AKo',
    call: '66-99, 55:0.45, 44:0.46, 33:0.92, 22, AQs:0.48, A6s-AJs, A5s:0.95, A2s-A4s, KQs:0.28, K3s-K9s, K2s:0.56, QJs:0.03, QTs:0.82, Q7s-Q9s, Q6s:0.34, J8s+, J7s:0.32, T7s+, 96s+, 86s+, 76s, 65s, A9o-AQo, KJo+, QJo',
  },
  'vs3bet|BTN|SB': {
    raise: 'JJ+, 44:0.39, AKs, KJs, KTs:0.95, K6s:0.55, K5s:0.35, K4s:0.15, QJs:0.76, AKo',
    call: '55-TT, 44:0.61, 22-33, A2s-AQs, KQs, KTs:0.05, K7s-K9s, K6s:0.45, K5s:0.65, K4s:0.85, K2s-K3s, QJs:0.24, Q5s-QTs, Q4s:0.86, J8s+, J7s:0.49, T7s+, 96s+, 86s+, 76s, 65s, A8o-AQo, A5o:0.71, KJo+, QJo:0.95',
  },
  'vs3bet|CO|BB': {
    raise: 'QQ+, JJ:0.49, 66:0.04, 55:0.35, 44:0.07, AKs, A5s:0.85, A4s:0.42, AKo',
    call: 'JJ:0.51, 77-TT, 66:0.96, 55:0.65, 44:0.93, 22-33, A6s-AQs, A5s:0.15, A4s:0.58, A2s-A3s, K8s+, K7s:0.04, K6s:0.12, Q9s+, J9s+, T8s+, 98s, 87s, AJo-AQo, ATo:0.5, KQo, KJo:0.17',
  },
  'vs3bet|CO|BTN': {
    raise: 'QQ+, JJ:0.27, 44-55:0.16, AKs, A5s:0.94, A4s:0.85, A3s:0.22, K6s:0.08, QJs:0.14, AKo',
    call: 'JJ:0.73, 66-TT, 44-55:0.84, 22-33, A6s-AQs, A5s:0.06, A4s:0.15, A3s:0.78, A2s, K7s+, K6s:0.91, K5s:0.89, K4s:0.09, QJs:0.86, Q9s-QTs, J9s+, J8s:0.95, T8s+, 98s, 87s, A9o-AQo, A8o:0.69, A5o:0.84, A4o:0.08, KQo, KJo:0.06',
  },
  'vs3bet|CO|SB': {
    raise: 'QQ+, JJ:0.62, 66:0.13, 55:0.3, 44:0.13, AKs, A7s:0.13, A5s:0.82, A4s:0.12, AKo',
    call: 'JJ:0.38, 77-TT, 66:0.87, 55:0.7, 44:0.87, 22-33, A8s-AQs, A7s:0.87, A6s, A5s:0.18, A4s:0.88, A2s-A3s, K9s+, K8s:0.42, K7s:0.71, K6s, K5s:0.47, Q9s+, J8s+, T8s+, 98s, 87s, ATo-AQo, KQo',
  },
  'vs3bet|HJ|BB': {
    raise: 'QQ+, 66:0.32, 55:0.16, AKs, A5s:0.49, AKo',
    call: '77-JJ, 66:0.68, 55:0.84, 33-44, 22:0.28, A7s-AQs, A6s:0.75, A5s:0.51, A2s-A4s, KTs+, K9s:0.68, QTs+, J9s+, T9s, 98s:0.34, AQo, KQo:0.18',
  },
  'vs3bet|HJ|BTN': {
    raise: 'KK+, QQ:0.56, 55:0.1, 44:0.06, AKs, A5s:0.87, A4s:0.53, AKo',
    call: 'QQ:0.44, 66-JJ, 55:0.9, 44:0.94, 22-33, A6s-AQs, A5s:0.13, A4s:0.47, A2s-A3s, KTs+, K9s:0.56, QJs:0.56, QTs, JTs, J9s:0.89, T9s, 98s, ATo-AQo, A9o:0.19, KQo',
  },
  'vs3bet|HJ|CO': {
    raise: 'KK+, QQ:0.51, 55:0.04, 44:0.12, AKs, A5s:0.72, A4s:0.71, A3s:0.03, AKo',
    call: 'QQ:0.49, 66-JJ, 55:0.96, 44:0.88, 22-33, A6s-AQs, A5s:0.28, A4s:0.29, A3s:0.97, A2s, KTs+, K9s:0.5, QJs:0.88, QTs, J9s+, T9s, 98s, ATo-AQo, A9o:0.29, KQo:0.52',
  },
  'vs3bet|HJ|SB': {
    raise: 'KK+, QQ:0.82, 66:0.05, 55:0.3, AKs, A5s:0.51, AKo',
    call: 'QQ:0.18, 77-JJ, 66:0.95, 55:0.7, 22-44, A6s-AQs, A5s:0.49, A2s-A4s, K9s+, QTs+, J9s+, T9s, 98s, AQo, AJo:0.48, KQo:0.16, KJo:0.14',
  },
  'vs3bet|SB|BB': {
    raise: '99+, 88:0.95, 66:0.2, 55:0.15, 44:0.38, 33:0.27, 22:0.16, AQs+, KQs:0.59, KTs-KJs, K9s:0.84, QJs:0.96, QTs:0.22, JTs:0.38, AQo+',
    call: '88:0.05, 77, 66:0.8, 55:0.85, 44:0.62, 33:0.73, 22:0.84, A2s-AJs, KQs:0.41, K9s:0.16, K2s-K8s, QJs:0.04, QTs:0.78, Q6s-Q9s, Q5s:0.7, Q4s:0.21, JTs:0.62, J7s-J9s, T8s+, T7s:0.4, 98s, 97s:0.68, 87s, A9o-AJo, A8o:0.92, A5o:0.06, KTo+, QJo, QTo:0.57, JTo:0.86',
  },
  'vs3bet|UTG|BB': {
    raise: 'KK+, QQ:0.32, AKs, A7s:0.24, A5s:0.48, A4s:0.05, AKo',
    call: 'QQ:0.68, 55-JJ, 44:0.87, 33:0.05, ATs-AQs, A9s:0.94, A8s:0.61, A7s:0.6, A6s:0.34, A5s:0.52, A4s:0.95, A2s-A3s, KJs+, KTs:0.59, QTs+, JTs, T9s:0.03, AQo',
  },
  'vs3bet|UTG|BTN': {
    raise: 'KK+, QQ:0.17, AKs, A5s:0.96, A4s:0.16, AKo',
    call: 'QQ:0.83, 33-JJ, A6s-AQs, A5s:0.04, A4s:0.84, A2s-A3s, KTs+, QJs:0.82, QTs:0.05, JTs, J9s:0.63, T9s, AJo-AQo, ATo:0.43',
  },
  'vs3bet|UTG|CO': {
    raise: 'KK+, AKs, A5s, A4s:0.16, AKo:0.95',
    call: '33-QQ, A6s-AQs, A4s:0.84, A2s-A3s, KTs+, QJs:0.1, QTs:0.54, J9s+, T9s, AKo:0.05, AJo-AQo, ATo:0.41',
  },
  'vs3bet|UTG|HJ': {
    raise: 'KK+, AKs, A5s:0.9, A4s:0.37, AKo:0.76',
    call: '33-QQ, A6s-AQs, A5s:0.1, A4s:0.63, A2s-A3s, KTs+, QJs:0.87, QTs:0.86, J9s+, T9s, AKo:0.24, AJo-AQo, ATo:0.18',
  },
  'vs3bet|UTG|SB': {
    raise: 'KK+, QQ:0.33, AKs, A7s:0.09, A5s:0.58, AKo',
    call: 'QQ:0.67, 44-JJ, 33:0.28, A8s-AQs, A7s:0.91, A6s:0.96, A5s:0.42, A2s-A4s, KTs+, QTs+, JTs, J9s:0.1, T9s:0.55, AQo',
  },
  'vs4bet|BB|BTN': {
    raise: '',
    call: '99+, 88:0.06, AJs+, KQs:0.21, AKo',
    soloCall: true,
  },
  'vs4bet|BB|CO': {
    raise: '',
    call: 'JJ+, TT:0.64, AKs, AKo',
    soloCall: true,
  },
  'vs4bet|BB|HJ': {
    raise: '',
    call: 'QQ+, JJ:0.05, TT:0.88, AKs, AKo:0.76',
    soloCall: true,
  },
  'vs4bet|BB|SB': {
    raise: '',
    call: '88+, AQs+, AJs:0.97, AQo+',
    soloCall: true,
  },
  'vs4bet|BB|UTG': {
    raise: '',
    call: 'QQ+, JJ:0.24, TT:0.51, AKs, AKo:0.19',
    soloCall: true,
  },
  'vs4bet|BTN|CO': {
    raise: '',
    call: 'TT+, 88:0.73, AKs, AKo',
    soloCall: true,
  },
  'vs4bet|BTN|HJ': {
    raise: '',
    call: 'TT+, AKs, AKo',
    soloCall: true,
  },
  'vs4bet|BTN|UTG': {
    raise: '',
    call: 'QQ+, TT, AKs, AKo:0.44',
    soloCall: true,
  },
  'vs4bet|CO|HJ': {
    raise: '',
    call: 'TT+, AKs, AKo',
    soloCall: true,
  },
  'vs4bet|CO|UTG': {
    raise: '',
    call: 'QQ+, TT, 77:0.05, AKs, AKo:0.58',
    soloCall: true,
  },
  'vs4bet|HJ|UTG': {
    raise: '',
    call: 'KK+, QQ:0.55, TT-JJ, AKs, AKo:0.62',
    soloCall: true,
  },
  'vs4bet|SB|BTN': {
    raise: '',
    call: 'TT+, 99:0.9, AQs+, AJs:0.1, AKo',
    soloCall: true,
  },
  'vs4bet|SB|CO': {
    raise: '',
    call: 'JJ+, TT:0.48, AKs, AKo',
    soloCall: true,
  },
  'vs4bet|SB|HJ': {
    raise: '',
    call: 'QQ+, TT:0.76, AKs, AKo:0.87',
    soloCall: true,
  },
  'vs4bet|SB|UTG': {
    raise: '',
    call: 'QQ+, JJ:0.04, TT:0.69, AKs, AKo:0.23',
    soloCall: true,
  },
  'vsOpen|BB|BTN': {
    raise: '66+, 55:0.15, 44:0.1, ATs+, KTs+, QJs:0.95, QTs:0.04, JTs, J9s:0.08, T9s:0.45, AJo+, ATo:0.78, KQo, JTo:0.2',
    call: '55:0.85, 44:0.9, 22-33, A2s-A9s, K2s-K9s, QJs:0.05, QTs:0.96, Q2s-Q9s, J9s:0.92, J2s-J8s, T9s:0.55, T2s-T8s, 92s+, 82s+, 72s+, 62s+, 52s+, 42s+, 32s, ATo:0.22, A2o-A9o, K2o-KJo, Q2o+, JTo:0.8, J5o-J9o, T6o+, 96o+, 85o+, 75o+, 74o:0.58, 64o+, 53o+, 43o',
  },
  'vsOpen|BB|CO': {
    raise: '77+, 55:0.11, AJs+, KQs, KJs:0.29, QJs, QTs:0.38, JTs, AQo+, AJo:0.37, KQo:0.3',
    call: '66, 55:0.89, 22-44, A2s-ATs, KJs:0.71, K2s-KTs, QTs:0.62, Q2s-Q9s, J2s-J9s, T2s+, 92s+, 82s+, 72s+, 62s+, 52s+, 42s+, 32s, AJo:0.63, A2o-ATo, KQo:0.7, K2o-KJo, Q6o+, J7o+, T7o+, 96o+, 86o+, 75o+, 65o, 54o',
  },
  'vsOpen|BB|HJ': {
    raise: '88+, 77:0.51, 66:0.04, AQs+, KQs, KJs:0.24, KTs, QJs:0.4, AQo+',
    call: '77:0.49, 66:0.96, 22-55, A2s-AJs, KJs:0.76, K2s-K9s, QJs:0.6, Q2s-QTs, J2s+, T2s+, 92s+, 82s+, 72s+, 62s+, 52s+, 42s+, 32s, A2o-AJo, K5o+, K4o:0.38, Q8o+, J8o+, T8o+, 97o+, 86o+, 76o, 65o, 54o',
  },
  'vsOpen|BB|SB': {
    raise: '77+, 66:0.09, 55:0.18, A9s+, KQs, KJs:0.22, QJs:0.38, A9o+, KQo, KJo:0.27, QJo:0.84, Q3o:0.09, T9o:0.06, T8o:0.89, T5o:0.3, T4o:0.43, T3o:0.37',
    call: '66:0.91, 55:0.82, 22-44, A2s-A8s, KJs:0.78, K2s-KTs, QJs:0.62, Q2s-QTs, J2s+, T2s+, 92s+, 82s+, 72s+, 62s+, 52s+, 42s+, 32s, A2o-A8o, KJo:0.73, K2o-KTo, QJo:0.16, Q4o-QTo, Q3o:0.91, Q2o, J2o+, T9o:0.94, T8o:0.11, T6o-T7o, T5o:0.7, T4o:0.57, 95o+, 84o+, 74o+, 63o+, 52o+, 42o+, 32o:0.92',
  },
  'vsOpen|BB|UTG': {
    raise: '99+, 88:0.3, AQs+, KQs:0.94, KJs:0.56, KTs:0.66, AKo, AQo:0.3',
    call: '88:0.7, 22-77, A2s-AJs, KQs:0.06, KJs:0.44, KTs:0.34, K2s-K9s, Q2s+, J2s+, T2s+, 92s+, 83s+, 82s:0.35, 73s+, 62s+, 52s+, 42s+, 32s, AQo:0.7, A2o-AJo, K9o+, K8o:0.16, K7o:0.26, Q9o+, J9o+, J8o:0.06, T8o+, 97o+, 87o, 76o, 65o',
  },
  'vsOpen|BTN|CO': {
    raise: 'JJ+, TT:0.04, 88:0.1, 66:0.11, 55:0.12, AKs, AJs:0.75, K8s-K9s, K7s:0.32, Q9s, JTs:0.03, J9s:0.07, ATo+, KQo:0.76, KJo:0.42, KTo:0.06',
    call: 'TT:0.96, 99, 88:0.9, 77, 66:0.89, 55:0.88, 22-44, AQs, AJs:0.25, A2s-ATs, KTs+, QTs+, JTs:0.97, J9s:0.93, T9s, 98s:0.96, A7o-A9o, KQo:0.24, KJo:0.58, KTo:0.71',
  },
  'vsOpen|BTN|HJ': {
    raise: 'QQ+, JJ:0.07, TT:0.16, 55:0.08, AQs+, AJs:0.14, A6s:0.9, KQs:0.41, K9s-KTs, QTs:0.43, AKo:0.75, AJo-AQo, KQo:0.82',
    call: 'JJ:0.93, TT:0.84, 66-99, 55:0.92, 22-44, AJs:0.86, A7s-ATs, A6s:0.1, A2s-A5s, KQs:0.59, KJs, QJs, QTs:0.57, Q9s:0.7, JTs, J9s:0.55, T9s, AKo:0.25, A9o-ATo, KQo:0.18, KJo',
  },
  'vsOpen|BTN|UTG': {
    raise: 'KK+, QQ:0.67, TT:0.5, 88:0.38, 77:0.31, AQs+, A7s:0.12, KQs:0.91, K9s-KJs, AKo:0.81, AQo, AJo:0.1, KQo:0.05',
    call: 'QQ:0.33, JJ, TT:0.5, 99, 88:0.62, 77:0.69, 33-66, 22:0.95, A8s-AJs, A7s:0.88, A2s-A6s, KQs:0.09, QTs+, JTs, T9s, AKo:0.19, AJo:0.9, A9o-ATo, KQo:0.95',
  },
  'vsOpen|CO|HJ': {
    raise: 'QQ+, JJ:0.06, TT:0.14, 55:0.12, AKs, AQs:0.95, A7s:0.11, A6s, KTs, K9s:0.84, AKo:0.74, AJo-AQo, ATo:0.13, KQo',
    call: 'JJ:0.94, TT:0.86, 66-99, 55:0.88, 44, 33:0.24, AQs:0.05, A8s-AJs, A7s:0.89, A2s-A5s, KJs+, QTs+, JTs, AKo:0.26, ATo:0.87, A9o:0.49',
  },
  'vsOpen|CO|UTG': {
    raise: 'KK+, QQ:0.53, TT:0.29, 77:0.27, AQs+, A8s:0.39, A7s, KTs-KJs, AKo:0.75, AQo, AJo:0.4, KQo:0.25',
    call: 'QQ:0.47, JJ, TT:0.71, 88-99, 77:0.73, 44-66, A9s-AJs, A8s:0.61, A4s-A5s, A3s:0.65, KQs, QTs+, JTs, AKo:0.25, AJo:0.6, ATo, KQo:0.75',
  },
  'vsOpen|HJ|UTG': {
    raise: 'KK+, QQ:0.12, JJ:0.07, TT:0.25, 77:0.51, AKs, A9s:0.06, A8s:0.96, KQs:0.45, KTs-KJs, AKo:0.68, AQo, AJo:0.36',
    call: 'QQ:0.88, JJ:0.93, TT:0.75, 88-99, 77:0.49, 55-66, ATs-AQs, A9s:0.94, A8s:0.04, A5s:0.84, KQs:0.55, QJs, AKo:0.32, AJo:0.64, ATo',
  },
  'vsOpen|SB|BTN': {
    raise: 'TT+, 99:0.3, 77-88:0.94, 66:0.33, 55:0.26, AJs+, ATs:0.08, KQs:0.82, K7s:0.85, QJs:0.66, JTs, AKo, AQo:0.59, ATo-AJo, KQo, KJo:0.2, QJo:0.08',
    call: '99:0.7, 77-88:0.06, 66:0.67, 55:0.74, 22-44, ATs:0.92, A2s-A9s, KQs:0.18, K8s-KJs, K7s:0.15, QJs:0.34, Q9s-QTs, T9s:0.32, AQo:0.41, A5o-A9o, KJo:0.8, KTo, QJo:0.21',
  },
  'vsOpen|SB|CO': {
    raise: 'JJ+, TT:0.93, 88-99, 77:0.04, 55:0.11, AKs, AQs:0.92, AJs:0.46, KQs, K9s, JTs, AQo+, AJo:0.69, KQo:0.75',
    call: 'TT:0.07, 77:0.96, 66, 55:0.89, 33-44, AQs:0.08, AJs:0.54, A2s-ATs, KTs-KJs, QTs+, AJo:0.31, A8o-ATo, KQo:0.25, KJo',
  },
  'vsOpen|SB|HJ': {
    raise: 'QQ+, JJ:0.9, TT:0.94, 88-99, 77:0.39, 66:0.05, AQs+, KQs:0.85, KTs, AKo:0.82, AQo',
    call: 'JJ:0.1, TT:0.06, 77:0.61, 66:0.95, 33-55, A2s-AJs, KQs:0.15, KJs, QTs+, JTs, AKo:0.18, A9o-AJo, KQo',
  },
  'vsOpen|SB|UTG': {
    raise: '99+, 88:0.47, AQs+, KQs:0.19, KJs:0.42, KTs, AKo, AQo:0.32',
    call: '88:0.53, 44-77, 33:0.38, A7s-AJs, A6s:0.72, A4s-A5s, A3s:0.48, KQs:0.81, KJs:0.58, QTs+, JTs, AQo:0.68, ATo-AJo, KQo',
  },
  'vsSqueeze|BTN|BB|CO|caller': {
    raise: 'JJ+, AKs, AKo',
    call: '22-TT, A2s-AQs, K8s+, Q9s+, J9s+, J8s:0.06, T8s+, 98s, 87s:0.08, ATo-AQo, A9o:0.08, KQo, KJo:0.89',
  },
  'vsSqueeze|BTN|BB|HJ|caller': {
    raise: 'QQ+, JJ:0.35, AKs, AKo:0.76',
    call: 'JJ:0.65, 22-TT, A7s-AQs, A6s:0.95, A2s-A5s, KTs+, K9s:0.41, QTs+, JTs, J9s:0.96, T9s, 65s:0.28, 54s:0.26, AKo:0.24, AQo, AJo:0.57, KQo:0.28',
  },
  'vsSqueeze|BTN|BB|SB|apritore': {
    raise: '77+, 66:0.76, ATs+, KQs, KJs:0.77, KTs, QTs:0.05, JTs:0.73, AJo+',
    call: '',
  },
  'vsSqueeze|BTN|BB|UTG|caller': {
    raise: 'QQ+, AKs, AKo',
    call: '22-JJ, A2s-AQs, KTs+, QTs+, JTs, AQo',
  },
  'vsSqueeze|BTN|SB|CO|caller': {
    raise: 'JJ+, AKs, AKo:0.16',
    call: '22-TT, A2s-AQs, K9s+, QTs+, J9s+, T9s, T8s:0.17, 98s:0.84, 65s:0.37, 54s:0.5, AKo:0.84, AJo-AQo, KQo',
  },
  'vsSqueeze|BTN|SB|HJ|caller': {
    raise: 'QQ+, JJ:0.08, AKs, AKo:0.15',
    call: 'JJ:0.92, 22-TT, A7s-AQs, A6s:0.89, A2s-A5s, KTs+, QTs+, J9s+, T9s, 65s:0.89, 54s:0.83, AKo:0.85, AQo',
  },
  'vsSqueeze|BTN|SB|UTG|caller': {
    raise: 'QQ+, AKs, AKo:0.9',
    call: '33-JJ, 22:0.94, ATs-AQs, A8s-A9s:0.63, A7s:0.67, A6s:0.6, A3s-A5s, A2s:0.91, KJs+, KTs:0.61, K9s:0.05, QJs, QTs:0.81, Q9s:0.05, JTs, J9s:0.37, J8s:0.05, T9s:0.51, T8s:0.11, 98s:0.09, 87s:0.12, 76s:0.3, 65s:0.39, 54s:0.36, AKo:0.1, AQo, AJo:0.23, KQo:0.06',
  },
  'vsSqueeze|CO|BB|BTN|apritore': {
    raise: 'TT+, 99:0.29, AJs+, ATs:0.7, KQs:0.45, AKo, AQo:0.78',
    call: '',
  },
  'vsSqueeze|CO|BB|HJ|caller': {
    raise: 'QQ+, AKs:0.83',
    call: '55-JJ, 44:0.67, AKs:0.17, A9s-AQs, A8s:0.6, A7s:0.75, A6s:0.39, A2s-A5s, KTs+, QTs+, JTs, J9s:0.14, T9s, AQo+, AJo:0.95, KQo:0.71',
  },
  'vsSqueeze|CO|BB|SB|apritore': {
    raise: '88+, 55:0.42, AJs+, ATs:0.49, KTs+, AQo+',
    call: '',
  },
  'vsSqueeze|CO|BB|UTG|caller': {
    raise: 'KK+, QQ:0.95, AKs, AKo',
    call: 'QQ:0.05, 55-JJ, 44:0.21, A2s-AQs, KTs+, QTs+, JTs, AQo, AJo:0.51',
  },
  'vsSqueeze|CO|BTN|HJ|caller': {
    raise: 'QQ+, JJ:0.31, AKs, AKo:0.69',
    call: 'JJ:0.69, 22-TT, ATs-AQs, A9s:0.82, A8s:0.78, A7s:0.72, A6s:0.44, A2s-A5s, KQs, KJs:0.95, AKo:0.31, AQo',
  },
  'vsSqueeze|CO|BTN|UTG|caller': {
    raise: 'KK+, QQ:0.87, AKs, AKo',
    call: 'QQ:0.13, 55-JJ, 44:0.93, A7s-AQs, A6s:0.65, A2s-A5s, KJs+, AQo, AJo:0.77',
  },
  'vsSqueeze|CO|SB|BTN|apritore': {
    raise: 'JJ+, AKs, A5s, A4s:0.57, AKo',
    call: '88-TT, 77:0.73, 66:0.93, 55:0.61, ATs-AQs, A9s:0.49, A4s:0.35, A3s:0.17, KTs+, QJs, QTs:0.49, JTs, AQo',
  },
  'vsSqueeze|CO|SB|HJ|caller': {
    raise: 'QQ+, AKs:0.97',
    call: '55-JJ, 44:0.68, AKs:0.03, A9s-AQs, A7s:0.52, A6s:0.09, A2s-A5s, KTs+, QTs+, JTs, T9s:0.85, AQo+, AJo:0.88',
  },
  'vsSqueeze|CO|SB|UTG|caller': {
    raise: 'QQ+, AKs, AKo:0.97',
    call: '55-JJ, 44:0.04, ATs-AQs, A9s:0.86, A8s:0.66, A7s, A6s:0.57, A2s-A5s, KJs+, QTs+, JTs, AKo:0.03, AQo, AJo:0.08',
  },
  'vsSqueeze|HJ|BB|BTN|apritore': {
    raise: 'QQ+, 66:0.26, AKs, AKo',
    call: '99-JJ, 88:0.48, ATs-AQs, A5s:0.09, A4s:0.03, KJs+, KTs:0.29, QJs, JTs, AQo',
  },
  'vsSqueeze|HJ|BB|CO|apritore': {
    raise: 'JJ+, 77:0.04, 66:0.43, 55:0.04, AQs+, AKo',
    call: '',
  },
  'vsSqueeze|HJ|BB|SB|apritore': {
    raise: '99+, 88:0.11, 55:0.57, AJs+, KJs:0.57, AQo+',
    call: '',
  },
  'vsSqueeze|HJ|BB|UTG|caller': {
    raise: 'KK+, QQ:0.1, AKs, AKo:0.15',
    call: 'QQ:0.9, 99-JJ, 88:0.91, 77:0.96, 66, 55:0.55, A9s-AQs, A8s:0.93, A2s-A7s, KJs+, QTs+, JTs, AKo:0.85, AQo, AJo:0.1',
  },
  'vsSqueeze|HJ|BTN|CO|apritore': {
    raise: 'QQ+, 77-88:0.03, 66:0.2, 55:0.03, AKs, AKo',
    call: 'TT-JJ, 99:0.53, AJs-AQs, KQs:0.92, AQo:0.79',
  },
  'vsSqueeze|HJ|BTN|UTG|caller': {
    raise: 'KK+, AKs:0.84',
    call: '44-QQ, 33:0.97, 22:0.58, AKs:0.16, ATs-AQs, A9s:0.96, A8s:0.66, A7s:0.97, A6s:0.94, A2s-A5s, KQs, AQo+, AJo:0.12',
  },
  'vsSqueeze|HJ|CO|UTG|caller': {
    raise: 'KK+',
    call: '33-QQ, 22:0.27, A9s+, A8s:0.86, A2s-A7s, KQs, AKo, AQo:0.96',
  },
  'vsSqueeze|HJ|SB|BTN|apritore': {
    raise: 'QQ+, JJ:0.05, 66:0.13, AKs, AKo',
    call: 'JJ:0.95, 99-TT, 88:0.47, AJs-AQs, ATs:0.95, KJs+, QJs:0.79, JTs, AQo',
  },
  'vsSqueeze|HJ|SB|CO|apritore': {
    raise: 'JJ+, 66:0.27, AQs+, AKo',
    call: '',
  },
  'vsSqueeze|HJ|SB|UTG|caller': {
    raise: 'KK+',
    call: '66-QQ, 55:0.57, ATs+, A9s:0.05, A8s:0.48, A7s:0.51, A6s:0.05, A2s-A5s, KQs, QJs, AKo, AQo:0.79',
  },
  'vsSqueeze|SB|BB|BTN|caller': {
    raise: '88+, AJs+, KQs:0.87, KTs:0.1, AQo+, AJo:0.3',
    call: '33-77, 22:0.72, A2s-ATs, KQs:0.13, KJs, KTs:0.9, K8s-K9s, Q9s+, JTs, J9s:0.4, T9s, T8s:0.08, AJo:0.7, ATo, KQo, KJo:0.8',
  },
  'vsSqueeze|SB|BB|CO|caller': {
    raise: '99+, AQs+, AQo+',
    call: '55-88, 44:0.83, A7s-AJs, A6s:0.13, A2s-A5s, K9s+, QJs, QTs:0.8, JTs:0.96, AJo, ATo:0.3, KQo',
  },
  'vsSqueeze|SB|BB|HJ|caller': {
    raise: '99+, 88:0.96, AKs, ATs:0.05, QJs:0.05, JTs:0.08, AKo',
    call: '88:0.04, 55-77, 44:0.21, AJs-AQs, ATs:0.95, A8s-A9s, A4s-A5s, A3s:0.85, KTs+, QJs:0.95, QTs:0.19, AJo-AQo',
  },
  'vsSqueeze|SB|BB|UTG|caller': {
    raise: 'TT+, AKs, AKo',
    call: '77-99, 66:0.96, 55:0.71, 44:0.17, ATs-AQs, A9s:0.96, A8s:0.67, A7s:0.23, A4s-A5s, A3s:0.88, A2s:0.6, KJs+, KTs:0.57, QJs:0.76, AQo, AJo:0.24',
  },
  'vsSqueeze|UTG|BB|BTN|apritore': {
    raise: 'QQ+, 66:0.27, AKs, AKo',
    call: '99-JJ, 88:0.28, 77:0.08, 66:0.04, ATs-AQs, A5s:0.36, KJs+, QJs, JTs:0.5, AQo',
  },
  'vsSqueeze|UTG|BB|CO|apritore': {
    raise: 'JJ+, 66:0.22, AKs, AKo',
    call: '',
  },
  'vsSqueeze|UTG|BB|HJ|apritore': {
    raise: 'QQ+, JJ:0.18, 88:0.07, 66:0.22, AKs, AKo',
    call: '',
  },
  'vsSqueeze|UTG|BB|SB|apritore': {
    raise: 'TT+, 99:0.3, 66:0.21, 55:0.03, AJs+, ATs:0.04, A5s:0.05, KJs:0.25, AKo, AQo:0.93',
    call: '',
  },
  'vsSqueeze|UTG|BTN|CO|apritore': {
    raise: 'QQ+, JJ:0.68, TT:0.06, 77:0.05, 66:0.26, 55:0.04, AKs, AKo',
    call: '',
  },
  'vsSqueeze|UTG|BTN|HJ|apritore': {
    raise: 'KK+, QQ:0.7, TT:0.11, AKs, AKo',
    call: 'QQ:0.3, JJ, TT:0.12, 99:0.03, AQs:0.77, AJs:0.27, KQs:0.23, AQo:0.16',
  },
  'vsSqueeze|UTG|CO|HJ|apritore': {
    raise: 'KK+, QQ:0.47, AKs, A5s:0.13, AKo',
    call: 'QQ:0.53, JJ, AQs:0.96, AJs:0.18, KQs:0.14',
  },
  'vsSqueeze|UTG|SB|BTN|apritore': {
    raise: 'KK+, QQ:0.87, 66:0.09, AKs, AKo',
    call: 'QQ:0.13, 99-JJ, 88:0.35, 77:0.11, 66:0.07, AJs-AQs, ATs:0.55, A5s:0.24, A4s:0.06, KQs, KJs:0.95, QJs:0.77, JTs:0.36, AQo',
  },
  'vsSqueeze|UTG|SB|CO|apritore': {
    raise: 'JJ+, 88:0.04, 77:0.03, 66:0.04, AKs, AKo',
    call: '',
  },
  'vsSqueeze|UTG|SB|HJ|apritore': {
    raise: 'KK+, QQ:0.58, AKs, AKo',
    call: 'QQ:0.42, JJ, TT:0.06, AQs, AJs:0.04, KQs:0.14',
  },
};
