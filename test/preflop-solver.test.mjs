// Test dei range preflop del solver (tools/preflop), per ogni profondità di stack:
//   node test/preflop-solver.test.mjs
import {
  STACK_DISPONIBILI, spotValidi, strategia, rangeDopo, rangeArrivo, percentuale, datiGrezzi,
  descriviSpot, nomeAzione, tagliaRilancio, tagliaAvversario, fonte, MANUALI_100, taglie, chiaveBase,
} from '../src/motore/range.js';
import { RFI as RFI_MANO } from '../src/motore/range-manuali.js';
import { TUTTE_LE_MANI, numeroCombo } from '../src/motore/carte.js';

let ok = 0, ko = 0;
function verifica(cond, descr) {
  if (cond) ok++;
  else { ko++; console.log('  FALLITO: ' + descr); }
}
function sezione(t) { console.log('\n== ' + t); }
const pct = (s, az) => percentuale(rangeDopo(s, az));
const nome = (s) => JSON.stringify(s);

sezione('Stack disponibili e API');
verifica(JSON.stringify(STACK_DISPONIBILI) === '[40,60,100,150]', 'STACK_DISPONIBILI = [40, 60, 100, 150]');
verifica(spotValidi().every((s) => s.stack === undefined), 'a 100bb gli spot non hanno il campo stack');
verifica(spotValidi(40).every((s) => s.stack === 40), 'a 40bb gli spot hanno stack: 40');
verifica(strategia({ tipo: 'rfi', hero: 'CO' }) === strategia({ tipo: 'rfi', hero: 'CO', stack: 100 }), 'stack 100 esplicito = default');
verifica(strategia({ tipo: 'rfi', hero: 'CO' }) !== strategia({ tipo: 'rfi', hero: 'CO', stack: 40 }), 'stack diverso = strategia diversa');
{
  let errore = false;
  try { strategia({ tipo: 'rfi', hero: 'CO', stack: 77 }); } catch { errore = true; }
  verifica(errore, 'stack non disponibile = errore');
}
verifica(Object.keys(RFI_MANO).length === 5, 'i range scritti a mano restano in range-manuali.js');

