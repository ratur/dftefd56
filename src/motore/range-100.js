// Generato da tools/preflop/esporta.mjs: non modificare a mano (rigenera col solver).
// Range preflop 6-max a 100bb dal solver di tools/preflop (CFR, 2000 iterazioni).
// Per ogni spot: raise e call in notazione testuale, il fold è quel che resta.
// soloCall: lo spot non ha rilancio (l'avversario è già all-in).

export const STACK = 100;
export const INFO = {"iterazioni":2000,"taglie":{"open":2.5,"openSB":3,"treBetIP":7.5,"treBetOOP":10,"treBetBBvsSB":9,"quattroBetIP":22,"quattroBetOOP":24,"allIn":100,"squeezeIP":11,"squeezeSB":13,"squeezeBB":12,"quattroBetVsSqueezeIP":25,"quattroBetVsSqueezeOOP":27},"rake":{"quota":0.05,"tetto":1}};

export const SPOT = {
  'rfi|BTN|': {
    raise: '22+, A2s+, K2s+, Q3s+, J7s+, J6s:0.78, J5s:0.15, T7s+, 97s+, 86s+, 76s, 65s, A2o+, K6o+, Q9o+, J9o+',
    call: '',
  },
  'rfi|CO|': {
    raise: '33+, 22:0.42, A2s+, K5s+, Q8s+, J9s+, J8s:0.94, T9s, T8s:0.2, 98s, A4o+, KTo+, QTo+',
    call: '',
  },
  'rfi|HJ|': {
    raise: '44+, A2s+, K8s+, K7s:0.31, Q9s+, JTs, J9s:0.35, T9s, A7o+, KJo+, KTo:0.27, QJo',
    call: '',
  },
  'rfi|SB|': {
    raise: '33+, 22:0.82, A2s+, K2s+, Q5s+, J7s+, T7s+, 98s, A2o+, K6o+, Q8o+, JTo, J9o:0.91',
    call: '',
  },
  'rfi|UTG|': {
    raise: '55+, A2s+, K8s+, K7s:0.11, Q9s+, JTs, J9s:0.04, A9o+, A8o:0.32, KJo+',
    call: '',
  },
  'squeeze|BB|BTN|SB': {
    raise: '44+, A7s+, A6s:0.84, A4s-A5s, A3s:0.95, K9s+, K8s:0.09, QTs+, Q9s:0.07, JTs, J9s:0.9, T9s:0.95, ATo+, KQo, KJo:0.96',
    call: '22-33, A6s:0.16, A3s:0.05, A2s, K8s:0.91, K5s-K7s, K4s:0.32, Q9s:0.93, Q8s, Q7s:0.3, Q6s:0.05, J9s:0.1, J8s, T9s:0.05, T7s-T8s, 97s+, 87s, 86s:0.72, 76s, 75s:0.68, 65s, 54s, A4o-A9o, A3o:0.53, KJo:0.04, KTo, QTo+, JTo:0.11',
  },
  'squeeze|BB|CO|BTN': {
    raise: '77+, 66:0.8, 55:0.2, ATs+, A9s:0.66, KJs+, QJs, JTs:0.73, AQo+, AJo:0.4',
    call: '66:0.2, 55:0.8, 33-44, A9s:0.34, A7s-A8s, A6s:0.24, A5s, A4s:0.63, KTs, QTs, JTs:0.27, AJo:0.6, A9o-ATo, KQo:0.16',
  },
  'squeeze|BB|CO|SB': {
    raise: '66+, 55:0.11, ATs+, A5s:0.82, A4s:0.36, A3s:0.06, KTs+, K9s:0.94, QJs, QTs:0.94, JTs:0.36, AJo+, KQo, KJo:0.12',
    call: '55:0.89, 22-44, A6s-A9s, A5s:0.18, A4s:0.64, A3s:0.94, A2s, K9s:0.06, K8s:0.35, QTs:0.06, Q9s, JTs:0.64, J9s, J8s:0.66, T8s+, 98s, 97s:0.94, 87s, 86s:0.59, 76s, 65s, A8o-ATo, KJo:0.04',
  },
  'squeeze|BB|HJ|BTN': {
    raise: '88+, 77:0.52, 66:0.19, AJs+, ATs:0.06, KJs+, QJs:0.87, AKo, AQo:0.83',
    call: '77:0.48, 66:0.81, 44-55, ATs:0.94, A8s-A9s, A7s:0.57, A5s:0.06, KTs:0.08, QJs:0.13, JTs:0.16, AQo:0.17, ATo-AJo',
  },
  'squeeze|BB|HJ|CO': {
    raise: '99+, 77:0.05, 66:0.41, AJs+, KJs+, QJs, AKo, AQo:0.9',
    call: '88, 77:0.95, 66:0.59, 55, 44:0.5, ATs, A9s:0.21, AQo:0.1, AJo, ATo:0.69',
  },
  'squeeze|BB|HJ|SB': {
    raise: '88+, 77:0.72, 66:0.97, 55:0.2, ATs+, A9s:0.93, A5s:0.87, KQs, KJs:0.91, KTs:0.74, QJs:0.06, AQo+',
    call: '77:0.28, 66:0.03, 55:0.8, 22-44, A9s:0.07, A7s-A8s, A5s:0.1, KJs:0.09, KTs:0.26, K9s, QJs:0.94, Q9s-QTs, J9s+, T9s, T8s:0.49, 98s, 87s, 76s:0.49, ATo-AJo, KQo',
  },
  'squeeze|BB|UTG|BTN': {
    raise: '99+, 88:0.9, AQs+, AJs:0.24, ATs:0.11, KJs+, QJs, AKo, AQo:0.48',
    call: '88:0.1, 55-77, 44:0.92, AJs:0.76, ATs:0.89, A9s, AQo:0.52, ATo-AJo',
  },
  'squeeze|BB|UTG|CO': {
    raise: 'TT+, 99:0.35, 77:0.77, AQs+, KJs+, QJs:0.97, AKo, AQo:0.15',
    call: '99:0.65, 88, 77:0.23, 66, 55:0.39, ATs-AJs, AQo:0.85, AJo',
  },
  'squeeze|BB|UTG|HJ': {
    raise: 'TT+, AQs+, KQs, KJs:0.59, QJs:0.23, AKo, AQo:0.34',
    call: '66-99, 55:0.06, AJs, AQo:0.66, AJo',
  },
  'squeeze|BB|UTG|SB': {
    raise: '88+, 77:0.12, ATs+, KJs+, KTs:0.37, QJs:0.85, AQo+',
    call: '77:0.88, 33-66, 22:0.63, A9s, A8s:0.46, KTs:0.63, QJs:0.15, QTs, JTs, J9s:0.08, T9s, 98s, 87s:0.75, ATo-AJo, KQo:0.09',
  },
  'squeeze|BTN|HJ|CO': {
    raise: 'TT+, 99:0.16, 77:0.41, 66:0.87, 55:0.57, AQs+, AJs:0.82, ATs:0.06, KJs+, KTs:0.58, QTs+, JTs, AQo+, KQo:0.8',
    call: '99:0.84, 88, 77:0.59, 66:0.13, 55:0.41, AJs:0.18, ATs:0.94, A9s:0.1, AJo, ATo:0.3',
  },
  'squeeze|BTN|UTG|CO': {
    raise: 'JJ+, TT:0.93, 88:0.05, 77, 66:0.11, AQs+, ATs:0.29, KTs+, QTs+, JTs:0.6, AKo, AQo:0.8, KQo:0.47',
    call: 'TT:0.07, 99, 88:0.95, 66:0.88, AJs, ATs:0.71, AQo:0.2, AJo',
  },
  'squeeze|BTN|UTG|HJ': {
    raise: 'JJ+, TT:0.95, AQs+, ATs:0.23, KTs+, QJs, QTs:0.93, AKo, AQo:0.9, KQo:0.12',
    call: 'TT:0.05, 66-99, AJs, AQo:0.1, AJo',
  },
  'squeeze|CO|UTG|HJ': {
    raise: 'JJ+, TT:0.27, 88:0.64, 77, AQs+, KJs+, KTs:0.52, QJs, AKo, AQo:0.8, KQo:0.26',
    call: 'TT:0.73, 99, 88:0.36, AJs, AQo:0.2, AJo:0.24',
  },
  'squeeze|SB|CO|BTN': {
    raise: '77+, 66:0.09, 55:0.7, ATs+, A9s:0.4, KJs+, QJs, AQo+, AJo:0.11',
    call: '66:0.91, 55:0.3, A9s:0.6, AJo:0.89, ATo',
  },
  'squeeze|SB|HJ|BTN': {
    raise: '88+, 77:0.32, 66:0.37, AJs+, ATs:0.94, KJs+, QJs:0.17, AKo, AQo:0.85',
    call: '77:0.68, 66:0.63, 55:0.96, ATs:0.06, AQo:0.15, AJo',
  },
  'squeeze|SB|HJ|CO': {
    raise: 'TT+, 99:0.89, 88:0.05, 77:0.23, 66:0.36, AJs+, KQs, KJs:0.97, QJs:0.79, AKo, AQo:0.75',
    call: '99:0.11, 88:0.95, 77:0.76, ATs, AQo:0.25, AJo',
  },
  'squeeze|SB|UTG|BTN': {
    raise: '99+, 88:0.65, 77:0.04, AQs+, AJs:0.17, ATs:0.31, KJs+, AKo, AQo:0.66',
    call: '88:0.35, 77:0.96, 66, AJs:0.83, ATs:0.69, AQo:0.34, AJo',
  },
  'squeeze|SB|UTG|CO': {
    raise: 'TT+, 99:0.18, 77:0.8, AQs+, KQs, KJs:0.94, QJs:0.26, AKo, AQo:0.31',
    call: '99:0.82, 88, 77:0.19, AJs, AQo:0.69, AJo:0.87',
  },
  'squeeze|SB|UTG|HJ': {
    raise: 'TT+, AQs+, KQs, KJs:0.47, AKo, AQo:0.47',
    call: '99, 88:0.25, AJs, AQo:0.53',
  },
  'vs3bet|BTN|BB': {
    raise: 'JJ+, TT:0.76, 99:0.14, AKs, AQs:0.42, KQs:0.37, KJs:0.96, KTs:0.06, AKo',
    call: 'TT:0.24, 99:0.86, 22-88, AQs:0.58, A2s-AJs, KQs:0.63, KJs:0.04, KTs:0.94, K6s-K9s, Q8s+, J8s+, T8s+, 97s+, 87s, 86s:0.61, 76s, 65s, ATo-AQo, A9o:0.39, KJo+',
  },
  'vs3bet|BTN|SB': {
    raise: 'JJ+, TT:0.38, 99:0.65, AKs, KQs:0.43, KJs:0.95, AKo',
    call: 'TT:0.62, 99:0.35, 22-88, A2s-AQs, KQs:0.57, KJs:0.05, K6s-KTs, K5s:0.09, Q8s+, J8s+, T7s+, 97s+, 86s+, 76s, 65s, ATo-AQo, A9o:0.94, KJo+',
  },
  'vs3bet|CO|BB': {
    raise: 'QQ+, JJ:0.46, AKs, KJs:0.03, K9s:0.74, AKo:0.51',
    call: 'JJ:0.54, 55-TT, 44:0.26, A7s-AQs, A6s:0.38, A2s-A5s, KQs, KJs:0.97, KTs, K9s:0.26, QTs+, JTs, J9s:0.13, T9s, AKo:0.49, AJo-AQo, KQo',
  },
  'vs3bet|CO|BTN': {
    raise: 'JJ+, TT:0.7, 88:0.43, AKs, KTs:0.48, K8s:0.16, AKo, AQo:0.08',
    call: 'TT:0.3, 99, 88:0.57, 22-77, A2s-AQs, KJs+, KTs:0.52, K9s:0.97, QTs+, Q9s:0.83, JTs, J9s:0.32, T9s, T8s:0.03, 98s, AQo:0.92, ATo-AJo, A9o:0.05, KQo',
  },
  'vs3bet|CO|SB': {
    raise: 'QQ+, JJ:0.46, AKs, KTs:0.42, K9s:0.31, AKo:0.48',
    call: 'JJ:0.54, 44-TT, 33:0.23, A2s-AQs, KJs+, KTs:0.58, K9s:0.69, QTs+, Q9s:0.05, J9s+, T8s+, 98s, AKo:0.52, AJo-AQo, KQo',
  },
  'vs3bet|HJ|BB': {
    raise: 'QQ+, JJ:0.22, AKs:0.45, AJs:0.24, ATs:0.03, KTs:0.04, AKo:0.67',
    call: 'JJ:0.78, 66-TT, 55:0.4, AKs:0.55, AQs, AJs:0.76, ATs:0.97, A9s, A8s:0.37, A2s-A5s, KJs+, KTs:0.96, QJs, JTs, AKo:0.33, AQo',
  },
  'vs3bet|HJ|BTN': {
    raise: 'QQ+, JJ:0.61, AKs, KJs:0.38, KTs:0.32, AKo:0.62',
    call: 'JJ:0.39, 44-TT, A7s-AQs, A6s:0.82, A2s-A5s, KQs, KJs:0.62, KTs:0.68, QTs+, JTs, T9s, AKo:0.38, AJo-AQo, KQo:0.56',
  },
  'vs3bet|HJ|CO': {
    raise: 'QQ+, JJ:0.6, AKs, KTs:0.69, AKo:0.62',
    call: 'JJ:0.4, 44-TT, A7s-AQs, A6s:0.05, A4s-A5s, A3s:0.96, A2s:0.62, KJs+, KTs:0.31, QTs+, JTs, T9s, AKo:0.38, AJo-AQo, KQo:0.43',
  },
  'vs3bet|HJ|SB': {
    raise: 'QQ+, AKs:0.72, AJs:0.18, ATs:0.04, KTs:0.26, AKo:0.49',
    call: '55-JJ, 44:0.23, AKs:0.28, AQs, AJs:0.82, ATs:0.96, A8s-A9s, A7s:0.44, A2s-A5s, KJs+, KTs:0.74, QTs+, JTs, T9s:0.1, AKo:0.51, AQo',
  },
  'vs3bet|SB|BB': {
    raise: '88+, AQs+, AJs:0.14, KQs:0.59, AKo, AQo:0.74',
    call: '22-77, AJs:0.86, A2s-ATs, KQs:0.41, K6s-KJs, Q8s+, J8s+, T8s+, 98s, AQo:0.26, A9o-AJo, KJo+, KTo:0.14, QJo',
  },
  'vs3bet|UTG|BB': {
    raise: 'KK+, QQ:0.41, AKs, ATs:0.03, A5s:0.07, A4s:0.06, A3s:0.05, AKo:0.3',
    call: 'QQ:0.59, 88-JJ, 66-77:0.65, AJs-AQs, ATs:0.97, A5s:0.93, A4s:0.94, A3s:0.95, A2s:0.3, KJs+, QJs, AKo:0.7, AQo',
  },
  'vs3bet|UTG|BTN': {
    raise: 'KK+, QQ:0.96, JJ:0.36, AKs, AKo:0.66',
    call: 'QQ:0.04, JJ:0.64, 66-TT, 55:0.9, A8s-AQs, A7s:0.25, A2s-A5s, KJs+, KTs:0.51, QJs:0.96, JTs:0.94, AKo:0.34, AQo, AJo:0.39',
  },
  'vs3bet|UTG|CO': {
    raise: 'KK+, QQ:0.69, JJ:0.62, AKs, KTs:0.14, AKo:0.66',
    call: 'QQ:0.31, JJ:0.38, 66-TT, 55:0.95, A9s-AQs, A8s:0.57, A5s:0.95, A4s:0.7, A3s:0.45, A2s:0.1, KJs+, KTs:0.41, QJs:0.54, JTs:0.81, AKo:0.34, AQo, AJo:0.44',
  },
  'vs3bet|UTG|HJ': {
    raise: 'KK+, QQ:0.57, JJ:0.64, AKs, A5s:0.25, A4s:0.04, KTs:0.24, AKo:0.47',
    call: 'QQ:0.43, JJ:0.36, 66-TT, 55:0.71, A9s-AQs, A5s:0.74, A4s:0.46, KJs+, QJs:0.7, JTs:0.91, AKo:0.53, AQo, AJo:0.2',
  },
  'vs3bet|UTG|SB': {
    raise: 'KK+, QQ:0.31, JJ:0.04, AKs, A5s:0.1, A4s:0.05, A3s:0.04, AKo:0.22',
    call: 'QQ:0.69, JJ:0.96, 88-TT, 77:0.75, 66:0.76, 55:0.03, ATs-AQs, A5s:0.9, A3s-A4s:0.95, A2s:0.29, KJs+, QJs, JTs, AKo:0.78, AQo',
  },
  'vs4bet|BB|BTN': {
    raise: 'KK+, QQ:0.42, AKs, AQs:0.11, A5s:0.12, AKo',
    call: 'QQ:0.58, 55-JJ, AQs:0.89, ATs-AJs, A9s:0.86, A8s:0.89, A5s:0.88, KQs, KJs:0.58, QJs, AQo',
  },
  'vs4bet|BB|CO': {
    raise: 'AA, KK:0.59, AKs, AJs:0.08, AKo:0.6',
    call: 'KK:0.41, TT-QQ, 99:0.77, 66-88, AQs, AJs:0.9, ATs, KQs:0.05, AKo:0.4',
  },
  'vs4bet|BB|HJ': {
    raise: 'AA, KK:0.07, AKs, AQs:0.07, ATs-AJs, A5s, AKo:0.17',
    call: 'KK:0.93, TT-QQ, 99:0.78, 88:0.82, AQs:0.38, AKo:0.83',
  },
  'vs4bet|BB|SB': {
    raise: 'QQ+, 66:0.23, AKs, AKo',
    call: '77-JJ, 66:0.77, 22-55, A2s-AQs, K9s+, Q9s+, J8s+, T8s+, 97s+, 87s, 76s, 65s, 54s, AQo, AJo:0.45, KQo:0.73',
  },
  'vs4bet|BB|UTG': {
    raise: 'AA, TT:0.04, 99:0.03, 88:0.07, AKs:0.29, AQs:0.07, AJs, A7s-A8s, A4s-A5s',
    call: 'QQ-KK, JJ:0.96, TT:0.95, 99:0.46, 88:0.36, AKs:0.71, AKo',
  },
  'vs4bet|BTN|CO': {
    raise: 'KK+, QQ:0.38, AKs:0.68, AKo',
    call: 'QQ:0.62, TT-JJ, 66-88, 55:0.73, AKs:0.32, ATs-AQs, A4s-A5s, KJs+, QJs, QTs:0.45',
  },
  'vs4bet|BTN|HJ': {
    raise: 'AA, KK:0.66, AJs:0.15, AKo:0.79',
    call: 'KK:0.34, TT-QQ, 99:0.84, 88:0.75, 77:0.67, 66:0.56, 55:0.39, AQs+, AJs:0.84, A5s, KQs:0.22, AKo:0.21',
  },
  'vs4bet|BTN|UTG': {
    raise: 'AA, KK:0.09, AKs:0.53, AQs:0.46, AJs:0.94, ATs:0.92, A4s-A5s, AKo:0.23',
    call: 'KK:0.91, TT-QQ, 99:0.6, 88:0.65, 77:0.44, AKs:0.47, AQs:0.11, AKo:0.77',
  },
  'vs4bet|CO|HJ': {
    raise: 'AA, KK:0.82, AJs:0.12, AKo:0.88',
    call: 'KK:0.18, 99-QQ, 88:0.75, 77:0.7, 66:0.63, 55:0.29, AQs+, AJs:0.87, ATs, A5s, KQs:0.7, AKo:0.12',
  },
  'vs4bet|CO|UTG': {
    raise: 'AA, KK:0.08, AKs:0.09, AQs:0.73, AJs:0.97, A5s, AKo:0.28',
    call: 'KK:0.92, TT-QQ, 99:0.77, 88:0.51, 77:0.35, AKs:0.91, AQs:0.26, AKo:0.72',
  },
  'vs4bet|HJ|UTG': {
    raise: 'AA, KK:0.06, AKs:0.07, AQs:0.87, AJs:0.94, ATs:0.5, A9s:0.04, A5s, AKo:0.28',
    call: 'KK:0.94, TT-QQ, 99:0.54, 88:0.57, 77:0.47, AKs:0.93, AQs:0.13, AKo:0.72',
  },
  'vs4bet|SB|BTN': {
    raise: 'KK+, QQ:0.38, AKs, AQs:0.19, AKo',
    call: 'QQ:0.62, 44-JJ, AQs:0.81, A8s-AJs, A4s-A5s, KQs, KJs:0.96, QTs+, AQo',
  },
  'vs4bet|SB|CO': {
    raise: 'AA, KK:0.68, AKs, AJs:0.04, AKo:0.65',
    call: 'KK:0.32, TT-QQ, 99:0.74, 88, 77:0.91, 66:0.76, AQs, AJs:0.96, ATs, KQs:0.1, AKo:0.35',
  },
  'vs4bet|SB|HJ': {
    raise: 'AA, KK:0.07, AKs, AQs:0.06, ATs, AKo:0.15',
    call: 'KK:0.93, TT-QQ, 99:0.66, 88:0.71, 77:0.58, AQs:0.52, AKo:0.85',
  },
  'vs4bet|SB|UTG': {
    raise: 'AA, TT:0.05, 99:0.04, 88:0.09, AKs:0.04, AQs:0.06, ATs-AJs, A7s-A8s, A5s',
    call: 'QQ-KK, JJ:0.96, TT:0.93, 99:0.33, 88:0.23, AKs:0.96, AQs:0.03, AKo',
  },
  'vsOpen|BB|BTN': {
    raise: '55+, A9s+, A8s:0.8, A5s:0.81, KTs+, QTs+, J9s+, J8s:0.45, T9s, AJo+, ATo:0.57, KQo',
    call: '22-44, A8s:0.2, A6s-A7s, A5s:0.19, A2s-A4s, K2s-K9s, Q2s-Q9s, J8s:0.55, J2s-J7s, T2s-T8s, 94s+, 93s:0.26, 84s+, 74s+, 73s:0.97, 63s+, 52s+, 42s+, 32s, ATo:0.43, A2o-A9o, K4o-KJo, K3o:0.92, Q8o+, J8o+, T8o+, 98o, 87o:0.46',
  },
  'vsOpen|BB|CO': {
    raise: '77+, 66:0.65, AJs+, ATs:0.1, KQs, KJs:0.96, QTs+, JTs, AQo+, AJo:0.17, KQo:0.2',
    call: '66:0.35, 22-55, ATs:0.9, A2s-A9s, KJs:0.04, K2s-KTs, Q2s-Q9s, J5s-J9s, J4s:0.07, T6s+, 95s+, 85s+, 74s+, 63s+, 53s+, 43s, 32s:0.87, AJo:0.83, A2o-ATo, KQo:0.8, K9o-KJo, QTo+, Q9o:0.03, J9o+, T9o',
  },
  'vsOpen|BB|HJ': {
    raise: '88+, AQs+, AJs:0.09, ATs:0.14, A5s:0.03, KJs+, KTs:0.93, QJs, QTs:0.3, AKo, AQo:0.66',
    call: '22-77, AJs:0.91, ATs:0.86, A6s-A9s, A5s:0.97, A2s-A4s, KTs:0.07, K2s-K9s, QTs:0.7, Q8s-Q9s, Q7s:0.93, Q6s, Q5s:0.54, J7s+, T6s+, 96s+, 85s+, 75s+, 64s+, 53s+, 43s, AQo:0.34, A4o-AJo, A3o:0.73, KTo+, QTo+, JTo',
  },
  'vsOpen|BB|SB': {
    raise: '22+, A2s+, K9s+, K8s:0.11, Q8s+, Q6s:0.97, Q5s:0.64, J8s+, T8s+, 98s, 97s:0.84, 87s, 86s:0.31, 76s, 65s, 54s:0.87, A9o+, A8o:0.2, KQo, Q8o:0.23, J8o:0.25',
    call: 'K8s:0.89, K2s-K7s, Q7s, Q6s:0.03, Q5s:0.36, Q2s-Q4s, J2s-J7s, T2s-T7s, 97s:0.16, 92s-96s, 86s:0.69, 82s-85s, 72s-75s, 62s-64s, 54s:0.13, 52s-53s, 42s+, 32s, A8o:0.8, A2o-A7o, K2o-KJo, Q9o+, Q8o:0.77, Q6o-Q7o, Q5o:0.76, J9o+, J8o:0.75, J7o, T7o+, 97o+, 86o+, 75o+, 65o, 54o',
  },
  'vsOpen|BB|UTG': {
    raise: '99+, 88:0.33, AQs+, AJs:0.03, A7s-A8s:0.04, A5s:0.14, A4s:0.26, KJs+, KTs:0.1, QJs:0.77, AKo, AQo:0.44',
    call: '88:0.67, 22-77, AJs:0.97, A9s-ATs, A7s-A8s:0.96, A6s, A5s:0.86, A4s:0.74, A2s-A3s, KTs:0.9, K6s-K9s, K5s:0.65, QJs:0.23, Q8s-QTs, J8s+, T7s+, 97s+, 96s:0.76, 86s+, 75s+, 64s+, 54s, 53s:0.18, 43s:0.37, AQo:0.56, A7o-AJo, KJo+, KTo:0.55, QJo',
  },
  'vsOpen|BTN|CO': {
    raise: 'JJ+, TT:0.79, 88:0.72, 55-77, 44:0.58, AJs+, ATs:0.48, A6s:0.18, A5s, A4s:0.71, KQs, KJs:0.32, K9s-KTs, K8s:0.53, QTs+, Q9s:0.81, JTs, J9s:0.67, T9s:0.17, AJo+, ATo:0.24, KQo, KJo:0.5',
    call: 'TT:0.21, 99, 88:0.28, 44:0.42, 33, ATs:0.52, A7s-A9s, A6s:0.82, A4s:0.29, A2s-A3s, KJs:0.68, T9s:0.83, ATo:0.76, A9o, A8o:0.46',
  },
  'vsOpen|BTN|HJ': {
    raise: 'JJ+, TT:0.24, 99:0.67, 66-88, 55:0.04, AQs+, AJs:0.93, A5s:0.15, KQs, KJs:0.81, KTs, K9s:0.27, QJs:0.17, QTs, JTs:0.78, AQo+, AJo:0.62, KQo:0.84',
    call: 'TT:0.76, 99:0.33, 55:0.96, 33-44, AJs:0.07, A6s-ATs, A5s:0.85, A2s-A4s, KJs:0.19, QJs:0.83, JTs:0.22, AJo:0.38, ATo, A9o:0.37, KQo:0.16',
  },
  'vsOpen|BTN|UTG': {
    raise: 'QQ+, JJ:0.77, TT:0.28, 88-99, 77:0.88, AKs, AQs:0.09, AJs:0.11, ATs:0.05, A5s:0.12, A4s:0.05, KTs+, QJs:0.95, QTs:0.11, JTs:0.3, AQo+, KQo:0.49',
    call: 'JJ:0.23, TT:0.72, 77:0.12, 44-66, 33:0.4, AQs:0.91, AJs:0.89, ATs:0.95, A7s-A9s, A5s:0.88, A3s-A4s:0.95, QJs:0.05, QTs:0.89, JTs:0.7, ATo-AJo',
  },
  'vsOpen|CO|HJ': {
    raise: 'QQ+, JJ:0.69, TT:0.37, 66-99, 55:0.63, AQs+, AJs:0.55, ATs:0.14, A9s:0.24, A8s:0.64, A5s:0.58, KTs+, QJs, QTs:0.65, JTs:0.27, AQo+, AJo:0.69, KQo:0.55',
    call: 'JJ:0.31, TT:0.63, 55:0.36, AJs:0.45, ATs:0.86, A9s:0.76, A8s:0.36, AJo:0.31, ATo',
  },
  'vsOpen|CO|UTG': {
    raise: 'QQ+, JJ:0.41, TT:0.4, 77-99, AKs, AQs:0.04, AJs:0.11, A8s:0.29, A5s:0.36, KTs+, QJs, JTs:0.09, AQo+, AJo:0.12, KQo:0.22',
    call: 'JJ:0.59, TT:0.6, 66, AQs:0.96, AJs:0.89, A9s-ATs, AJo:0.88, ATo',
  },
  'vsOpen|HJ|UTG': {
    raise: 'QQ+, JJ:0.44, TT:0.43, 88-99, 77:0.81, AKs, AQs:0.04, AJs:0.11, A9s-ATs:0.51, A5s:0.06, KTs+, QJs, AKo, AQo:0.96, KQo:0.22',
    call: 'JJ:0.56, TT:0.57, 77:0.19, AQs:0.96, AJs:0.89, ATs:0.49, A9s:0.35, AQo:0.04, AJo',
  },
  'vsOpen|SB|BTN': {
    raise: '55+, 44:0.43, ATs+, A9s:0.46, A8s:0.62, A4s-A5s, KTs+, K9s:0.23, QTs+, JTs, ATo+, KQo',
    call: '44:0.57, A9s:0.54, A8s:0.38, A6s-A7s, A2s-A3s, K9s:0.77, A8o-A9o, KJo',
  },
  'vsOpen|SB|CO': {
    raise: '66+, AJs+, ATs:0.54, KTs+, QJs, QTs:0.46, JTs:0.34, AQo+, KQo:0.21',
    call: '44-55, ATs:0.46, A4s-A9s, A3s:0.52, A9o-AJo, KQo:0.79',
  },
  'vsOpen|SB|HJ': {
    raise: '88+, 77:0.1, AQs+, ATs:0.31, KTs+, QJs:0.56, AKo, AQo:0.7',
    call: '77:0.9, 55-66, 44:0.93, AJs, ATs:0.69, A8s-A9s, A7s:0.08, A5s:0.13, QJs:0.44, AQo:0.3, ATo-AJo',
  },
  'vsOpen|SB|UTG': {
    raise: '99+, 88:0.29, AQs+, AJs:0.36, ATs:0.04, A8s:0.13, A7s:0.03, A5s:0.04, KJs+, QJs:0.47, AKo, AQo:0.3',
    call: '88:0.71, 55-77, AJs:0.64, ATs:0.96, A9s, A8s:0.24, AQo:0.7, ATo-AJo',
  },
  'vsSqueeze|BTN|BB|CO|caller': {
    raise: 'QQ+, AKs',
    call: '33-JJ, 22:0.94, A7s-AQs, A6s:0.66, A2s-A5s, K9s+, K8s:0.9, Q9s+, J9s+, T8s+, 98s, 97s:0.05, 87s, AJo+, KQo',
  },
  'vsSqueeze|BTN|BB|HJ|caller': {
    raise: 'KK+',
    call: '44-QQ, 33:0.84, A9s+, A8s:0.97, A2s-A5s, KTs+, K9s:0.06, QTs+, J9s+, T9s, 98s:0.06, AQo+, AJo:0.61, KQo:0.04',
  },
  'vsSqueeze|BTN|BB|SB|apritore': {
    raise: '99+, AQs+, KQs:0.9, KJs:0.09, AKo, AQo:0.83',
    call: '22-88, A2s-AJs, KQs:0.1, KJs:0.91, K5s-KTs, K4s:0.44, K3s:0.07, Q8s+, Q7s:0.69, Q6s:0.61, J8s+, J7s:0.7, T7s+, 97s+, 86s+, 76s, 65s, AQo:0.17, A8o-AJo, A7o:0.77, A5o:0.13, KTo+, QJo, QTo:0.21, JTo:0.07',
  },
  'vsSqueeze|BTN|BB|UTG|caller': {
    raise: 'KK+',
    call: '55-QQ, 44:0.35, A9s+, A8s:0.4, A7s:0.15, A2s-A5s, KTs+, QTs+, JTs, T9s:0.85, AQo+',
  },
  'vsSqueeze|BTN|SB|CO|caller': {
    raise: 'QQ+, JJ:0.88, AKs, AKo',
    call: 'JJ:0.12, 44-TT, 33:0.88, 22:0.04, A8s-AQs, A7s:0.7, A2s-A5s, K9s+, QTs+, Q9s:0.68, J9s+, T8s+, 98s, 87s:0.37, AJo-AQo, KQo',
  },
  'vsSqueeze|BTN|SB|HJ|caller': {
    raise: 'QQ+, AKs, AKo',
    call: '44-JJ, 33:0.45, ATs-AQs, A9s:0.95, A4s-A5s, A3s:0.54, KTs+, QTs+, J9s+, T9s, AQo, AJo:0.38',
  },
  'vsSqueeze|BTN|SB|UTG|caller': {
    raise: 'KK+, AKs, AKo',
    call: '55-QQ, 44:0.29, ATs-AQs, A4s-A5s, KJs+, KTs:0.27, QTs+, JTs, AQo',
  },
  'vsSqueeze|CO|BB|BTN|apritore': {
    raise: 'KK+, QQ:0.8, AKs, KQs:0.08, KJs:0.19, KTs:0.51, AKo:0.75',
    call: 'QQ:0.2, 77-JJ, 66:0.57, ATs-AQs, A9s:0.94, KQs:0.92, KJs:0.81, KTs:0.49, QTs+, JTs, J9s:0.06, T9s, AKo:0.25, AJo-AQo, KQo:0.52',
  },
  'vsSqueeze|CO|BB|HJ|caller': {
    raise: 'KK+',
    call: '33-QQ, 22:0.97, A9s+, A8s:0.77, A7s:0.84, A6s:0.07, A2s-A5s, KTs+, QJs, QTs:0.79, JTs, T9s:0.62, AQo+',
  },
  'vsSqueeze|CO|BB|SB|apritore': {
    raise: 'JJ+, TT:0.55, AKs, KJs:0.27, AKo:0.76',
    call: 'TT:0.45, 22-99, A2s-AQs, KQs, KJs:0.73, K9s-KTs, K8s:0.85, K7s:0.23, Q9s+, J8s+, T8s+, 98s, AKo:0.24, ATo-AQo, A9o:0.29, KQo, KJo:0.96',
  },
  'vsSqueeze|CO|BB|UTG|caller': {
    raise: 'KK+',
    call: '77-QQ, 66:0.91, 55:0.63, A9s+, A8s:0.95, A7s:0.79, A6s:0.34, A2s-A5s, KJs+, KTs:0.09, QJs, QTs:0.07, JTs:0.9, AQo+',
  },
  'vsSqueeze|CO|BTN|HJ|caller': {
    raise: 'KK+, AKs, AKo',
    call: '55-QQ, 44:0.1, A9s-AQs, A8s:0.75, A7s:0.46, A5s:0.93, A3s-A4s, A2s:0.8, KJs+, AQo, AJo:0.36',
  },
  'vsSqueeze|CO|BTN|UTG|caller': {
    raise: 'KK+, AKs, AKo:0.88',
    call: '77-QQ, 66:0.66, ATs-AQs, A9s:0.4, A8s:0.11, A4s-A5s, A3s:0.92, A2s:0.03, KJs+, AKo:0.12, AQo',
  },
  'vsSqueeze|CO|SB|BTN|apritore': {
    raise: 'KK+, QQ:0.76, AKs, AJs:0.04, KJs:0.09, KTs:0.18, AKo:0.86',
    call: 'QQ:0.24, 77-JJ, 66:0.57, AQs, AJs:0.96, ATs, A9s:0.03, KQs, KJs:0.9, KTs:0.81, QTs+, JTs, T9s, AKo:0.14, AQo, AJo:0.91',
  },
  'vsSqueeze|CO|SB|HJ|caller': {
    raise: 'KK+, AKs:0.44',
    call: '33-QQ, 22:0.77, AKs:0.56, ATs-AQs, A9s:0.8, A8s:0.04, A3s-A5s, A2s:0.94, KTs+, QJs, QTs:0.91, JTs, T9s:0.82, AQo+',
  },
  'vsSqueeze|CO|SB|UTG|caller': {
    raise: 'KK+, AKs:0.07',
    call: '77-QQ, 66:0.81, AKs:0.93, ATs-AQs, A9s:0.28, A8s:0.58, A4s-A5s, A3s:0.94, A2s:0.29, KJs+, QJs, JTs:0.65, AQo+',
  },
  'vsSqueeze|HJ|BB|BTN|apritore': {
    raise: 'QQ+, JJ:0.2, AKs:0.8, KTs:0.08, AKo:0.51',
    call: 'JJ:0.8, 88-TT, 77:0.92, AKs:0.2, ATs-AQs, A5s:0.03, KJs+, KTs:0.92, QTs+, JTs, T9s, AKo:0.49, AQo',
  },
  'vsSqueeze|HJ|BB|CO|apritore': {
    raise: 'KK+, TT:0.23, AKs, AJs:0.17, ATs:0.74, KJs:0.04, AKo:0.93',
    call: 'JJ-QQ, TT:0.77, 99, 88:0.21, AQs, AJs:0.83, ATs:0.16, KQs, KJs:0.96, QJs:0.79, JTs:0.24, AKo:0.07, AQo',
  },
  'vsSqueeze|HJ|BB|SB|apritore': {
    raise: 'QQ+, JJ:0.43, AKs, KJs:0.13, KTs:0.22, AKo:0.33',
    call: 'JJ:0.57, 44-TT, A8s-AQs, A7s:0.95, A6s:0.1, A3s-A5s, A2s:0.81, KQs, KJs:0.87, KTs:0.78, K9s:0.54, QTs+, Q9s:0.49, J9s+, T9s, AKo:0.67, AJo-AQo, KQo:0.86',
  },
  'vsSqueeze|HJ|BB|UTG|caller': {
    raise: 'KK+, AKo',
    call: '55-QQ, 44:0.96, 33:0.74, 22:0.08, AJs+, ATs:0.93, A4s-A5s, A3s:0.92, KQs, QJs:0.03, AQo:0.91',
  },
  'vsSqueeze|HJ|BTN|CO|apritore': {
    raise: 'KK+, QQ:0.33, JJ:0.69, 88:0.04, AKs, AJs:0.11, AKo:0.94',
    call: 'QQ:0.67, JJ:0.31, 99-TT, 88:0.36, 77:0.17, AQs, AJs:0.88, ATs:0.47, KQs, KJs:0.26, AKo:0.06, AQo',
  },
  'vsSqueeze|HJ|BTN|UTG|caller': {
    raise: 'KK+, AKs, AKo',
    call: '66-QQ, 55:0.97, AJs-AQs, ATs:0.89, KQs, KJs:0.34, AQo',
  },
  'vsSqueeze|HJ|CO|UTG|caller': {
    raise: 'KK+, AKs, AKo',
    call: '77-QQ, AJs-AQs, ATs:0.62, KQs, AQo',
  },
  'vsSqueeze|HJ|SB|BTN|apritore': {
    raise: 'QQ+, JJ:0.29, AKs:0.52, AKo:0.57',
    call: 'JJ:0.71, 77-TT, AKs:0.48, ATs-AQs, KTs+, QTs+, JTs, T9s:0.91, AKo:0.43, AQo',
  },
  'vsSqueeze|HJ|SB|CO|apritore': {
    raise: 'KK+, TT:0.04, AKs, AJs:0.36, ATs:0.31, AKo',
    call: 'JJ-QQ, TT:0.96, 99:0.97, 88:0.38, AQs, AJs:0.63, KQs, KJs:0.95, QJs:0.38, JTs:0.12, AQo:0.93',
  },
  'vsSqueeze|HJ|SB|UTG|caller': {
    raise: 'KK+, AKs',
    call: '55-QQ, 44:0.96, 33:0.64, AJs-AQs, A5s:0.16, KQs, AKo, AQo:0.03',
  },
  'vsSqueeze|SB|BB|BTN|caller': {
    raise: 'JJ+, AKs, AQs:0.03, AKo',
    call: '44-TT, AQs:0.97, A7s-AJs, A5s, A4s:0.3, KJs+, KTs:0.24, QJs, QTs:0.11, JTs:0.1, ATo-AQo, KQo:0.54',
  },
  'vsSqueeze|SB|BB|CO|caller': {
    raise: 'QQ+, AKs',
    call: '77-JJ, 66:0.6, ATs-AQs, KQs, KJs:0.07, AQo+, AJo:0.68',
  },
  'vsSqueeze|SB|BB|HJ|caller': {
    raise: 'QQ+',
    call: '88-JJ, 77:0.04, AJs+, KQs:0.34, AKo, AQo:0.83',
  },
  'vsSqueeze|SB|BB|UTG|caller': {
    raise: 'KK+, QQ:0.96, AKs',
    call: 'QQ:0.04, 99-JJ, AQs, AKo',
  },
  'vsSqueeze|UTG|BB|BTN|apritore': {
    raise: 'KK+, QQ:0.6, TT:0.03, AKs:0.67, ATs:0.75, AKo:0.13',
    call: 'QQ:0.4, JJ, TT:0.97, 99, 88:0.8, AKs:0.33, AJs-AQs, ATs:0.25, KJs+, QJs, JTs:0.83, AKo:0.87, AQo',
  },
  'vsSqueeze|UTG|BB|CO|apritore': {
    raise: 'KK+, QQ:0.08, TT:0.15, AKs, ATs:0.07, AKo:0.15',
    call: 'QQ:0.92, JJ, TT:0.85, 99:0.9, 88:0.05, AJs-AQs, KQs, KJs:0.66, AKo:0.85, AQo:0.3',
  },
  'vsSqueeze|UTG|BB|HJ|apritore': {
    raise: 'AA, KK:0.9, AKs:0.6, AJs:0.19, A5s:0.11, AKo:0.07',
    call: 'KK:0.1, TT-QQ, AKs:0.4, AQs, AJs:0.29, KQs:0.48, AKo:0.93, AQo:0.12',
  },
  'vsSqueeze|UTG|BB|SB|apritore': {
    raise: 'QQ+, JJ:0.38, AKs:0.82, KTs:0.12, AKo:0.42',
    call: 'JJ:0.62, 55-TT, AKs:0.18, A9s-AQs, A8s:0.25, A7s:0.04, A3s-A5s, A2s:0.93, KJs+, KTs:0.87, QJs, QTs:0.95, JTs, AKo:0.58, AQo, AJo:0.97',
  },
  'vsSqueeze|UTG|BTN|CO|apritore': {
    raise: 'KK+, QQ:0.9, JJ:0.2, AKs:0.97, AJs:0.51, AKo:0.58',
    call: 'QQ:0.1, JJ:0.8, TT, 99:0.78, 88:0.34, AKs:0.03, AQs, AJs:0.47, KQs, AKo:0.42, AQo:0.94',
  },
  'vsSqueeze|UTG|BTN|HJ|apritore': {
    raise: 'KK+, QQ:0.15, JJ:0.35, AKs, AJs:0.46, AKo:0.44',
    call: 'QQ:0.85, JJ:0.65, TT, AQs, KQs:0.11, AKo:0.56',
  },
  'vsSqueeze|UTG|CO|HJ|apritore': {
    raise: 'QQ+, JJ:0.37, AKs, AKo',
    call: '',
  },
  'vsSqueeze|UTG|SB|BTN|apritore': {
    raise: 'KK+, QQ:0.44, JJ:0.07, TT:0.05, AKs:0.71, ATs:0.44, AKo:0.04',
    call: 'QQ:0.56, JJ:0.93, TT:0.95, 99, 88:0.78, AKs:0.29, AJs-AQs, ATs:0.56, KJs+, QJs, JTs, AKo:0.96, AQo',
  },
  'vsSqueeze|UTG|SB|CO|apritore': {
    raise: 'KK+, AKs:0.75, AJs:0.27',
    call: 'TT-QQ, 99:0.94, 88:0.45, AKs:0.25, AQs, AJs:0.72, KQs, AKo',
  },
  'vsSqueeze|UTG|SB|HJ|apritore': {
    raise: 'AA, KK:0.72, AKs:0.64, AJs:0.24',
    call: 'KK:0.28, JJ-QQ, TT:0.9, AKs:0.36, AQs, AJs:0.06, KQs:0.33, AKo',
  },
};
