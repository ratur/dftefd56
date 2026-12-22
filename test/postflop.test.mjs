// Test della strategia postflop. Uso: node test/postflop.test.mjs
import { rangeDopo } from '../src/motore/range.js';
import { comboDi } from '../src/motore/carte.js';
import {
  strategiaPostflop, restringiRange, generaSpotPostflop, texture, statisticheRange, azioniOrdinate, analizzaMano,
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
    if (s.daPagare === 0 && (!ids.includes('check') || ids.some(x => !['check', 'bet33', 'bet50', 'bet75', 'bet125', 'allin'].includes(x)))) errs.push('azioni senza puntata');
    if (s.daPagare > 0 && (!ids.includes('fold') || !ids.includes('call') || ids.some(x => !['fold', 'call', 'raise', 'allin'].includes(x)))) errs.push('azioni con puntata');
    if (st.azioni.some(a => !(a.importo >= 0) || a.importo > s.stack + Math.max(0, s.puntataVillain - s.daPagare) + 1e-9)) errs.push('importi');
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
  const vuole = { check: /check/, bet33: /piccol/, bet50: /metà piatto|media/, bet75: /grande/, bet125: /overbet/, allin: /all-in/, fold: /lascia/, call: /chiam/, raise: /rilanci/ }[top];
  if (!vuole) return 'azione sconosciuta ' + top;
  if (!vuole.test(parte)) return 'manca ' + top;
  if (top === 'bet33' && /grande|overbet/.test(parte)) return 'piccola ma dice grande';
  if (top === 'bet50' && /piccol|grande|overbet/.test(parte)) return 'media ma dice un\'altra misura';
  if ((top === 'bet75' || top === 'bet125' || top === 'allin') && /piccol/.test(parte)) return 'grande ma dice piccola';
  if (top === 'bet75' && /overbet/.test(parte)) return 'grande ma dice overbet';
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

// ---------------------------------------------------------------------------
console.log('8) Misure nuove (50%, overbet), rilanci fino a 2, stack');
{
  const { misurePuntata, azioniPossibili, MAX_RILANCI } = await import('../src/postflop/misure.js');
  const secco = texture(['Kh', '7d', '2c']), bagnato = texture(['Th', '9h', '8c', '2d']);
  controlla(misurePuntata('flop', secco).join() === '0.33,0.75', 'flop: 33% e 75%');
  controlla(misurePuntata('turn', secco).join() === '0.33,0.75,1.25', 'turn singolo secco: 33/75/125');
  controlla(misurePuntata('turn', bagnato).join() === '0.5,0.75,1.25', 'turn bagnato: 50/75/125');
  controlla(misurePuntata('river', secco, '3bet').join() === '0.5,0.75,1.25', 'river 3bet: 50/75/125');
  controlla(MAX_RILANCI === 2, 'al massimo 2 rilanci per strada');
  // nodi: SPR alto senza all-in; SPR basso con all-in; dopo 2 rilanci solo fold/call
  const ids = (x) => azioniPossibili(x).map((a) => a.id).join();
  controlla(ids({ pot: 20, stack: 85, daPagare: 0, strada: 'river', tex: secco }) === 'check,bet33,bet75,bet125', 'river SPR alto: ' + ids({ pot: 20, stack: 85, daPagare: 0, strada: 'river', tex: secco }));
  controlla(ids({ pot: 20, stack: 30, daPagare: 0, strada: 'river', tex: secco }) === 'check,bet33,bet75,bet125,allin', 'river SPR 1.5: anche l\'all-in');
  controlla(ids({ pot: 20, stack: 24, daPagare: 0, strada: 'river', tex: secco }) === 'check,bet33,bet75,allin', 'river SPR 1.2: la 125% diventa all-in');
  controlla(ids({ pot: 20, stack: 85, daPagare: 15, puntataVillain: 15, rilanci: 0, strada: 'river', tex: secco }) === 'fold,call,raise', 'contro puntata: fold, call, rilancio 3x');
  controlla(ids({ pot: 20, stack: 85, daPagare: 30, puntataVillain: 45, rilanci: 1, strada: 'river', tex: secco }).startsWith('fold,call,'), 'contro un rilancio: si può fare 3bet');
  controlla(ids({ pot: 20, stack: 50, daPagare: 90, puntataVillain: 135, rilanci: 2, strada: 'river', tex: secco }) === 'fold,call', 'dopo 2 rilanci solo fold o call');
  const r3 = azioniPossibili({ pot: 9.1, stack: 95.7, daPagare: 3.6, puntataVillain: 5.4, rilanci: 1, strada: 'flop', tex: secco }).find((a) => a.id === 'raise');
  controlla(r3 && Math.abs(r3.importo - 16.2) < 0.06 && /3bet a/.test(r3.etichetta), 'la 3bet è 3x il rilancio: ' + (r3 && r3.etichetta));

  // overbet di range al river sui board dove chi punta ha le nut
  const bbR = { ...base, board: ['Kh', '7d', '2c', '4s', '9h'], strada: 'river', pot: 20, stack: 85, ruolo: 'aggressore', inPosizione: true, rangeHero: BTN, rangeVillain: BB };
  const fr = freqRange(bbR, BTN);
  console.log('   river K7249, BTN dopo check: ' + JSON.stringify(Object.fromEntries(Object.entries(fr).map(([k, v]) => [k, f2(v)]))));
  controlla(fr.bet125 > 0.01, 'il BTN usa l\'overbet al river');
  const nut = strategiaPostflop({ ...bbR, mie: ['Kc', 'Kd'] });
  controlla((nut.freq.bet125 || 0) + (nut.freq.bet75 || 0) > 0.5, 'set top al river: punta grande o overbet ' + JSON.stringify(nut.freq));

  // aperture del river coi range (conti esatti): range polarizzato, le medie fanno check, i bluff
  // vanno sulle puntate grandi insieme al valore
  for (const [chi, sitA, R] of [['BTN dopo check', bbR, BTN], ['BB per primo', { ...bbR, ruolo: 'difensore', inPosizione: false, rangeHero: BB, rangeVillain: BTN }, BB]]) {
    const cl = { forte: { w: 0, p: 0, g: 0 }, media: { w: 0, p: 0, g: 0 }, aria: { w: 0, p: 0, g: 0 } };
    let tot = 0;
    for (const m in R) for (const c of comboDi(m, bbR.board)) {
      const st = strategiaPostflop({ ...sitA, mie: c }, { veloce: true });
      const v = analizzaMano(c, bbR.board).v;
      const k = v >= 0.6 ? 'forte' : v >= 0.3 ? 'media' : 'aria';
      cl[k].w += R[m]; cl[k].p += R[m] * (1 - st.freq.check);
      cl[k].g += R[m] * ((st.freq.bet75 || 0) + (st.freq.bet125 || 0) + (st.freq.allin || 0));
      tot += R[m];
    }
    const pf = (k) => cl[k].p / cl[k].w;
    const quotaBluffGrandi = cl.aria.g / (cl.aria.g + cl.forte.g + cl.media.g);
    console.log('   river K7249, ' + chi + ': punta forti ' + f2(pf('forte')) + ', medie ' + f2(pf('media')) + ', aria ' + f2(pf('aria')) + ', bluff nelle puntate grandi ' + f2(quotaBluffGrandi));
    controlla(pf('forte') > 0.85, chi + ': le mani forti puntano quasi sempre (' + f2(pf('forte')) + ')');
    controlla(pf('media') < 0.3, chi + ': le mani medie fanno check (' + f2(pf('media')) + ')');
    controlla(pf('aria') > 0.08 && pf('aria') < 0.5, chi + ': l\'aria bluffa a volte (' + f2(pf('aria')) + ')');
    controlla(quotaBluffGrandi > 0.15 && quotaBluffGrandi < 0.5, chi + ': le puntate grandi hanno valore e bluff (' + f2(quotaBluffGrandi) + ' di bluff)');
  }
  const coppiaBassa = strategiaPostflop({ ...bbR, mie: ['8s', '7s'] });
  controlla(coppiaBassa.freq.check > 0.9 && /showdown/.test(coppiaBassa.spiegazione), 'coppia bassa al river: check, vince allo showdown: ' + coppiaBassa.spiegazione);
  const bluffR = strategiaPostflop({ ...bbR, mie: ['6s', '5s'] });
  controlla(bluffR.freq.check < 0.5 && /bluff/.test(bluffR.spiegazione) && /polarizzato/.test(bluffR.spiegazione), 'bluff al river spiegato come range polarizzato: ' + bluffR.spiegazione);
  // senza range si usa ancora la regola di prima (niente errori)
  const senzaRange = strategiaPostflop({ ...bbR, rangeHero: undefined, rangeVillain: undefined, mie: ['6s', '5s'] }, { veloce: true });
  controlla(Math.abs(somma(senzaRange.freq) - 1) < 1e-6, 'river senza range: frequenze valide');

  // di fronte al check-raise: il range che rilancia ancora è molto forte
  const sitBTN = (mie) => ({ mie, board: ['Kh', '7d', '2c'], strada: 'flop', pot: 9.1, stack: 95.7, daPagare: 3.6, puntataVillain: 5.4, ruolo: 'aggressore', inPosizione: true,
    rangeHero: BTN, rangeVillain: BB, tipoPiatto: 'singolo', rilanci: 1, heroPos: 'BTN', villainPos: 'BB', potInizio: 5.5, stackInizio: 97.5,
    azioniStrada: [{ pos: 'BB', id: 'check', importo: 0 }, { pos: 'BTN', id: 'bet33', importo: 1.8 }, { pos: 'BB', id: 'raise', importo: 5.4 }] });
  let w = 0, rilancia = 0;
  for (const m in BTN) for (const c of comboDi(m, ['Kh', '7d', '2c'])) {
    const st = strategiaPostflop(sitBTN(c), { veloce: true });
    rilancia += ((st.freq.raise || 0) + (st.freq.allin || 0)) * BTN[m]; w += BTN[m];
  }
  const s0 = sitBTN(null);
  const eqTre = statisticheRange(restringiRange(BTN, ['Kh', '7d', '2c'], s0, 'raise'), ['Kh', '7d', '2c']).media;
  const eqTutto = statisticheRange(BTN, ['Kh', '7d', '2c']).media;
  console.log('   BTN contro check-raise: 3bet ' + f2(rilancia / w) + ', equity del range che fa 3bet ' + eqTre.toFixed(2) + ' (range intero ' + eqTutto.toFixed(2) + ')');
  controlla(rilancia / w < 0.08, 'la 3bet postflop è rara (' + f2(rilancia / w) + ')');
  controlla(eqTre > 0.8, 'il range che fa 3bet postflop è molto forte (' + eqTre.toFixed(2) + ')');
  const set = strategiaPostflop(sitBTN(['7s', '7h']));
  controlla((set.freq.raise || 0) + (set.freq.allin || 0) > 0.1 && /rilanciato/.test(set.spiegazione), 'col set si rilancia a volte: ' + JSON.stringify(set.freq));
  const aria = strategiaPostflop(sitBTN(['5s', '4s']));
  controlla(aria.freq.fold > 0.8, 'con aria contro il check-raise si lascia');
  // di fronte a una 3bet: niente più rilanci, spiegazione giusta
  const sit3 = { ...sitBTN(['Qh', 'Qd']), inPosizione: false, ruolo: 'difensore', heroPos: 'BB', villainPos: 'BTN', rangeHero: BB, rangeVillain: BTN,
    pot: 5.5 + 10.8, stack: 92.1, daPagare: 10.8, puntataVillain: 16.2, rilanci: 2,
    azioniStrada: [{ pos: 'BB', id: 'check', importo: 0 }, { pos: 'BTN', id: 'bet33', importo: 1.8 }, { pos: 'BB', id: 'raise', importo: 5.4 }, { pos: 'BTN', id: 'raise', importo: 16.2 }] };
  const st3 = strategiaPostflop(sit3);
  controlla(st3.azioni.map((a) => a.id).join() === 'fold,call' && /3bet/.test(st3.spiegazione), 'di fronte alla 3bet solo fold/call: ' + st3.spiegazione);

  // generatore: filtro rilancio e filtro stack
  const r = rngSeme(777);
  let conRil = 0;
  for (let i = 0; i < 20; i++) {
    const sp = generaSpotPostflop(r, { rilancio: true });
    if (sp.sit.daPagare > 0 && sp.sit.rilanci >= 1) conRil++;
  }
  controlla(conRil >= 15, 'il filtro rilancio dà spot di fronte a un rilancio (' + conRil + '/20)');
  for (const S of [40, 60, 150]) {
    const sp = generaSpotPostflop(r, { stack: S, strada: 'flop' });
    controlla(sp.stackIniziale === S && sp.sit.stackInizio < S && sp.sit.stackInizio > S - 30, 'stack ' + S + ': ' + sp.sit.stackInizio + 'bb a inizio flop');
  }
  const d100 = generaSpotPostflop(r, {});
  controlla(d100.stackIniziale === 100, 'senza filtro lo stack è 100');
  let allin40 = 0;
  for (let i = 0; i < 30; i++) {
    const sp = generaSpotPostflop(r, { stack: 40, tipoPiatto: '3bet' });
    if (strategiaPostflop(sp.sit, { veloce: true }).azioni.some((a) => a.id === 'allin')) allin40++;
  }
  controlla(allin40 > 10, 'con 40bb in un 3bet pot l\'all-in compare spesso (' + allin40 + '/30)');
  // tutte le strade con misure del nodo uguali a misure.js
  let fuori = 0;
  for (let i = 0; i < 150; i++) {
    const sp = generaSpotPostflop(r, { strada: ['flop', 'turn', 'river'][i % 3] });
    const atteso = azioniPossibili({ ...sp.sit, tex: texture(sp.sit.board), multi: false }).map((a) => a.id).join();
    if (strategiaPostflop(sp.sit, { veloce: true }).azioni.map((a) => a.id).join() !== atteso) fuori++;
  }
  controlla(fuori === 0, 'le azioni della strategia sono quelle di misure.js (' + fuori + ' diverse)');
}

// ---------------------------------------------------------------------------
console.log('9) Risposte al turn (tarate col solver turn+river, tools/confronta-turn.mjs)');
{
  const turno = (board, mie, quota, extra = {}) => {
    const pot = 11, p = Math.round(pot * quota * 100) / 100;
    return strategiaPostflop({ ...bbDifende(board, p, 'turn', pot), stack: 85, mie, rilanci: 0, ...extra }, { veloce: true });
  };
  const cont = (st) => 1 - st.freq.fold;
  const ril = (st) => (st.freq.raise || 0) + (st.freq.allin || 0);
  // il caso peggiore di prima: asso alto con gutshot e overcard su JTQ chiamava il 91% un 75%
  const ax = turno(['Jd', 'Th', 'Qh', '3s'], ['Ac', '5d'], 0.75);
  console.log('   A5 su JTQ3 contro 75%:', JSON.stringify(ax.freq));
  controlla(ax.freq.fold > 0.6, 'asso alto con gutshot e overcard al turn contro il 75% folda spesso');
  const aria = turno(['Kh', '7d', '2c', '9s'], ['6d', '5d'], 0.75);
  controlla(aria.freq.fold > 0.9, 'aria senza progetti al turn contro il 75% folda: ' + JSON.stringify(aria.freq));
  // set su board secco: si rilancia spesso, mai fold
  const set = turno(['Kh', '7d', '2c', '9s'], ['7h', '7s'], 0.33);
  controlla(ril(set) > 0.6 && set.freq.fold < 0.01, 'set al turn contro il 33%: rilancia spesso ' + JSON.stringify(set.freq));
  // progetto colore: semi-bluff raise contro le puntate piccole, quasi mai fold
  const fd = turno(['9h', '6h', '2c', 'Kd'], ['Th', '8h'], 0.33);
  controlla(ril(fd) > 0.3 && fd.freq.fold < 0.1, 'progetto colore al turn contro il 33%: semi-bluff raise ' + JSON.stringify(fd.freq));
  const fdG = turno(['9h', '6h', '2c', 'Kd'], ['Th', '8h'], 0.75);
  controlla(fdG.freq.fold < 0.2 && ril(fdG) < ril(fd), 'progetto colore contro il 75%: continua, rilancia meno ' + JSON.stringify(fdG.freq));
  // le nuts non foldano mai, nemmeno contro un rilancio
  const nutRil = turno(['Kh', '7d', '2c', '9s'], ['7h', '7s'], 0.33, { daPagare: 7.3, puntataVillain: 10.9, heroBet: 3.6, rilanci: 1 });
  controlla(nutRil.freq.fold < 0.01, 'set al turn contro un rilancio non folda ' + JSON.stringify(nutRil.freq));
  // difesa del range BB contro il 75% al turn: vicina a quella del solver (~0.87 x MDF), non sopra l'MDF
  const b = ['Kh', '7d', '2c', '9s'];
  let w = 0, difende = 0, rilancia = 0;
  for (const m in BB) for (const c of comboDi(m, b)) {
    const st = turno(b, c, 0.75);
    difende += cont(st) * BB[m]; rilancia += ril(st) * BB[m]; w += BB[m];
  }
  const mdf = 1 / 1.75;
  console.log('   BB contro 75% su K729: difesa ' + f2(difende / w) + ' (MDF ' + f2(mdf) + '), rilanci ' + f2(rilancia / w));
  controlla(difende / w > 0.7 * mdf && difende / w < mdf, 'difesa al turn contro il 75% fra 0.7 e 1 volte l\'MDF (' + f2(difende / w) + ')');
}

// ---------------------------------------------------------------------------
console.log('10) Aperture al turn (tarate col solver turn+river, tools/confronta-turn.mjs)');
{
  const b = ['Kh', '7d', '2c', '9s'];
  const bbApre = (mie) => ({ ...base, strada: 'turn', pot: 11, stack: 85, board: b, mie, ruolo: 'difensore', inPosizione: false, rangeHero: BB, rangeVillain: BTN, rilanci: 0 });
  const btnApre = (mie) => ({ ...base, strada: 'turn', pot: 11, stack: 85, board: b, mie, ruolo: 'aggressore', inPosizione: true, rangeHero: BTN, rangeVillain: BB, rilanci: 0 });
  // fuori posizione col range sfavorito le mani forti fanno spesso check (check-raise), ma non sempre
  const setBB = strategiaPostflop(bbApre(['7h', '7s']), { veloce: true });
  console.log('   BB set di 7 su K729, per primo:', JSON.stringify(setBB.freq), '|', setBB.spiegazione);
  controlla(setBB.freq.check > 0.3 && setBB.freq.check < 0.9, 'set del BB fuori posizione al turn: check spesso ma non sempre ' + JSON.stringify(setBB.freq));
  controlla(coerenzaSpiegazione(setBB) === true, 'spiegazione del set del BB coerente: ' + setBB.spiegazione);
  // in posizione, col range forte, le mani forti puntano quasi sempre, e a volte con l'overbet
  const setBTN = strategiaPostflop(btnApre(['7h', '7s']), { veloce: true });
  controlla(setBTN.freq.check < 0.1 && setBTN.freq.bet125 > 0.1, 'set del BTN in posizione al turn: punta quasi sempre, anche overbet ' + JSON.stringify(setBTN.freq));
  // range interi: il BTN dopo il check punta più del BB per primo; l'overbet ha anche qualche bluff
  const fBTN = freqRange(btnApre(null), BTN), fBB = freqRange(bbApre(null), BB);
  console.log('   K729 al turn: BTN dopo check punta ' + f2(1 - fBTN.check) + ' (overbet ' + f2(fBTN.bet125) + '), BB per primo punta ' + f2(1 - fBB.check));
  controlla(1 - fBTN.check > 0.45 && 1 - fBTN.check < 0.85, 'il BTN in posizione al turn punta fra il 45% e l\'85% (' + f2(1 - fBTN.check) + ')');
  controlla(1 - fBB.check < 1 - fBTN.check - 0.1, 'il BB fuori posizione punta meno del BTN');
  const ariaBTN = strategiaPostflop(btnApre(['6d', '5d']), { veloce: true });
  controlla(1 - ariaBTN.freq.check > 0.3 && (ariaBTN.freq.bet125 || 0) > 0, 'aria del BTN col range forte: bluffa spesso, a volte anche overbet ' + JSON.stringify(ariaBTN.freq));
  const ariaBB = strategiaPostflop(bbApre(['6d', '5d']), { veloce: true });
  controlla(ariaBB.freq.check > ariaBTN.freq.check + 0.2, 'aria del BB col range sfavorito: bluffa molto meno ' + JSON.stringify(ariaBB.freq));
  // spiegazioni coerenti sulle aperture del turn
  let incoerenti = 0;
  for (const m in BTN) for (const c of comboDi(m, b).slice(0, 1)) {
    for (const sit of [btnApre(c), bbApre(c)]) {
      const st = strategiaPostflop(sit, { veloce: true });
      const e = coerenzaSpiegazione(st);
      if (e !== true && ++incoerenti <= 3) console.log('   incoerente (' + e + '):', JSON.stringify(st.freq), st.spiegazione);
    }
  }
  controlla(incoerenti === 0, 'spiegazioni delle aperture al turn coerenti (' + incoerenti + ' incoerenti)');
}

console.log('\n' + passati + ' controlli passati, ' + falliti + ' falliti');
process.exit(falliti ? 1 : 0);