for (const S of STACK_DISPONIBILI) {
  sezione(`Stack ${S}bb`);
  const spots = spotValidi(S);
  const T = taglie(S);
  verifica(spots.length === 110, `110 spot (avuto ${spots.length})`);
  let somme = true, aa = true, sette = true, fuori = [], mancanti = [];
  for (const s of spots) {
    const f0 = fonte(s);
    if (!f0) mancanti.push(nome(s));
    verifica(f0 === 'solver' || (S === 100 && f0 === 'manuale' && MANUALI_100.has(chiaveBase(s))), 'fonte: solver (o a mano se in MANUALI_100) ' + nome(s));
    const g = datiGrezzi(s);
    const st = strategia(s);
    for (const m of TUTTE_LE_MANI) {
      const f = st.freq[m];
      const tot = f.fold + f.call + f.raise;
      if (Math.abs(tot - 1) > 1e-6 || f.fold < 0 || f.call < 0 || f.raise < 0) somme = false;
      if ((g.raise[m] || 0) + (g.call[m] || 0) > 1 + 1e-9) somme = false;
    }
    if (st.freq.AA.fold !== 0) aa = false, console.log('    AA folda in ' + nome(s));
    if (s.hero !== 'BB' && s.tipo !== 'vsSqueeze' && st.freq['72o'].fold !== 1) sette = false, console.log('    72o non folda in ' + nome(s));
    // nessuna mano fuori dal range di arrivo nei sotto-alberi
    if (s.tipo === 'vs3bet' || s.tipo === 'vs4bet' || (s.tipo === 'vsSqueeze' && s.ruolo === 'apritore')) {
      const arrivo = rangeArrivo(s);
      const extra = TUTTE_LE_MANI.filter((m) => st.freq[m].fold < 1 && !(arrivo[m] > 0));
      if (extra.length) fuori.push(nome(s) + ': ' + extra.join(' '));
    }
    // azioni: rfi fold/raise; contro un all-in solo fold/call
    if (s.tipo === 'rfi') verifica(st.azioni.join() === 'fold,raise', 'rfi senza call');
    else if (tagliaAvversario(s) >= T.allIn) {
      verifica(st.azioni.join() === 'fold,call' && TUTTE_LE_MANI.every((m) => st.freq[m].raise === 0), 'contro l\'all-in solo fold/call: ' + nome(s));
    } else verifica(st.azioni.join() === 'fold,call,raise', 'azioni fold/call/raise: ' + nome(s));
    verifica(tagliaRilancio(s) <= T.allIn, 'rilancio entro lo stack: ' + nome(s));
    const d = descriviSpot(s);
    verifica(typeof d === 'string' && d.length > 10 && (S === 100) === !d.includes('stack'), 'descrizione: ' + d);
    for (const a of st.azioni) verifica(typeof nomeAzione(s, a) === 'string', 'nomeAzione ' + a);
  }
  verifica(!mancanti.length, 'dati per tutti gli spot' + (mancanti.length ? ': ' + mancanti.join(', ') : ''));
  verifica(somme, 'frequenze che sommano a 1 (e dati grezzi entro 1)');
  verifica(aa, 'AA non folda mai');
  verifica(sette, '72o folda sempre fuori dal BB (tranne contro squeeze)');
  verifica(!fuori.length, 'nessuna mano fuori dal range di arrivo' + (fuori.length ? ': ' + fuori.join(' | ') : ''));

  // aperture: più strette prima, più larghe dopo
  const rfi = ['UTG', 'HJ', 'CO', 'BTN'].map((h) => pct({ tipo: 'rfi', hero: h, stack: S }, 'raise'));
  const sb = pct({ tipo: 'rfi', hero: 'SB', stack: S }, 'raise');
  console.log('  RFI: ' + ['UTG', 'HJ', 'CO', 'BTN'].map((h, i) => h + ' ' + rfi[i].toFixed(1)).join(', ') + ', SB ' + sb.toFixed(1));
  verifica(rfi.every((x, i) => i === 0 || x > rfi[i - 1] + 2), 'RFI cresce da UTG al BTN');
  verifica(rfi[0] >= 10 && rfi[0] <= 25 && rfi[3] >= 30 && rfi[3] <= 60, 'RFI UTG 10-25%, BTN 30-60%');
  for (const [a, b] of [['UTG', 'HJ'], ['HJ', 'CO'], ['CO', 'BTN']]) {
    const fa = strategia({ tipo: 'rfi', hero: a, stack: S }).freq, fb = strategia({ tipo: 'rfi', hero: b, stack: S }).freq;
    const rotte = TUTTE_LE_MANI.filter((m) => fb[m].raise < fa[m].raise - 0.25);
    verifica(rotte.length <= 3, `monotonia ${a} -> ${b} (al massimo 3 mani più aperte da ${a} di oltre il 25%: ${rotte.join(' ')})`);
  }
  // premium
  for (const h of ['UTG', 'HJ', 'CO', 'BTN', 'SB']) {
    const f = strategia({ tipo: 'rfi', hero: h, stack: S }).freq;
    verifica(f.AA.raise === 1 && f.KK.raise === 1 && f.AKs.raise === 1, 'AA, KK, AKs aprono sempre da ' + h);
  }
  // difesa del BB: più larga contro le aperture tardive
  const dif = (v) => pct({ tipo: 'vsOpen', hero: 'BB', villain: v, stack: S }, 'call') + pct({ tipo: 'vsOpen', hero: 'BB', villain: v, stack: S }, 'raise');
  const d = ['UTG', 'HJ', 'CO', 'BTN'].map(dif);
  console.log('  Difesa BB: ' + ['UTG', 'HJ', 'CO', 'BTN'].map((v, i) => v + ' ' + d[i].toFixed(1)).join(', ') + ', SB ' + dif('SB').toFixed(1));
  verifica(d.every((x, i) => i === 0 || x > d[i - 1]), 'la difesa del BB cresce con aperture più tarde');
  verifica(dif('SB') > d[3], 'il BB difende più contro lo SB che contro il BTN');
  // 3bet: più largo contro aperture larghe
  const tb = (h, v) => pct({ tipo: 'vsOpen', hero: h, villain: v, stack: S }, 'raise');
  verifica(tb('BTN', 'CO') > tb('BTN', 'UTG'), 'il BTN fa più 3bet contro il CO che contro UTG');
  verifica(tb('BB', 'BTN') > tb('BB', 'UTG'), 'il BB fa più 3bet contro il BTN che contro UTG');
  // KK continua sempre contro 3bet; AA contro 4bet
  for (const s of spots.filter((x) => x.tipo === 'vs3bet' || x.tipo === 'vs4bet' || x.tipo === 'vsSqueeze')) {
    verifica(strategia(s).freq.KK.fold === 0, 'KK continua: ' + nome(s));
  }
  // lo SB chiama qualche volta (ma resta soprattutto 3bet-o-fold)
  const sbCall = ['UTG', 'HJ', 'CO', 'BTN'].map((v) => pct({ tipo: 'vsOpen', hero: 'SB', villain: v, stack: S }, 'call'));
  const sbTre = ['UTG', 'HJ', 'CO', 'BTN'].map((v) => pct({ tipo: 'vsOpen', hero: 'SB', villain: v, stack: S }, 'raise'));
  console.log('  SB call: ' + sbCall.map((x) => x.toFixed(1)).join(', ') + ' / 3bet: ' + sbTre.map((x) => x.toFixed(1)).join(', '));
  verifica(sbCall.some((x) => x > 0.5), 'lo SB fa flat call in qualche spot');
  verifica(sbCall.every((x) => x < 15), 'lo SB chiama poco (sotto il 15%)');
  // cold call di HJ/CO/BTN: sensati (pochi, più dal BTN)
  for (const [h, v] of [['HJ', 'UTG'], ['CO', 'UTG'], ['CO', 'HJ'], ['BTN', 'UTG'], ['BTN', 'HJ'], ['BTN', 'CO']]) {
    const c = pct({ tipo: 'vsOpen', hero: h, villain: v, stack: S }, 'call');
    verifica(c < 15, `${h} contro ${v}: cold call sotto il 15% (${c.toFixed(1)})`);
  }
  // squeeze: KK squeeza
  for (const s of spots.filter((x) => x.tipo === 'squeeze')) {
    verifica(strategia(s).freq.KK.raise >= 0.7, 'KK squeeza: ' + nome(s));
  }
}

