// Test della strategia postflop. Uso: node test/postflop.test.mjs
import { rangeDopo } from '../src/motore/range.js';
import { comboDi } from '../src/motore/carte.js';
import {
  strategiaPostflop, restringiRange, generaSpotPostflop, texture, statisticheRange, azioniOrdinate,
} from '../src/postflop/strategia.js';

let falliti = 0, passati = 0;
function controlla(cond, msg) {
  if (cond) passati++;
  else { falliti++; console.log('  FALLITO: ' + msg); }
}
function rngSeme(seme) {
  let a = seme >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const f2 = x => (x * 100).toFixed(0) + '%';
const somma = freq => Object.values(freq).reduce((a, b) => a + b, 0);

const BTN = rangeDopo({ tipo: 'rfi', hero: 'BTN' }, 'raise');
const BB = rangeDopo({ tipo: 'vsOpen', hero: 'BB', villain: 'BTN' }, 'call');
const base = { strada: 'flop', pot: 5.5, stack: 97.5, daPagare: 0, puntataVillain: 0, tipoPiatto: 'singolo' };
const btnCbet = b => ({ ...base, board: b, ruolo: 'aggressore', inPosizione: true, rangeHero: BTN, rangeVillain: BB });
const bbDifende = (b, punt, strada = 'flop', pot = 5.5) => ({
  ...base, strada, pot, board: b, daPagare: punt, puntataVillain: punt,
  ruolo: 'difensore', inPosizione: false, rangeHero: BB, rangeVillain: BTN,
});
const rng = rngSeme(12345);

// ---------------------------------------------------------------------------
console.log('1) Casi sensati (modalità precisa)');
{
  const s = strategiaPostflop({ ...btnCbet(['Kd', '7c', '2s']), mie: ['7s', '7h'] }, { rng });
  console.log('   set di 7 su K72r, BTN IP:', JSON.stringify(s.freq), '|', s.spiegazione);
  controlla(1 - s.freq.check >= 0.6, 'set su board secco IP deve puntare spesso');
  controlla(Math.abs(somma(s.freq) - 1) < 1e-6, 'freq somma 1');
}
{
  const b = ['As', 'Kd', 'Qc', '9s', '2h'];
  const s = strategiaPostflop({ ...bbDifende(b, 15, 'river', 20), mie: ['5h', '4h'] }, { rng });
  console.log('   aria al river vs 75%:', JSON.stringify(s.freq), '|', s.spiegazione);
  controlla(s.freq.fold >= 0.92, 'aria fuori posizione contro puntata grande al river: fold quasi sempre');
}
{
  const b = ['Kh', '8h', '3c'];
  const s = strategiaPostflop({ ...bbDifende(b, 1.8), mie: ['Ah', '5h'] }, { rng });
  console.log('   nut flush draw vs 33%:', JSON.stringify(s.freq), '|', s.spiegazione);
  controlla(s.freq.fold <= 0.02, 'nut flush draw contro c-bet piccola: mai fold');
}
{
  const b = ['Kc', '7d', '2s'];
  const s = strategiaPostflop({ ...bbDifende(b, 1.8), mie: ['Kh', 'Qd'] }, { rng });
  console.log('   top pair kicker alto vs 33%:', JSON.stringify(s.freq), '|', s.spiegazione);
  controlla(s.freq.fold <= 0.05, 'top pair kicker alto contro 33% al flop: quasi mai fold');
}
{
  // caso segnalato: turn, 3bet pot, BB fuori posizione, AsQd su 9h8sAhKs
  const rTre = rangeDopo({ tipo: 'vsOpen', hero: 'BB', villain: 'BTN' }, 'raise');
  const rCall = rangeDopo({ tipo: 'vs3bet', hero: 'BTN', villain: 'BB' }, 'call');
  const sit = {
    mie: ['As', 'Qd'], board: ['9h', '8s', 'Ah', 'Ks'], strada: 'turn', pot: 20.5, stack: 90,
    daPagare: 0, puntataVillain: 0, ruolo: 'aggressore', inPosizione: false, rangeHero: rTre, rangeVillain: rCall, tipoPiatto: '3bet',
  };
  const s = strategiaPostflop(sit, { rng });
  console.log('   AQ su 98AK turn, 3bet pot:', JSON.stringify(s.freq), '|', s.spiegazione);
}

// ---------------------------------------------------------------------------
console.log('2) Frequenze del range intero del BTN contro il BB (flop, veloce)');
function freqRange(sitBase, range) {
  const tot = {}; let w = 0;
  for (const m in range) {
    for (const c of comboDi(m, sitBase.board)) {
      const s = strategiaPostflop({ ...sitBase, mie: c }, { veloce: true });
      for (const k in s.freq) tot[k] = (tot[k] || 0) + s.freq[k] * range[m];
      w += range[m];
    }
  }
  for (const k in tot) tot[k] /= w;
  return tot;
}
const boardTipo = {
  'A-K-2 arcobaleno': ['As', 'Kd', '2c'],
  'K-7-2 arcobaleno': ['Kh', '7d', '2c'],
  'Q-Q-5 accoppiato': ['Qs', 'Qd', '5c'],
  '8-4-2 basso secco': ['8d', '4c', '2h'],
  'J-8-3 monotone': ['Js', '8s', '3s'],
  'T-9-8 bicolore': ['Th', '9h', '8c'],
  '7-6-5 bicolore': ['7h', '6h', '5c'],
};
const cbet = {};
for (const [nome, b] of Object.entries(boardTipo)) {
  const f = freqRange(btnCbet(b), BTN);
  cbet[nome] = f;
  const tot = 1 - f.check;
  const dif = freqRange(bbDifende(b, 1.8), BB);
  const dif75 = freqRange(bbDifende(b, 4.1), BB);
  console.log('   ' + nome.padEnd(18) + ' c-bet ' + f2(tot).padStart(4) + ' (33%: ' + f2(f.bet33) + ', 75%: ' + f2(f.bet75) + ')' +
    ' | BB vs 33%: fold ' + f2(dif.fold) + ', raise ' + f2(dif.raise) + ' | vs 75%: fold ' + f2(dif75.fold) +
    '  [' + texture(b).descrizione + ']');
}
const ak = cbet['A-K-2 arcobaleno'], b765 = cbet['7-6-5 bicolore'];
controlla(1 - ak.check > 0.7, 'c-bet su A-K-2 secco > 70%');
controlla(ak.bet33 > ak.bet75 * 3, 'su A-K-2 la c-bet è soprattutto piccola');
controlla(1 - b765.check < 1 - ak.check - 0.15, 'su 7-6-5 bicolore c-bet più bassa che su A-K-2');
controlla(b765.bet75 / (1 - b765.check) > ak.bet75 / (1 - ak.check), 'su 7-6-5 le puntate sono più grandi');

// ---------------------------------------------------------------------------
console.log('3) restringiRange');
{
  const b = ['Jd', '9c', '4h'];
  const sit = btnCbet(b);
  const dopo75 = restringiRange(BTN, b, sit, 'bet75');
  const dopoCheck = restringiRange(BTN, b, sit, 'check');
  const m0 = statisticheRange(BTN, b).media, m75 = statisticheRange(dopo75, b).media, mc = statisticheRange(dopoCheck, b).media;
  console.log('   equity media del range BTN su J94: intero ' + m0.toFixed(3) + ', dopo bet75 ' + m75.toFixed(3) + ', dopo check ' + mc.toFixed(3));
  controlla(m75 > m0 + 0.02, 'dopo una puntata grande il range è più forte');
  controlla(mc < m0, 'dopo un check il range è più debole');
  let ok = true;
  for (const m in dopo75) if (!(dopo75[m] > 0 && dopo75[m] <= BTN[m] + 1e-9)) ok = false;
  controlla(ok, 'i pesi ristretti stanno fra 0 e il peso originale');
}

// ---------------------------------------------------------------------------
console.log('4) generaSpotPostflop: 200 spot');
{
  const r = rngSeme(777);
  const conteggi = { flop: 0, turn: 0, river: 0, aggressore: 0, difensore: 0, faccia: 0, '3bet': 0 };
  let errori = 0, incoerenti = 0;
  const t0 = performance.now();
  const spots = [];
  for (let i = 0; i < 200; i++) {
    const sp = generaSpotPostflop(r);
    spots.push(sp);
    const s = sp.sit;
    const carte = [...s.mie, ...s.board, ...(sp.manoVillain || [])];
    const nB = { flop: 3, turn: 4, river: 5 }[sp.strada];
    const errs = [];
    if (new Set(carte).size !== carte.length) errs.push('carte duplicate');
    if (s.board.length !== nB || s.strada !== sp.strada) errs.push('board/strada');
    if (!(s.pot > 0) || !(s.stack > 0)) errs.push('pot/stack');
    if (!s.rangeHero || !s.rangeVillain) errs.push('range');
    if (!sp.storia.length || typeof sp.descrizione !== 'string') errs.push('storia');
    const ordine = { SB: 0, BB: 1, UTG: 2, HJ: 3, CO: 4, BTN: 5 };
    if (s.inPosizione !== (ordine[sp.heroPos] > ordine[sp.villainPos])) errs.push('posizione');
    if (sp.heroPos === sp.villainPos) errs.push('stessa posizione');
    const st = strategiaPostflop(s, { veloce: true, rng: r });
    const ids = st.azioni.map(a => a.id);
    if (Math.abs(somma(st.freq) - 1) > 1e-6) errs.push('freq');
    if (s.daPagare === 0 && (!ids.includes('check') || ids.some(x => !['check', 'bet33', 'bet75', 'allin'].includes(x)))) errs.push('azioni senza puntata');
    if (s.daPagare > 0 && (!ids.includes('fold') || !ids.includes('call') || ids.some(x => !['fold', 'call', 'raise'].includes(x)))) errs.push('azioni con puntata');
    if (st.azioni.some(a => !(a.importo >= 0) || a.importo > s.stack + 1e-9)) errs.push('importi');
    if (errs.length) { errori++; if (errori <= 5) console.log('   spot non valido:', errs.join(', '), sp.descrizione); }
    conteggi[sp.strada]++; conteggi[s.ruolo]++; if (s.daPagare > 0) conteggi.faccia++; if (s.tipoPiatto === '3bet') conteggi['3bet']++;
    if (coerenzaSpiegazione(st) !== true) incoerenti++;
  }
  const ms = (performance.now() - t0) / 200;
  console.log('   ' + JSON.stringify(conteggi) + ' — tempo medio ' + ms.toFixed(1) + ' ms a spot');
  console.log('   esempio: ' + spots[3].descrizione);
  console.log('            ' + spots[3].storia.join(' | '));
  controlla(errori === 0, 'tutti gli spot validi (' + errori + ' non validi)');
  controlla(conteggi.turn > 0 && conteggi.river > 0 && conteggi.faccia > 0 && conteggi['3bet'] > 0, 'spot vari (turn, river, puntate da pagare, 3bet)');
  const fl = generaSpotPostflop(r, { strada: 'river', ruolo: 'difensore' });
  controlla(fl.strada === 'river' && fl.sit.ruolo === 'difensore', 'il filtro funziona');

  // 5) spiegazioni coerenti con le frequenze, anche in modalità precisa
  console.log('5) Spiegazioni coerenti con le frequenze');
  let n = 0, bad = 0;
  for (const sp of spots.slice(0, 60)) {
    const st = strategiaPostflop(sp.sit, { rng: r });
    n++;
    const esito = coerenzaSpiegazione(st);
    if (esito !== true) { bad++; if (bad <= 5) console.log('   incoerente (' + esito + '):', JSON.stringify(st.freq), st.spiegazione); }
  }
  controlla(incoerenti === 0, 'spiegazioni veloci coerenti (' + incoerenti + ' incoerenti)');
  controlla(bad === 0, 'spiegazioni precise coerenti (' + bad + '/' + n + ' incoerenti)');
}

/** La taglia/azione nominata nella spiegazione deve essere quella più frequente. */
function coerenzaSpiegazione(st) {
  const top = azioniOrdinate(st.freq)[0][0];
  const testo = st.spiegazione;
  if (/\b(e|piu|perche|puo|cosi|gia)'/i.test(testo)) return 'accenti con apostrofo';
  // la parte sulla mano, senza l'eventuale frase "spot misto"
  const mano = testo.split(' È uno spot misto')[0];
  const parte = mano.slice(mano.indexOf('Con '));
  const vuole = { check: /check/, bet33: /piccol/, bet75: /grande/, allin: /all-in/, fold: /lascia/, call: /chiam/, raise: /rilanci/ }[top];
  if (!vuole.test(parte)) return 'manca ' + top;
  if (top === 'bet33' && /grande/.test(parte)) return 'piccola ma dice grande';
  if ((top === 'bet75' || top === 'allin') && /piccol/.test(parte)) return 'grande ma dice piccola';
  if (top !== 'check' && /arrenditi|meglio check/.test(parte)) return 'dice check';
  const [, sec] = azioniOrdinate(st.freq);
  if (sec && sec[1] >= 0.2 && !testo.includes('spot misto')) return 'misto non detto';
  return true;
}

// ---------------------------------------------------------------------------
console.log('6) Tempi');
{
  const b = ['Qh', 'Jd', '4s', '9c'];
  const sit = { ...btnCbet(b), strada: 'turn', mie: ['Ac', 'Td'] };
  strategiaPostflop(sit, { veloce: true }); // riempie la cache dei range
  let t0 = performance.now();
  const N = 5000;
  const combo = [['Ac', 'Td'], ['Kh', 'Kc'], ['7s', '6s'], ['Qs', 'Ts'], ['2h', '3h']];
  for (let i = 0; i < N; i++) strategiaPostflop({ ...sit, mie: combo[i % 5] }, { veloce: true });
  const veloce = (performance.now() - t0) / N;
  t0 = performance.now();
  for (let i = 0; i < 10; i++) strategiaPostflop({ ...sit, mie: combo[i % 5] }, {});
  const precisaNoBet = (performance.now() - t0) / 10;
  const sitP = { ...bbDifende(b, 6, 'turn', 11), mie: ['Jc', 'Tc'] };
  t0 = performance.now();
  for (let i = 0; i < 10; i++) strategiaPostflop(sitP, {});
  const precisaBet = (performance.now() - t0) / 10;
  console.log('   veloce ' + veloce.toFixed(3) + ' ms | precisa senza puntata ' + precisaNoBet.toFixed(1) + ' ms | precisa contro puntata ' + precisaBet.toFixed(1) + ' ms');
  controlla(veloce < 0.2, 'veloce < 0.2 ms');
  controlla(precisaNoBet < 150 && precisaBet < 150, 'precisa < 150 ms');
}

// ---------------------------------------------------------------------------
console.log('7) Somme delle frequenze su spot casuali');
{
  const r = rngSeme(99);
  let ok = true;
  for (let i = 0; i < 300; i++) {
    const sp = generaSpotPostflop(r, { strada: ['flop', 'turn', 'river'][i % 3] });
    const st = strategiaPostflop(sp.sit, { veloce: true });
    if (Math.abs(somma(st.freq) - 1) > 1e-6 || Object.values(st.freq).some(x => x < 0)) ok = false;
  }
  controlla(ok, 'frequenze sempre >= 0 e con somma 1');
}

console.log('\n' + passati + ' controlli passati, ' + falliti + ' falliti');
process.exit(falliti ? 1 : 0);
