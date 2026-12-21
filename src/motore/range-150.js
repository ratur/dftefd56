// Generato da tools/preflop/esporta.mjs: non modificare a mano (rigenera col solver).
// Range preflop 6-max a 150bb dal solver di tools/preflop (CFR, 2000 iterazioni).
// Per ogni spot: raise e call in notazione testuale, il fold è quel che resta.
// soloCall: lo spot non ha rilancio (l'avversario è già all-in).

export const STACK = 150;
export const INFO = {"iterazioni":2000,"taglie":{"open":2.5,"openSB":3,"treBetIP":8,"treBetOOP":11,"treBetBBvsSB":10,"quattroBetIP":25,"quattroBetOOP":27,"allIn":150,"squeezeIP":12,"squeezeSB":14,"squeezeBB":13,"quattroBetVsSqueezeIP":28,"quattroBetVsSqueezeOOP":30},"rake":{"quota":0.05,"tetto":1}};

export const SPOT = {
  'rfi|BTN|': {
    raise: '22+, A2s+, K2s+, Q3s+, Q2s:0.08, J6s+, J5s:0.96, T7s+, 97s+, 86s+, 76s, 65s, A2o+, K6o+, K5o:0.6, Q9o+, J9o+',
    call: '',
  },
  'rfi|CO|': {
    raise: '33+, A2s+, K5s+, Q8s+, J8s+, T9s, T8s:0.96, 98s:0.79, A4o+, KTo+, QTo+',
    call: '',
  },
  'rfi|HJ|': {
    raise: '55+, 44:0.25, A2s+, K8s+, K7s:0.73, Q9s+, J9s+, T9s:0.94, A7o+, KJo+, KTo:0.28, QJo',
    call: '',
  },
  'rfi|SB|': {
    raise: '33+, 22:0.41, A2s+, K2s+, Q5s+, Q4s:0.1, J7s+, T7s+, 98s, 97s:0.61, 87s:0.08, A2o+, K6o+, Q9o+, JTo, J9o:0.48',
    call: '',
  },
  'rfi|UTG|': {
    raise: '66+, 55:0.12, A3s+, A2s:0.59, K8s+, Q9s+, JTs, J9s:0.03, T9s:0.36, A9o+, KJo+',
    call: '',
  },
  'squeeze|BB|BTN|SB': {
    raise: '44+, 33:0.08, A7s+, A6s:0.96, A4s-A5s, A3s:0.91, A2s:0.51, K9s+, K8s:0.34, QTs+, Q9s:0.32, JTs, J9s:0.65, T9s:0.79, 98s:0.04, ATo+, A8o:0.25, KQo, KJo:0.92, KTo:0.12, QJo:0.07',
    call: '33:0.92, 22, A6s:0.04, A3s:0.09, A2s:0.49, K8s:0.66, K6s-K7s, K5s:0.95, K4s:0.59, K3s:0.34, K2s:0.08, Q9s:0.68, Q8s, Q7s:0.54, Q6s:0.44, Q5s:0.3, Q4s:0.04, J9s:0.35, J8s:0.9, J7s:0.34, T9s:0.21, T8s, T7s:0.91, 98s:0.96, 97s:0.95, 96s:0.06, 87s, 86s:0.72, 76s, 75s:0.73, 65s, 64s:0.23, 54s:0.97, A9o, A8o:0.75, A5o-A7o, A4o:0.93, A3o:0.67, A2o:0.44, KJo:0.08, KTo:0.88, QJo:0.93, QTo:0.88, JTo:0.37',
  },
  'squeeze|BB|CO|BTN': {
    raise: '77+, 66:0.18, 55:0.55, 44:0.09, ATs+, KJs+, KTs:0.5, QJs, JTs:0.1, AQo+, AJo:0.13, KQo:0.15',
    call: '66:0.82, 55:0.45, 44:0.91, 33, 22:0.15, A7s-A9s, A6s:0.51, A5s, A4s:0.93, A3s:0.11, KTs:0.5, QTs, JTs:0.9, AJo:0.87, A9o-ATo, KQo:0.48',
  },
  'squeeze|BB|CO|SB': {
    raise: '66+, 55:0.85, ATs+, A9s:0.31, A5s:0.92, A4s:0.37, A3s:0.03, KTs+, K9s:0.97, QJs, QTs:0.82, JTs:0.9, AJo+, KQo, KJo:0.07',
    call: '55:0.15, 22-44, A9s:0.69, A6s-A8s, A5s:0.08, A4s:0.63, A3s:0.97, A2s, K9s:0.03, K8s:0.46, QTs:0.18, Q9s, JTs:0.1, J9s, J8s:0.96, T8s+, 97s+, 87s, 86s:0.46, 76s, 65s:0.96, A8o-ATo, KJo:0.12',
  },
  'squeeze|BB|HJ|BTN': {
    raise: '99+, 88:0.81, 66:0.52, AJs+, ATs:0.15, KJs+, QJs:0.83, AKo, AQo:0.96',
    call: '88:0.19, 77, 66:0.48, 44-55, ATs:0.85, A8s-A9s, A7s:0.09, KTs:0.06, QJs:0.17, JTs:0.05, AQo:0.04, ATo-AJo',
  },
  'squeeze|BB|HJ|CO': {
    raise: '99+, 88:0.3, 77:0.58, 66:0.37, AQs+, AJs:0.54, KQs, KJs:0.93, QJs:0.85, AKo, AQo:0.96',
    call: '88:0.7, 77:0.42, 66:0.63, 55:0.95, 44:0.23, 33:0.07, AJs:0.46, ATs, A9s:0.38, KJs:0.07, QJs:0.14, AQo:0.04, AJo, ATo:0.56',
  },
  'squeeze|BB|HJ|SB': {
    raise: '88+, 77:0.04, 66:0.09, ATs+, A9s:0.34, A5s:0.4, KTs+, QJs, QTs:0.35, JTs:0.07, AQo+',
    call: '77:0.96, 66:0.91, 22-55, A9s:0.66, A7s-A8s, A5s:0.59, A4s:0.07, K9s, QTs:0.65, Q9s:0.96, JTs:0.93, J9s, T9s, T8s:0.35, 98s, 87s, 76s:0.23, ATo-AJo, KQo',
  },
  'squeeze|BB|UTG|BTN': {
    raise: '77+, AQs+, AJs:0.93, KJs+, KTs:0.03, QJs:0.89, AKo, AQo:0.82, AJo:0.09',
    call: '55-66, 44:0.08, AJs:0.07, ATs, A9s:0.55, A8s:0.04, QJs:0.03, AQo:0.18, AJo:0.91, ATo:0.24',
  },
  'squeeze|BB|UTG|CO': {
    raise: 'TT+, 99:0.05, 88:0.75, 77:0.05, AQs+, KJs+, QJs, AKo, AQo:0.22',
    call: '99:0.95, 88:0.25, 77:0.95, 66, ATs-AJs, AQo:0.78, AJo',
  },
  'squeeze|BB|UTG|HJ': {
    raise: 'JJ+, TT:0.74, 88:0.08, AQs+, KQs, KJs:0.55, QJs:0.59, AKo, AQo:0.42',
    call: 'TT:0.26, 99, 88:0.92, 77, 66:0.77, 55:0.29, AJs, AQo:0.58, AJo',
  },
  'squeeze|BB|UTG|SB': {
    raise: '99+, 88:0.29, AQs+, AJs:0.07, ATs:0.88, A9s:0.17, A8s:0.26, KJs+, KTs:0.78, QJs:0.92, AKo, AQo:0.83',
    call: '88:0.71, 33-77, AJs:0.93, ATs:0.12, A9s:0.82, A8s:0.11, KTs:0.22, QJs:0.08, QTs, JTs, T9s:0.93, 98s:0.83, 87s:0.24, AQo:0.17, AJo, ATo:0.75, KQo:0.04',
  },
  'squeeze|BTN|HJ|CO': {
    raise: 'TT+, 99:0.28, 77:0.44, 66:0.87, 55:0.34, AJs+, ATs:0.84, A5s:0.06, KTs+, K9s:0.04, QTs+, JTs, T9s:0.16, AQo+, AJo:0.18, KQo, KJo:0.05',
    call: '99:0.72, 88, 77:0.56, 66:0.13, 55:0.56, ATs:0.16, A9s:0.04, AJo:0.82, ATo:0.22',
  },
  'squeeze|BTN|UTG|CO': {
    raise: 'JJ+, TT:0.49, 88:0.59, 77:0.57, AQs+, AJs:0.11, ATs:0.41, KTs+, QTs+, JTs:0.96, AKo, AQo:0.92, KQo:0.87',
    call: 'TT:0.51, 99, 88:0.41, 77:0.43, 66, AJs:0.89, ATs:0.59, AQo:0.08, AJo',
  },
  'squeeze|BTN|UTG|HJ': {
    raise: 'JJ+, TT:0.12, 88:0.51, 77:0.2, 66:0.05, 55:0.16, AQs+, ATs:0.17, KTs+, QJs, QTs:0.26, AKo, AQo:0.73, KQo:0.43',
    call: 'TT:0.88, 99, 88:0.49, 77:0.79, 66:0.72, 55:0.05, AJs, AQo:0.27, AJo',
  },
  'squeeze|CO|UTG|HJ': {
    raise: 'JJ+, TT:0.05, 88:0.23, 77:0.27, AQs+, AJs:0.04, KTs+, QJs, QTs:0.05, AKo, AQo:0.64, KQo:0.53',
    call: 'TT:0.95, 99, 88:0.76, 77:0.58, AJs:0.96, AQo:0.36, AJo:0.51',
  },
  'squeeze|SB|CO|BTN': {
    raise: '88+, 77:0.86, 66:0.15, 55:0.92, 44:0.17, ATs+, A9s:0.33, KJs+, QJs, AQo+, AJo:0.5',
    call: '77:0.14, 66:0.85, 55:0.07, A9s:0.66, AJo:0.5, ATo',
  },
  'squeeze|SB|HJ|BTN': {
    raise: '99+, 88:0.84, 77:0.1, 66:0.44, AJs+, ATs:0.12, KJs+, QJs:0.41, AQo+',
    call: '88:0.16, 77:0.9, 66:0.56, 55:0.19, ATs:0.87, AJo',
  },
  'squeeze|SB|HJ|CO': {
    raise: 'TT+, 99:0.43, 88:0.03, 77:0.29, 66:0.06, AQs+, AJs:0.06, KJs+, QJs:0.37, AKo, AQo:0.64',
    call: '99:0.57, 88:0.97, 77:0.6, AJs:0.94, ATs, AQo:0.36, AJo',
  },
  'squeeze|SB|UTG|BTN': {
    raise: '77+, AJs+, KQs, KJs:0.83, QJs:0.36, AKo, AQo:0.69, AJo:0.39',
    call: 'ATs:0.56, AQo:0.31, AJo:0.59',
  },
  'squeeze|SB|UTG|CO': {
    raise: 'TT+, 88:0.53, 77:0.09, AQs+, KQs, KJs:0.89, QJs:0.05, AKo, AQo:0.37',
    call: '99, 88:0.47, 77:0.8, AJs, AQo:0.63, AJo:0.1',
  },
  'squeeze|SB|UTG|HJ': {
    raise: 'JJ+, TT:0.22, 88:0.7, AQs+, KQs, KJs:0.14, AKo, AQo:0.33',
    call: 'TT:0.78, 99, 88:0.2, AJs, AQo:0.67',
  },
  'vs3bet|BTN|BB': {
    raise: 'JJ+, TT:0.64, AKs, KQs:0.27, KJs:0.97, KTs:0.44, K9s:0.28, AKo',
    call: 'TT:0.36, 33-99, 22:0.79, A2s-AQs, KQs:0.73, KJs:0.03, KTs:0.56, K9s:0.72, K7s-K8s, K6s:0.84, Q8s+, J9s+, J8s:0.23, T8s+, 98s, 97s:0.44, 87s, 76s, ATo-AQo, KQo, KJo:0.89',
  },
  'vs3bet|BTN|SB': {
    raise: 'JJ+, TT:0.6, 99:0.81, AKs, AQs:0.5, KQs:0.95, KJs, K9s:0.04, AKo',
    call: 'TT:0.4, 99:0.19, 22-88, AQs:0.5, A2s-AJs, KQs:0.05, KTs, K9s:0.96, K7s-K8s, K6s:0.56, Q8s+, J8s+, T8s+, T7s:0.05, 97s+, 86s+, 76s, 65s, ATo-AQo, A9o:0.18, KJo+',
  },
  'vs3bet|CO|BB': {
    raise: 'QQ+, JJ:0.8, AKs, A9s:0.18, KJs:0.28, KTs:0.21, K9s:0.24, AKo:0.73',
    call: 'JJ:0.2, 66-TT, 55:0.4, ATs-AQs, A9s:0.82, A8s, A2s-A5s, KQs, KJs:0.72, KTs:0.79, QTs+, JTs, AKo:0.27, AJo-AQo, KQo:0.52',
  },
  'vs3bet|CO|BTN': {
    raise: 'JJ+, TT:0.54, 88:0.44, AKs, AQs:0.14, KTs-KJs:0.33, K9s:0.26, AKo, AJo:0.06',
    call: 'TT:0.46, 99, 88:0.56, 33-77, AQs:0.86, A2s-AJs, KQs, KTs-KJs:0.67, K9s:0.72, QTs+, JTs, T9s, 98s:0.46, AQo, AJo:0.94, ATo, KQo',
  },
  'vs3bet|CO|SB': {
    raise: 'QQ+, JJ:0.83, AKs, ATs:0.11, KTs:0.75, AKo:0.71',
    call: 'JJ:0.17, 55-TT, 44:0.5, AJs-AQs, ATs:0.89, A8s-A9s, A7s:0.37, A2s-A5s, KJs+, KTs:0.25, QTs+, JTs, J9s:0.03, T9s, AKo:0.29, AJo-AQo, KQo:0.93',
  },
  'vs3bet|HJ|BB': {
    raise: 'KK+, QQ:0.86, AKs:0.93, AJs:0.05, ATs:0.03, A5s:0.21, A4s:0.15, A3s:0.1, A2s:0.05, AKo:0.37',
    call: 'QQ:0.14, 88-JJ, 77:0.8, 66:0.79, AKs:0.07, AQs, AJs:0.95, ATs:0.97, A9s:0.94, A5s:0.79, A4s:0.85, A3s:0.89, A2s:0.23, KJs+, KTs:0.9, QJs, JTs:0.61, AKo:0.63, AQo',
  },
  'vs3bet|HJ|BTN': {
    raise: 'JJ+, 99:0.17, AKs, A9s:0.07, A8s:0.23, KJs:0.05, AKo:0.94',
    call: 'TT, 99:0.83, 55-88, 44:0.96, ATs-AQs, A9s:0.93, A8s:0.77, A7s:0.88, A3s-A5s, A2s:0.73, KQs, KJs:0.95, KTs, QJs, QTs:0.17, JTs:0.73, AKo:0.06, AJo-AQo',
  },
  'vs3bet|HJ|CO': {
    raise: 'QQ+, JJ:0.85, TT:0.22, 99:0.13, AKs, A9s:0.1, KTs:0.53, AKo:0.9',
    call: 'JJ:0.15, TT:0.78, 99:0.87, 55-88, 44:0.44, ATs-AQs, A9s:0.9, A8s, A7s:0.61, A5s, A4s:0.95, A3s:0.53, A2s:0.04, KJs+, KTs:0.43, QJs:0.19, JTs:0.28, AKo:0.1, AJo-AQo',
  },
  'vs3bet|HJ|SB': {
    raise: 'KK+, QQ:0.92, AKs:0.8, AJs:0.03, A5s:0.33, A4s:0.18, A3s:0.1, AKo:0.36',
    call: 'QQ:0.08, 66-JJ, 55:0.15, AKs:0.2, AQs, AJs:0.97, ATs, A9s:0.93, A5s:0.67, A4s:0.82, A3s:0.9, A2s:0.82, KJs+, KTs:0.96, QJs, JTs, AKo:0.64, AQo',
  },
  'vs3bet|SB|BB': {
    raise: '99+, 88:0.83, AJs+, ATs:0.12, KQs:0.32, AKo, AQo:0.48',
    call: '88:0.17, 33-77, ATs:0.88, A2s-A9s, KQs:0.68, K8s-KJs, K7s:0.28, Q9s+, Q8s:0.9, J9s+, T8s+, AQo:0.52, ATo-AJo, A9o:0.35, KQo, KJo:0.92, QJo:0.39',
  },
  'vs3bet|UTG|BB': {
    raise: 'KK+, QQ:0.05, AKs, A5s:0.15, A4s:0.34, A3s:0.06, AKo:0.11',
    call: 'QQ:0.95, 99-JJ, 88:0.89, 77:0.18, ATs-AQs, A5s:0.85, A4s:0.66, A3s:0.6, KQs, KJs:0.76, AKo:0.89, AQo',
  },
  'vs3bet|UTG|BTN': {
    raise: 'KK+, QQ:0.97, JJ:0.09, AKs, A5s:0.18, A4s:0.14, A3s:0.04, AKo:0.53',
    call: 'QQ:0.03, JJ:0.91, 55-TT, A9s-AQs, A8s:0.96, A5s:0.82, A4s:0.85, A3s:0.92, A2s:0.59, KJs+, KTs:0.14, QJs:0.3, AKo:0.47, AQo, AJo:0.36',
  },
  'vs3bet|UTG|CO': {
    raise: 'KK+, JJ-QQ:0.59, AKs, A5s:0.06, A4s:0.05, AKo:0.69',
    call: 'JJ-QQ:0.41, 66-TT, A9s-AQs, A8s:0.4, A5s:0.94, A4s:0.5, KJs+, QJs:0.05, AKo:0.31, AQo, AJo:0.38',
  },
  'vs3bet|UTG|HJ': {
    raise: 'KK+, QQ:0.61, JJ:0.63, AKs, A5s:0.37, A4s:0.29, AKo:0.46',
    call: 'QQ:0.39, JJ:0.37, 77-TT, 66:0.85, 55:0.21, ATs-AQs, A9s:0.82, A5s:0.33, A4s:0.15, KQs, KJs:0.89, AKo:0.54, AQo, AJo:0.12',
  },
  'vs3bet|UTG|SB': {
    raise: 'KK+, QQ:0.09, AKs, A5s:0.26, A4s:0.32, AKo:0.09',
    call: 'QQ:0.91, 88-JJ, 77:0.29, 66:0.32, ATs-AQs, A5s:0.74, A4s:0.43, KJs+, QJs:0.13, AKo:0.91, AQo',
  },
  'vs4bet|BB|BTN': {
    raise: 'KK+, QQ:0.09, AKs, ATs:0.04, A5s, AKo',
    call: 'QQ:0.91, 44-JJ, AJs-AQs, ATs:0.96, A9s:0.87, A8s:0.74, KQs, KJs:0.26, AQo:0.31',
  },
  'vs4bet|BB|CO': {
    raise: 'AA, KK:0.2, AKs, AJs:0.11, A5s, AKo:0.39',
    call: 'KK:0.8, TT-QQ, 99:0.83, 77-88, AQs, KQs:0.11, AKo:0.61',
  },
  'vs4bet|BB|HJ': {
    raise: 'AA, AKs:0.95, AQs:0.05, ATs-AJs, A3s-A6s',
    call: 'TT-KK, 99:0.66, 88:0.61, AKs:0.05, AQs:0.34, AKo',
  },
  'vs4bet|BB|SB': {
    raise: 'KK+, QQ:0.33, AKs, A7s:0.32, A5s:0.35, AKo',
    call: 'QQ:0.67, 22-JJ, A8s-AQs, A7s:0.68, A6s:0.92, A5s:0.65, A2s-A4s, KTs+, Q9s+, J8s+, T8s+, 98s, 97s:0.85, 87s, 76s, 65s, 54s, AQo, AJo:0.13, KQo:0.96',
  },
  'vs4bet|BB|UTG': {
    raise: 'AA, AQs:0.5, A5s',
    call: 'KK, QQ:0.8, JJ:0.69, TT:0.79, 99:0.13, AKs, AKo:0.88',
  },
  'vs4bet|BTN|CO': {
    raise: 'KK+, AKs, AJs:0.23, A5s:0.08, AKo',
    call: '66-QQ, 55:0.92, AQs, AJs:0.77, ATs, A5s:0.92, A3s-A4s, KQs, KJs:0.88, QJs, QTs:0.12',
  },
  'vs4bet|BTN|HJ': {
    raise: 'AA, KK:0.17, AKs:0.23, AJs:0.46, A5s, AKo:0.42',
    call: 'KK:0.83, 99-QQ, 88:0.58, 66-77:0.69, AKs:0.77, AQs, AJs:0.3, KQs:0.11, AKo:0.58',
  },
  'vs4bet|BTN|UTG': {
    raise: 'AA, JJ:0.03, TT:0.05, 99:0.04, 88:0.05, 77:0.04, AQs:0.03, A9s:0.03, A8s:0.04, A5s:0.96, A4s:0.97, AKo:0.04',
    call: 'QQ-KK, JJ:0.97, TT:0.95, 99:0.6, 88:0.59, 77:0.51, AKs, AKo:0.96',
  },
  'vs4bet|CO|HJ': {
    raise: 'AA, KK:0.17, AKs:0.1, A5s, AKo:0.41',
    call: 'KK:0.83, 99-QQ, 88:0.63, 77:0.59, 66:0.57, 55:0.41, AKs:0.9, AQs, KQs:0.88, AKo:0.59',
  },
  'vs4bet|CO|UTG': {
    raise: 'AA, A5s, AKo:0.11',
    call: 'TT-KK, 99:0.54, 88:0.51, 77:0.37, AKs, AKo:0.89',
  },
  'vs4bet|HJ|UTG': {
    raise: 'AA, ATs:0.95, A5s, AKo:0.07',
    call: 'TT-KK, 99:0.26, 88:0.44, 77:0.28, AQs+, AKo:0.93',
  },
  'vs4bet|SB|BTN': {
    raise: 'KK+, QQ:0.11, AKs, AQs:0.55, A5s:0.26, AKo',
    call: 'QQ:0.89, 55-JJ, 44:0.31, AQs:0.45, ATs-AJs, A9s:0.96, A8s:0.85, A7s, A5s:0.74, A3s-A4s, KQs, KJs:0.9, QJs, AQo',
  },
  'vs4bet|SB|CO': {
    raise: 'AA, KK:0.17, AKs, AJs:0.1, A5s:0.97, A4s, AKo:0.34',
    call: 'KK:0.83, TT-QQ, 99:0.95, 88:0.86, 77:0.69, 66:0.64, AQs, AJs:0.44, KQs:0.5, AKo:0.66',
  },
  'vs4bet|SB|HJ': {
    raise: 'AA, AKs:0.94, ATs-AJs, A4s-A5s',
    call: 'TT-KK, 99:0.52, 88:0.53, AKs:0.06, AQs:0.63, AKo',
  },
  'vs4bet|SB|UTG': {
    raise: 'AA, AQs:0.35, A5s',
    call: 'QQ-KK, JJ:0.8, TT:0.85, 99:0.25, AKs, AKo',
  },
  'vsOpen|BB|BTN': {
    raise: '55+, 44:0.81, ATs+, A9s:0.41, A8s:0.11, A5s:0.52, KJs+, KTs:0.37, QTs+, J9s+, J8s:0.05, T9s, T8s:0.39, AJo+, KQo:0.71',
    call: '44:0.19, 22-33, A9s:0.59, A8s:0.89, A6s-A7s, A5s:0.48, A2s-A4s, KTs:0.63, K2s-K9s, Q2s-Q9s, J8s:0.95, J2s-J7s, T8s:0.61, T2s-T7s, 94s+, 84s+, 73s+, 63s+, 52s+, 42s+, 32s, A2o-ATo, KQo:0.29, K3o-KJo, Q8o+, J8o+, T8o+, 98o',
  },
  'vsOpen|BB|CO': {
    raise: '77+, AJs+, A5s:0.32, KJs+, KTs:0.36, QJs, QTs:0.9, JTs, AQo+, AJo:0.05, KQo:0.04',
    call: '22-66, A6s-ATs, A5s:0.68, A2s-A4s, KTs:0.64, K2s-K9s, QTs:0.1, Q2s-Q9s, J5s-J9s, T6s+, 95s+, 85s+, 74s+, 63s+, 53s+, 43s, 32s:0.18, AJo:0.95, A2o-ATo, KQo:0.96, K9o-KJo, QTo+, JTo, J9o:0.11, T9o',
  },
  'vsOpen|BB|HJ': {
    raise: '99+, 88:0.86, AQs+, AJs:0.04, ATs:0.11, A6s:0.03, A5s:0.27, A4s:0.1, A3s:0.03, KJs+, KTs:0.75, QJs:0.93, QTs:0.21, AKo, AQo:0.7, KQo:0.04',
    call: '88:0.14, 22-77, AJs:0.96, ATs:0.89, A7s-A9s, A6s:0.97, A5s:0.73, A4s:0.9, A3s:0.97, A2s, KTs:0.25, K2s-K9s, QJs:0.07, QTs:0.79, Q8s-Q9s, Q7s:0.09, Q6s, Q5s:0.04, J8s+, J7s:0.53, T7s+, T6s:0.05, 96s+, 85s+, 75s+, 64s+, 53s+, 43s, AQo:0.3, A3o-AJo, KQo:0.96, KTo-KJo, QJo, QTo:0.86, JTo:0.04',
  },
  'vsOpen|BB|SB': {
    raise: '33+, 22:0.77, A8s+, A7s:0.97, A6s:0.45, A2s-A5s, KTs+, Q8s+, Q6s:0.71, J8s+, T8s+, 97s+, 86s+, 85s:0.47, 76s, 65s, 54s, ATo+, A9o:0.22, A8o:0.08, KQo, QJo:0.04, Q9o:0.16, Q8o:0.11, 98o',
    call: '22:0.23, A7s:0.03, A6s:0.55, K2s-K9s, Q7s, Q6s:0.29, Q2s-Q5s, J2s-J7s, T2s-T7s, 92s-96s, 85s:0.53, 82s-84s, 72s-75s, 62s-64s, 52s-53s, 42s+, 32s, A9o:0.78, A8o:0.92, A2o-A7o, K2o-KJo, QJo:0.96, QTo, Q9o:0.84, Q8o:0.89, Q6o-Q7o, J7o+, T7o+, 97o, 86o+, 75o+, 65o, 54o',
  },
  'vsOpen|BB|UTG': {
    raise: 'TT+, 99:0.16, AQs+, A5s:0.51, KQs:0.73, KJs, KTs:0.86, QJs:0.1, JTs:0.35, AKo, AQo:0.08',
    call: '99:0.84, 22-88, A6s-AJs, A5s:0.49, A2s-A4s, KQs:0.27, KTs:0.14, K6s-K9s, K5s:0.04, QJs:0.9, Q8s-QTs, JTs:0.65, J8s-J9s, T7s+, 97s+, 86s+, 75s+, 64s+, 54s, 43s:0.55, AQo:0.92, A8o-AJo, A7o:0.97, KJo+',
  },
  'vsOpen|BTN|CO': {
    raise: 'JJ+, TT:0.75, 99:0.27, 88:0.73, 55-77, 44:0.9, ATs+, A7s:0.2, A6s:0.24, A5s, A4s:0.78, A3s:0.42, KQs, KJs:0.05, KTs:0.94, K9s, K8s:0.22, QJs, QTs:0.66, Q9s:0.54, JTs:0.96, J9s, T9s, 98s:0.21, AJo+, ATo:0.49, KQo, KJo:0.63',
    call: 'TT:0.25, 99:0.73, 88:0.27, 44:0.1, 33, 22:0.07, A8s-A9s, A7s:0.8, A6s:0.76, A4s:0.22, A3s:0.58, A2s, KJs:0.95, KTs:0.06, QTs:0.34, JTs:0.04, ATo:0.51, A9o, A8o:0.72',
  },
  'vsOpen|BTN|HJ': {
    raise: 'JJ+, TT:0.15, 99:0.44, 77-88, 66:0.82, AQs+, AJs:0.08, A5s:0.58, KQs:0.09, K9s-KJs, QJs:0.13, QTs:0.79, JTs, T9s:0.35, AQo+, AJo:0.86, KQo:0.75',
    call: 'TT:0.85, 99:0.56, 66:0.18, 44-55, 33:0.96, AJs:0.92, A6s-ATs, A5s:0.42, A2s-A4s, KQs:0.91, QJs:0.87, QTs:0.21, AJo:0.14, ATo, A9o:0.56, KQo:0.25',
  },
  'vsOpen|BTN|UTG': {
    raise: 'QQ+, JJ:0.72, TT:0.3, 99:0.4, 88, 77:0.54, AKs, AQs:0.52, A9s:0.05, A8s:0.69, A5s:0.79, A4s:0.12, KQs:0.13, KTs-KJs, QJs:0.76, QTs, JTs:0.97, AQo+, KQo:0.5',
    call: 'JJ:0.28, TT:0.7, 99:0.6, 77:0.46, 44-66, 33:0.04, AQs:0.48, ATs-AJs, A9s:0.95, A8s:0.31, A7s:0.96, A5s:0.19, A4s:0.85, A3s:0.47, KQs:0.87, QJs:0.24, ATo-AJo',
  },
  'vsOpen|CO|HJ': {
    raise: 'JJ+, TT:0.06, 99:0.7, 88, 77:0.79, 66, 55:0.08, AKs, AQs:0.89, A8s:0.53, A5s:0.67, KQs:0.55, KTs-KJs, K9s:0.15, QJs:0.66, QTs:0.25, JTs:0.91, AQo+, AJo:0.71, KQo:0.89',
    call: 'TT:0.94, 99:0.3, 77:0.21, 55:0.75, AQs:0.11, A9s-AJs, A8s:0.47, KQs:0.45, QJs:0.34, AJo:0.29, ATo',
  },
  'vsOpen|CO|UTG': {
    raise: 'QQ+, JJ:0.33, TT:0.62, 88-99, 77:0.57, AKs, A9s:0.14, A8s:0.48, A5s:0.93, KTs+, QJs, JTs, AQo+, KQo:0.35',
    call: 'JJ:0.67, TT:0.38, 77:0.43, 66, ATs-AQs, A9s:0.86, AJo, ATo:0.82',
  },
  'vsOpen|HJ|UTG': {
    raise: 'QQ+, JJ:0.39, TT:0.89, 99:0.92, 88, 77:0.72, AKs, AQs:0.06, ATs:0.14, A9s:0.18, A5s:0.97, KTs+, QJs:0.96, JTs:0.04, AQo+, KQo:0.55',
    call: 'JJ:0.61, TT:0.11, 99:0.08, 77:0.28, AQs:0.94, AJs, ATs:0.86, AJo',
  },
  'vsOpen|SB|BTN': {
    raise: '55+, 44:0.7, A8s+, A7s:0.14, A4s-A5s, A3s:0.18, K9s+, QTs+, JTs, AJo+, ATo:0.87, KQo',
    call: '44:0.3, A7s:0.86, A6s, A3s:0.82, A2s, ATo:0.13, A8o-A9o, KJo',
  },
  'vsOpen|SB|CO': {
    raise: '77+, 66:0.28, AJs+, A5s:0.35, A4s:0.04, KTs+, QJs, JTs:0.13, AQo+, AJo:0.17, KQo:0.09',
    call: '66:0.72, 44-55, A6s-ATs, A5s:0.64, A4s:0.96, A3s:0.38, AJo:0.83, A9o-ATo, KQo:0.91',
  },
  'vsOpen|SB|HJ': {
    raise: '88+, AQs+, AJs:0.04, ATs:0.4, A5s:0.11, A4s:0.03, KTs+, QJs:0.33, AKo, AQo:0.74',
    call: '55-77, 44:0.85, AJs:0.96, ATs:0.6, A8s-A9s, A7s:0.39, A5s:0.47, QJs:0.65, AQo:0.26, ATo-AJo',
  },
  'vsOpen|SB|UTG': {
    raise: '99+, AQs+, A5s:0.65, KJs+, QJs:0.31, AKo, AQo:0.36',
    call: '55-88, A9s-AJs, AQo:0.64, ATo-AJo',
  },
  'vsSqueeze|BTN|BB|CO|caller': {
    raise: 'KK+',
    call: '44-QQ, 33:0.92, 22:0.03, A7s+, A6s:0.69, A2s-A5s, K9s+, QTs+, Q9s:0.57, J9s+, T9s, T8s:0.82, 98s, 87s:0.16, AJo+, KQo',
  },
  'vsSqueeze|BTN|BB|HJ|caller': {
    raise: 'KK+, AKs, AKo',
    call: '55-QQ, 44:0.97, 33:0.2, ATs-AQs, A9s:0.96, A8s:0.03, A3s-A5s, A2s:0.6, KTs+, QTs+, JTs, T9s, AQo',
  },
  'vsSqueeze|BTN|BB|SB|apritore': {
    raise: 'TT+, 99:0.93, AQs+, AJs:0.24, KQs:0.51, KJs:0.16, KTs:0.31, AQo+, KTo:0.06',
    call: '99:0.07, 22-88, AJs:0.76, A2s-ATs, KQs:0.49, KJs:0.84, KTs:0.69, K5s-K9s, K4s:0.5, K3s:0.15, Q8s+, Q7s:0.49, Q6s:0.35, J8s+, J7s:0.57, T7s+, 97s+, 86s+, 76s, 65s, A8o-AJo, A7o:0.86, A6o:0.22, A5o:0.42, KJo+, KTo:0.92, QJo, QTo:0.04',
  },
  'vsSqueeze|BTN|BB|UTG|caller': {
    raise: 'QQ+',
    call: '66-JJ, 55:0.56, A9s+, A8s:0.49, A3s-A5s, A2s:0.81, KTs+, QTs+, JTs, J9s:0.39, T9s, AQo+',
  },
  'vsSqueeze|BTN|SB|CO|caller': {
    raise: 'QQ+, AKs:0.96',
    call: '55-JJ, 44:0.95, 33:0.79, 22:0.07, AKs:0.04, A8s-AQs, A7s:0.47, A5s:0.96, A3s-A4s, A2s:0.61, KTs+, K9s:0.96, QTs+, Q9s:0.38, J9s+, T9s, T8s:0.83, 98s, 87s:0.4, AJo+, KQo:0.88',
  },
  'vsSqueeze|BTN|SB|HJ|caller': {
    raise: 'QQ+, AKs, AKo:0.73',
    call: '55-JJ, 44:0.76, 33:0.1, ATs-AQs, A9s:0.27, A5s:0.96, A4s:0.64, A3s:0.06, KTs+, QTs+, JTs, J9s:0.2, T9s, 98s:0.04, AKo:0.27, AQo',
  },
  'vsSqueeze|BTN|SB|UTG|caller': {
    raise: 'KK+',
    call: '77-QQ, 66:0.95, 55:0.27, ATs+, A9s:0.41, A5s, A4s:0.33, KTs+, QTs+, JTs, T9s, AQo+',
  },
  'vsSqueeze|CO|BB|BTN|apritore': {
    raise: 'QQ+, JJ:0.14, AKs, ATs-AJs:0.08, KJs:0.05, KTs:0.9, AKo:0.92',
    call: 'JJ:0.86, 88-TT, 77:0.94, 66:0.1, AQs, ATs-AJs:0.92, A9s:0.31, KQs, KJs:0.95, KTs:0.1, QJs, QTs:0.93, JTs, T9s:0.45, AKo:0.08, AQo, AJo:0.53',
  },
  'vsSqueeze|CO|BB|HJ|caller': {
    raise: 'KK+, AKs, AKo',
    call: '55-QQ, 44:0.73, 33:0.26, A9s-AQs, A8s:0.26, A3s-A5s, A2s:0.5, KTs+, QTs+, JTs, T9s, AQo',
  },
  'vsSqueeze|CO|BB|SB|apritore': {
    raise: 'JJ+, AKs, KJs:0.58, KTs:0.08, K9s:0.56, AKo:0.97',
    call: '33-TT, A2s-AQs, KQs, KJs:0.42, KTs:0.92, K9s:0.44, K8s:0.39, Q9s+, J9s+, J8s:0.1, T8s+, 98s, AKo:0.03, ATo-AQo, KQo, KJo:0.28',
  },
  'vsSqueeze|CO|BB|UTG|caller': {
    raise: 'KK+',
    call: '88-QQ, 77:0.76, 66:0.69, 55:0.09, A9s+, A2s-A5s, KJs+, QJs, AQo+',
  },
  'vsSqueeze|CO|BTN|HJ|caller': {
    raise: 'KK+, QQ:0.7, AKs, AKo',
    call: 'QQ:0.3, 66-JJ, 55:0.43, ATs-AQs, A9s:0.05, A5s:0.63, A4s:0.23, KQs, KJs:0.88, AQo, AJo:0.29',
  },
  'vsSqueeze|CO|BTN|UTG|caller': {
    raise: 'KK+, AKs',
    call: '77-QQ, 66:0.36, ATs-AQs, A9s:0.17, A5s:0.9, A4s:0.86, A3s:0.65, A2s:0.11, KQs, AQo+',
  },
  'vsSqueeze|CO|SB|BTN|apritore': {
    raise: 'QQ+, JJ:0.08, TT:0.04, AKs, AQs:0.04, AJs:0.24, ATs:0.36, KQs:0.08, KJs:0.18, KTs:0.23, AKo:0.87',
    call: 'JJ:0.92, TT:0.96, 88-99, 77:0.89, 66:0.3, AQs:0.96, AJs:0.76, ATs:0.57, A9s:0.3, A8s:0.05, A5s:0.05, KQs:0.91, KJs:0.78, KTs:0.5, QJs:0.89, QTs:0.55, JTs:0.85, T9s:0.35, AKo:0.13, AQo, AJo:0.33, KQo:0.03',
  },
  'vsSqueeze|CO|SB|HJ|caller': {
    raise: 'KK+, AKo:0.1',
    call: '44-QQ, 33:0.4, ATs+, A4s-A5s, A3s:0.89, A2s:0.07, KJs+, QJs:0.23, JTs:0.12, AKo:0.9, AQo',
  },
  'vsSqueeze|CO|SB|UTG|caller': {
    raise: 'KK+',
    call: '88-QQ, 77:0.92, 66:0.43, 55:0.13, AJs+, ATs:0.97, A5s:0.56, A4s:0.09, KQs, KJs:0.7, QJs:0.09, JTs:0.04, AKo, AQo:0.95',
  },
  'vsSqueeze|HJ|BB|BTN|apritore': {
    raise: 'KK+, QQ:0.42, JJ:0.33, TT:0.05, AKs:0.8, AJs:0.12, ATs:0.64, KTs:0.08, AKo:0.23',
    call: 'QQ:0.58, JJ:0.67, TT:0.95, 88-99, 77:0.3, AKs:0.2, AQs, AJs:0.88, ATs:0.35, KJs+, KTs:0.21, QJs:0.97, JTs:0.84, AKo:0.77, AQo',
  },
  'vsSqueeze|HJ|BB|CO|apritore': {
    raise: 'JJ+, AKs, AKo',
    call: '',
  },
  'vsSqueeze|HJ|BB|SB|apritore': {
    raise: 'QQ+, JJ:0.72, AKs, A9s:0.07, KTs:0.33, AKo:0.6',
    call: 'JJ:0.28, 44-TT, ATs-AQs, A9s:0.93, A8s, A7s:0.72, A6s:0.31, A2s-A5s, KJs+, KTs:0.67, QJs, QTs:0.97, JTs, T9s:0.84, AKo:0.4, AJo-AQo, KQo:0.12',
  },
  'vsSqueeze|HJ|BB|UTG|caller': {
    raise: 'KK+',
    call: '44-QQ, 33:0.88, 22:0.5, AJs+, ATs:0.23, A4s-A5s, A3s:0.3, KQs, KJs:0.14, AKo, AQo:0.92',
  },
  'vsSqueeze|HJ|BTN|CO|apritore': {
    raise: 'KK+, QQ:0.88, JJ:0.46, TT:0.13, AKs, AQs:0.3, AKo:0.67',
    call: 'QQ:0.12, JJ:0.53, TT:0.83, 99:0.52, 88:0.28, 77:0.1, AQs:0.68, AJs:0.58, ATs:0.36, KQs:0.53, KJs:0.15, AKo:0.33, AQo:0.59, AJo:0.05',
  },
  'vsSqueeze|HJ|BTN|UTG|caller': {
    raise: 'KK+, AKs:0.31',
    call: '88-QQ, 77:0.95, 66:0.75, AKs:0.69, AJs-AQs, ATs:0.28, KQs, AQo+',
  },
  'vsSqueeze|HJ|CO|UTG|caller': {
    raise: 'KK+, AKs, AKo',
    call: '77-QQ, 66:0.21, AJs-AQs, ATs:0.11, KQs, AQo',
  },
  'vsSqueeze|HJ|SB|BTN|apritore': {
    raise: 'KK+, QQ:0.31, JJ:0.24, TT:0.26, AKs:0.8, AJs:0.2, ATs:0.13, KJs:0.18, AKo:0.21',
    call: 'QQ:0.69, JJ:0.76, TT:0.73, 99, 88:0.79, 77:0.44, 66:0.08, AKs:0.2, AQs, AJs:0.76, ATs:0.47, A9s:0.04, KQs, KJs:0.72, KTs:0.37, QJs:0.6, QTs:0.28, JTs:0.64, AKo:0.79, AQo:0.92',
  },
  'vsSqueeze|HJ|SB|CO|apritore': {
    raise: 'KK+, AKs:0.97, AJs:0.15, ATs:0.23',
    call: 'TT-QQ, 99:0.64, AKs:0.03, AQs, AJs:0.84, KQs, KJs:0.63, AKo, AQo:0.58',
  },
  'vsSqueeze|HJ|SB|UTG|caller': {
    raise: 'AA, KK:0.75, AKs, AKo',
    call: 'KK:0.25, 88-QQ, 77:0.77, 66:0.81, 55:0.69, 44:0.27, 33:0.19, 22:0.12, AQs, AJs:0.78, KQs:0.74',
  },
  'vsSqueeze|SB|BB|BTN|caller': {
    raise: 'JJ+, AKs, AKo',
    call: '55-TT, 44:0.16, A8s-AQs, A7s:0.37, A5s:0.57, A4s:0.07, KJs+, KTs:0.12, QJs:0.37, ATo-AQo, KQo:0.1',
  },
  'vsSqueeze|SB|BB|CO|caller': {
    raise: 'QQ+, AKs, AKo',
    call: '77-JJ, 66:0.16, ATs-AQs, KQs, AQo',
  },
  'vsSqueeze|SB|BB|HJ|caller': {
    raise: 'QQ+, AKs:0.14',
    call: '99-JJ, AKs:0.86, AQs, AJs:0.32, AKo',
  },
  'vsSqueeze|SB|BB|UTG|caller': {
    raise: 'KK+, AKs',
    call: 'TT-QQ, 99:0.04, AQs, AKo',
  },
  'vsSqueeze|UTG|BB|BTN|apritore': {
    raise: 'JJ+, TT:0.05, AKs, AKo',
    call: '',
  },
  'vsSqueeze|UTG|BB|CO|apritore': {
    raise: 'AA, KK:0.97, AKs, AJs:0.26, ATs:0.06, AKo:0.1',
    call: 'KK:0.03, TT-QQ, 99:0.5, AQs, AJs:0.41, KQs:0.94, AKo:0.9',
  },
  'vsSqueeze|UTG|BB|HJ|apritore': {
    raise: 'AA, KK:0.79, AKs:0.61, AJs:0.13, A5s:0.05, AKo:0.19',
    call: 'KK:0.21, JJ-QQ, TT:0.71, 99:0.18, 88:0.04, AKs:0.39, AQs, AJs:0.11, KQs:0.39, AKo:0.81',
  },
  'vsSqueeze|UTG|BB|SB|apritore': {
    raise: 'KK+, QQ:0.91, JJ:0.23, AKs:0.96, A5s:0.06, A3s:0.03, KTs:0.35, AKo:0.37',
    call: 'QQ:0.09, JJ:0.77, 55-TT, AKs:0.04, ATs-AQs, A9s:0.62, A8s:0.27, A7s:0.17, A6s:0.04, A5s:0.93, A4s:0.95, A3s:0.87, A2s:0.64, KJs+, KTs:0.44, QJs:0.96, JTs:0.59, AKo:0.63, AQo, AJo:0.28',
  },
  'vsSqueeze|UTG|BTN|CO|apritore': {
    raise: 'KK+, QQ:0.5, JJ:0.52, TT:0.27, AKs, AQs:0.13, AJs:0.14, AKo:0.29',
    call: 'QQ:0.5, JJ:0.48, TT:0.66, 99:0.43, 88:0.19, AQs:0.86, AJs:0.44, ATs:0.06, KQs:0.44, AKo:0.71, AQo:0.56',
  },
  'vsSqueeze|UTG|BTN|HJ|apritore': {
    raise: 'KK+, QQ:0.16, JJ:0.36, TT:0.16, 99:0.07, AKs:0.59, AKo:0.38',
    call: 'QQ:0.84, JJ:0.64, TT:0.51, 99:0.18, AKs:0.41, AQs:0.95, AJs:0.24, KQs:0.14, AKo:0.62, AQo:0.12',
  },
  'vsSqueeze|UTG|CO|HJ|apritore': {
    raise: 'KK+, JJ:0.09, TT:0.13, 99:0.2, AKs:0.86, AJs:0.27, AKo:0.1',
    call: 'QQ, JJ:0.91, TT:0.49, AKs:0.14, AQs, AJs:0.13, AKo:0.9',
  },
  'vsSqueeze|UTG|SB|BTN|apritore': {
    raise: 'JJ+, TT:0.08, AKs, AQs:0.04, AKo',
    call: '',
  },
  'vsSqueeze|UTG|SB|CO|apritore': {
    raise: 'AA, KK:0.91, AKs:0.83, AJs:0.43',
    call: 'KK:0.09, TT-QQ, 99:0.56, AKs:0.17, AQs, AJs:0.09, KQs:0.75, AKo',
  },
  'vsSqueeze|UTG|SB|HJ|apritore': {
    raise: 'AA, KK:0.68, AKs:0.06, AQs:0.03, AJs:0.07, AKo:0.25',
    call: 'KK:0.32, JJ-QQ, TT:0.55, 99:0.28, AKs:0.94, AQs:0.79, AJs:0.07, KQs:0.07, AKo:0.74',
  },
};