sezione('Profondità diverse: differenze sensate');
{
  // a 40bb contro la 4bet (all-in) non si rilancia; a 100bb sì
  verifica(strategia({ tipo: 'vs4bet', hero: 'BB', villain: 'BTN', stack: 40 }).azioni.join() === 'fold,call', '40bb: vs4bet solo fold/call');
  verifica(nomeAzione({ tipo: 'vs3bet', hero: 'BTN', villain: 'BB', stack: 40 }, 'raise') === 'All-in 40bb', '40bb: la 4bet è all-in');
  verifica(nomeAzione({ tipo: 'vsSqueeze', hero: 'CO', villain: 'BB', altro: 'BTN', ruolo: 'apritore', stack: 60 }, 'raise') === 'All-in 60bb', '60bb: 4bet contro squeeze all-in');
  verifica(nomeAzione({ tipo: 'vs3bet', hero: 'BTN', villain: 'BB', stack: 60 }, 'raise') === '4bet 16bb', '60bb: 4bet IP 16bb');
  verifica(nomeAzione({ tipo: 'rfi', hero: 'CO', stack: 40 }, 'raise') === 'Rilancia 2.1bb', '40bb: apertura 2.1bb');
  verifica(descriviSpot({ tipo: 'vs4bet', hero: 'BB', villain: 'BTN', stack: 40 }).includes('va all-in'), '40bb: descrizione con l\'all-in');
  console.log('\n  Stack  UTG   HJ    CO    BTN   SB   | BB vs BTN  BB vs UTG | 3bet BTN vs CO');
  for (const S of STACK_DISPONIBILI) {
    const r = ['UTG', 'HJ', 'CO', 'BTN', 'SB'].map((h) => pct({ tipo: 'rfi', hero: h, stack: S }, 'raise').toFixed(1).padStart(5));
    const dv = (v) => (pct({ tipo: 'vsOpen', hero: 'BB', villain: v, stack: S }, 'call') + pct({ tipo: 'vsOpen', hero: 'BB', villain: v, stack: S }, 'raise')).toFixed(1).padStart(9);
    console.log(`  ${String(S).padStart(4)}  ${r.join(' ')} | ${dv('BTN')} ${dv('UTG')} | ${pct({ tipo: 'vsOpen', hero: 'BTN', villain: 'CO', stack: S }, 'raise').toFixed(1).padStart(8)}`);
  }
}

console.log(`\nRisultato: ${ok} ok, ${ko} falliti`);
process.exit(ko ? 1 : 0);
