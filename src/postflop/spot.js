// Generatore di spot postflop per l'allenamento.
// Sceglie una configurazione preflop (piatto singolo o 3bet), pesca le mani dai range,
// gioca le strade precedenti con la strategia veloce (restringendo i range a ogni azione)
// e si ferma quando tocca all'eroe.

import { rangeDopo, tagliaRilancio } from '../motore/range.js';
import { nuovoMazzo, mescola, comboDi } from '../motore/carte.js';
import { strategiaPostflop, restringiRange, formattaBB } from './strategia.js';
import { strategiaMultiway, restringiRangeMultiway, sitMultiway } from './multiway.js';
import { cartaBella } from './texture.js';

const ORDINE_POSTFLOP = { SB: 0, BB: 1, UTG: 2, HJ: 3, CO: 4, BTN: 5 };
const CHI = { UTG: 'UTG', HJ: "l'HJ", CO: 'il CO', BTN: 'il BTN', SB: 'lo SB', BB: 'il BB' };

// Configurazioni preflop con il loro peso.
const CONFIGURAZIONI = [
  { tipo: 'singolo', apre: 'BTN', chiama: 'BB', peso: 30 },
  { tipo: 'singolo', apre: 'CO', chiama: 'BB', peso: 15 },
  { tipo: 'singolo', apre: 'HJ', chiama: 'BB', peso: 5 },
  { tipo: 'singolo', apre: 'UTG', chiama: 'BB', peso: 10 },
  { tipo: 'singolo', apre: 'SB', chiama: 'BB', peso: 12 },
  { tipo: 'singolo', apre: 'CO', chiama: 'BTN', peso: 6 },
  { tipo: 'singolo', apre: 'BTN', chiama: 'SB', peso: 4 },
  { tipo: '3bet', apre: 'CO', treBet: 'BTN', peso: 10 },
  { tipo: '3bet', apre: 'BTN', treBet: 'BB', peso: 7 },
  { tipo: '3bet', apre: 'BTN', treBet: 'SB', peso: 5 },
];

const CACHE_PREFLOP = new Map();

/** Range, piatto e storia preflop di una configurazione (null se il range è vuoto). */
function preparaPreflop(cfg) {
  const k = cfg.tipo + cfg.apre + (cfg.chiama || cfg.treBet);
  if (CACHE_PREFLOP.has(k)) return CACHE_PREFLOP.get(k);
  let out = null;
  try {
    const open = tagliaRilancio({ tipo: 'rfi', hero: cfg.apre });
    const rangeApre = rangeDopo({ tipo: 'rfi', hero: cfg.apre }, 'raise');
    if (cfg.tipo === 'singolo') {
      const rangeChiama = rangeDopo({ tipo: 'vsOpen', hero: cfg.chiama, villain: cfg.apre }, 'call');
      // soldi morti: i bui che non giocano la mano
      const morto = (cfg.apre !== 'SB' && cfg.chiama !== 'SB' ? 0.5 : 0)
        + (cfg.apre !== 'BB' && cfg.chiama !== 'BB' ? 1 : 0);
      out = {
        aggressore: cfg.apre, difensore: cfg.chiama,
        rangeAggr: rangeApre, rangeDif: rangeChiama,
        pot: 2 * open + morto, stack: 100 - open,
        storia: [cfg.apre + ' rilancia ' + formattaBB(open), cfg.chiama + ' chiama'],
        frase: cfg.apre + ' apre a ' + formattaBB(open) + ', ' + cfg.chiama + ' chiama.',
      };
    } else {
      const tre = tagliaRilancio({ tipo: 'vsOpen', hero: cfg.treBet, villain: cfg.apre });
      const rangeTre = rangeDopo({ tipo: 'vsOpen', hero: cfg.treBet, villain: cfg.apre }, 'raise');
      const rangeChiama = rangeDopo({ tipo: 'vs3bet', hero: cfg.apre, villain: cfg.treBet }, 'call');
      const morto = (cfg.apre !== 'SB' && cfg.treBet !== 'SB' ? 0.5 : 0) + (cfg.apre !== 'BB' && cfg.treBet !== 'BB' ? 1 : 0);
      out = {
        aggressore: cfg.treBet, difensore: cfg.apre,
        rangeAggr: rangeTre, rangeDif: rangeChiama,
        pot: 2 * tre + morto, stack: 100 - tre,
        storia: [cfg.apre + ' rilancia ' + formattaBB(open), cfg.treBet + ' rilancia a ' + formattaBB(tre), cfg.apre + ' chiama'],
        frase: cfg.apre + ' apre a ' + formattaBB(open) + ', ' + cfg.treBet + ' fa 3bet a ' + formattaBB(tre) + ', ' + cfg.apre + ' chiama.',
      };
    }
    if (!Object.keys(out.rangeAggr).length || !Object.keys(out.rangeDif).length) out = null;
  } catch (e) {
    out = null;
  }
  CACHE_PREFLOP.set(k, out);
  return out;
}

function pescaPesata(voci, rng) {
  let t = 0;
  for (const [, w] of voci) t += w;
  let x = rng() * t;
  for (const [k, w] of voci) { x -= w; if (x <= 0) return k; }
  return voci[voci.length - 1][0];
}

/** Una combo pescata dal range (pesi inclusi), evitando le carte morte. */
function pescaCombo(range, morte, rng) {
  const voci = [];
  for (const m in range) {
    const w = range[m];
    if (!(w > 0)) continue;
    const n = comboDi(m, morte).length;
    if (n) voci.push([m, w * n]);
  }
  if (!voci.length) return null;
  const m = pescaPesata(voci, rng);
  const lista = comboDi(m, morte);
  return lista[Math.floor(rng() * lista.length)];
}

function pescaAzione(freq, rng, escluse = []) {
  const voci = Object.entries(freq).filter(([k, f]) => f > 0 && !escluse.includes(k));
  if (!voci.length) return null;
  return pescaPesata(voci, rng);
}

const NOME_STRADA = { flop: 'Flop', turn: 'Turn', river: 'River' };

function testoAzione(pos, id, importo) {
  switch (id) {
    case 'check': return pos + ' check';
    case 'call': return pos + ' chiama';
    case 'fold': return pos + ' folda';
    case 'allin': return pos + ' va all-in ' + formattaBB(importo);
    case 'raise': return pos + ' rilancia a ' + formattaBB(importo);
    default: return pos + ' punta ' + formattaBB(importo);
  }
}

function fraseAzione(pos, id, importo) {
  const chi = CHI[pos];
  switch (id) {
    case 'check': return chi + ' fa check';
    case 'call': return chi + ' chiama';
    case 'allin': return chi + ' va all-in';
    default: return chi + ' punta ' + formattaBB(importo);
  }
}

/** Un tentativo di generazione: può fallire (null) se qualcuno folda prima del punto giusto. */
function tentativo(rng, filtro, forzaCall) {
  // configurazione
  let voci = CONFIGURAZIONI.filter(c => !filtro.tipoPiatto || c.tipo === filtro.tipoPiatto).map(c => [c, c.peso]);
  let pre = null, cfg = null;
  for (let i = 0; i < 10 && !pre; i++) { cfg = pescaPesata(voci, rng); pre = preparaPreflop(cfg); }
  if (!pre) return null;

  const ruoloHero = filtro.ruolo || (rng() < 0.5 ? 'aggressore' : 'difensore');
  const strada = filtro.strada || (() => { const x = rng(); return x < 0.55 ? 'flop' : x < 0.82 ? 'turn' : 'river'; })();
  const heroPos = ruoloHero === 'aggressore' ? pre.aggressore : pre.difensore;
  const villainPos = ruoloHero === 'aggressore' ? pre.difensore : pre.aggressore;
  const heroIP = ORDINE_POSTFLOP[heroPos] > ORDINE_POSTFLOP[villainPos];
  if (filtro.inPosizione !== undefined && filtro.inPosizione !== heroIP) return null;

  const giocatori = {
    hero: { pos: heroPos, ruolo: ruoloHero, ip: heroIP, range: ruoloHero === 'aggressore' ? pre.rangeAggr : pre.rangeDif },
    villain: { pos: villainPos, ruolo: ruoloHero === 'aggressore' ? 'difensore' : 'aggressore', ip: !heroIP, range: ruoloHero === 'aggressore' ? pre.rangeDif : pre.rangeAggr },
  };

  // carte
  const mieHero = pescaCombo(giocatori.hero.range, [], rng);
  if (!mieHero) return null;
  const mieVillain = pescaCombo(giocatori.villain.range, mieHero, rng);
  if (!mieVillain) return null;
  giocatori.hero.mie = mieHero;
  giocatori.villain.mie = mieVillain;
  const mazzo = mescola(nuovoMazzo().filter(c => !mieHero.includes(c) && !mieVillain.includes(c)), rng);
  const tutteBoard = mazzo.slice(0, 5);

  let pot = pre.pot, stack = pre.stack;
  const storia = pre.storia.slice();
  const frasi = [pre.frase];
  const oop = heroIP ? 'villain' : 'hero';
  const ip = heroIP ? 'hero' : 'villain';
  const tipoPiatto = cfg.tipo;
  const strade = ['flop', 'turn', 'river'];
  const fino = strade.indexOf(strada);

  const sitPer = (chi, board, st, daPagare, puntata) => {
    const io = giocatori[chi], lui = giocatori[chi === 'hero' ? 'villain' : 'hero'];
    return {
      mie: io.mie, board, strada: st, pot, stack, daPagare, puntataVillain: puntata,
      ruolo: io.ruolo, inPosizione: io.ip, rangeHero: io.range, rangeVillain: lui.range, tipoPiatto,
    };
  };
  // fa agire `chi` (strategia veloce), restringe il suo range, restituisce {id, importo}
  const agisci = (chi, board, st, daPagare, puntata, escluse) => {
    const sit = sitPer(chi, board, st, daPagare, puntata);
    const s = strategiaPostflop(sit, { veloce: true, rng });
    let id = pescaAzione(s.freq, rng, escluse);
    if (id === null) return null;
    if (daPagare > 0 && id !== 'call') {
      if (!forzaCall) return null; // fold o rilancio: tentativo scartato
      id = 'call';
    }
    giocatori[chi].range = restringiRange(giocatori[chi].range, board, sit, id);
    const az = s.azioni.find(a => a.id === id);
    return { id, importo: az ? az.importo : 0 };
  };

  for (let i = 0; i <= fino; i++) {
    const st = strade[i];
    const board = tutteBoard.slice(0, 3 + i);
    const nuove = i === 0 ? board : [board[board.length - 1]];
    storia.push(NOME_STRADA[st] + ': ' + nuove.map(cartaBella).join(' '));
    const eventi = [];
    const intestazione = NOME_STRADA[st] + ' ' + nuove.map(cartaBella).join('');

    if (i < fino) {
      // strada completa, senza fold né all-in
      const a1 = agisci(oop, board, st, 0, 0, ['allin']);
      if (!a1) return null;
      storia.push(testoAzione(giocatori[oop].pos, a1.id, a1.importo));
      eventi.push(fraseAzione(giocatori[oop].pos, a1.id, a1.importo));
      if (a1.id === 'check') {
        const a2 = agisci(ip, board, st, 0, 0, ['allin']);
        if (!a2) return null;
        storia.push(testoAzione(giocatori[ip].pos, a2.id, a2.importo));
        eventi.push(fraseAzione(giocatori[ip].pos, a2.id, a2.importo));
        if (a2.id !== 'check') {
          const b = a2.importo;
          const a3 = agisci(oop, board, st, b, b, []);
          if (!a3) return null;
          storia.push(testoAzione(giocatori[oop].pos, 'call', b));
          eventi.push(fraseAzione(giocatori[oop].pos, 'call', b));
          pot += 2 * b; stack -= b;
        }
      } else {
        const b = a1.importo;
        const a2 = agisci(ip, board, st, b, b, []);
        if (!a2) return null;
        storia.push(testoAzione(giocatori[ip].pos, 'call', b));
        eventi.push(fraseAzione(giocatori[ip].pos, 'call', b));
        pot += 2 * b; stack -= b;
      }
      pot = Math.round(pot * 10) / 10; stack = Math.round(stack * 10) / 10;
      frasi.push(intestazione + ': ' + eventi.join(', ') + '.');
      if (stack <= 0.5) return null;
      continue;
    }

    // strada dello spot
    let daPagare = 0, puntata = 0;
    if (oop === 'villain') {
      const a1 = agisci('villain', board, st, 0, 0, []);
      if (!a1) return null;
      storia.push(testoAzione(villainPos, a1.id, a1.importo));
      eventi.push(fraseAzione(villainPos, a1.id, a1.importo));
      if (a1.id !== 'check') { daPagare = Math.min(a1.importo, stack); puntata = a1.importo; }
    } else if (rng() < 0.35) {
      // l'eroe fuori posizione fa check e vediamo se l'avversario punta
      const sitH = sitPer('hero', board, st, 0, 0);
      const sH = strategiaPostflop(sitH, { veloce: true, rng });
      if (sH.freq.check >= 0.15) {
        const rangeCheck = restringiRange(giocatori.hero.range, board, sitH, 'check');
        const salvato = giocatori.hero.range;
        giocatori.hero.range = rangeCheck;
        const sV = strategiaPostflop(sitPer('villain', board, st, 0, 0), { veloce: true, rng });
        const id = pescaAzione(sV.freq, rng);
        if (id && id !== 'check') {
          const sitV = sitPer('villain', board, st, 0, 0);
          giocatori.villain.range = restringiRange(giocatori.villain.range, board, sitV, id);
          const az = sV.azioni.find(a => a.id === id);
          storia.push(testoAzione(heroPos, 'check', 0));
          storia.push(testoAzione(villainPos, id, az.importo));
          eventi.push(fraseAzione(heroPos, 'check', 0), fraseAzione(villainPos, id, az.importo));
          daPagare = Math.min(az.importo, stack); puntata = az.importo;
        } else {
          giocatori.hero.range = salvato; // niente puntata: torna alla prima decisione
        }
      }
    }

    const sit = sitPer('hero', board, st, daPagare, puntata);
    const frase = intestazione + (eventi.length ? ': ' + eventi.join(', ') + '.' : '.') + ' Tocca a te (' + heroPos + ').';
    frasi.push(frase);
    return {
      sit,
      descrizione: frasi.join(' '),
      storia,
      heroPos,
      villainPos,
      strada: st,
      tipoPiatto,
      manoVillain: mieVillain,
    };
  }
  return null;
}

/**
 * Uno spot di allenamento pronto per l'interfaccia.
 * filtro: { strada?: 'flop'|'turn'|'river', ruolo?: 'aggressore'|'difensore',
 *           inPosizione?: bool, tipoPiatto?: 'singolo'|'3bet' }
 */
export function generaSpotPostflop(rng = Math.random, filtro = {}) {
  filtro = filtro || {};
  let ripiego = null;
  for (let t = 0; t < 60; t++) {
    const spot = tentativo(rng, filtro, t >= 40);
    if (!spot) continue;
    // preferisci mani non banali: scarta spesso quelle con un'azione quasi pura
    const s = strategiaPostflop(spot.sit, { veloce: true, rng });
    const max = Math.max(...Object.values(s.freq));
    if (max >= 0.97 && t < 50 && rng() < 0.75) { ripiego = ripiego || spot; continue; }
    return spot;
  }
  if (ripiego) return ripiego;
  // ultima spiaggia: flop senza filtro di posizione
  for (let t = 0; t < 50; t++) {
    const spot = tentativo(rng, { ...filtro, strada: filtro.strada || 'flop', inPosizione: undefined }, true);
    if (spot) return spot;
  }
  throw new Error('Impossibile generare uno spot postflop');
}

// ---------------------------------------------------------------------------
// Spot MULTIWAY (piatti a tre) per l'allenamento postflop.
// Configurazioni tipiche: un'apertura, un call in posizione e l'overcall di chi parla dopo
// (quasi sempre il BB, che chiude l'azione col prezzo buono). Lo SB nelle nostre tabelle non fa
// mai flat su un'apertura, quindi "apertura + call di SB e BB" non esiste qui; c'è invece lo
// SB che overcalla dopo apertura del CO e call del BTN (raro).
// Le strade precedenti si giocano con strategiaMultiway veloce senza fold (resta a tre), e alla
// strada dello spot chi parla prima dell'eroe agisce davvero: l'eroe può trovarsi a decidere
// senza puntata (anche dopo il check degli altri) o di fronte a una puntata, con chi ha già
// pagato e chi deve ancora parlare.

const CONFIG_MULTIWAY = [
  { apre: 'CO', chiamano: ['BTN', 'BB'], peso: 30 },
  { apre: 'UTG', chiamano: ['BTN', 'BB'], peso: 12 },
  { apre: 'HJ', chiamano: ['BTN', 'BB'], peso: 12 },
  { apre: 'HJ', chiamano: ['CO', 'BB'], peso: 10 },
  { apre: 'UTG', chiamano: ['HJ', 'BB'], peso: 6 },
  { apre: 'UTG', chiamano: ['CO', 'BB'], peso: 6 },
  { apre: 'UTG', chiamano: ['HJ', 'BTN'], peso: 4 },
  { apre: 'HJ', chiamano: ['CO', 'BTN'], peso: 4 },
  { apre: 'CO', chiamano: ['BTN', 'SB'], peso: 3 },
];

const CACHE_PREFLOP_MW = new Map();

function preparaPreflopMW(cfg) {
  const k = cfg.apre + '-' + cfg.chiamano.join('-');
  if (CACHE_PREFLOP_MW.has(k)) return CACHE_PREFLOP_MW.get(k);
  let out = null;
  try {
    const open = tagliaRilancio({ tipo: 'rfi', hero: cfg.apre });
    const [c1, c2] = cfg.chiamano;
    const range = {
      [cfg.apre]: rangeDopo({ tipo: 'rfi', hero: cfg.apre }, 'raise'),
      [c1]: rangeDopo({ tipo: 'vsOpen', hero: c1, villain: cfg.apre }, 'call'),
      [c2]: rangeDopo({ tipo: 'squeeze', hero: c2, villain: cfg.apre, caller: c1 }, 'call'),
    };
    const dentro = [cfg.apre, c1, c2];
    const morto = (dentro.includes('SB') ? 0 : 0.5) + (dentro.includes('BB') ? 0 : 1);
    out = {
      aggressore: cfg.apre,
      posizioni: dentro.slice().sort((a, b) => ORDINE_POSTFLOP[a] - ORDINE_POSTFLOP[b]),
      range,
      pot: 3 * open + morto,
      stack: 100 - open,
      storia: [cfg.apre + ' rilancia ' + formattaBB(open), c1 + ' chiama', c2 + ' chiama'],
      frase: cfg.apre + ' apre a ' + formattaBB(open) + ', ' + c1 + ' chiama, ' + c2 + ' chiama.',
    };
    if (dentro.some((p) => !Object.keys(range[p]).length)) out = null;
  } catch (e) {
    out = null;
  }
  CACHE_PREFLOP_MW.set(k, out);
  return out;
}

/** Un tentativo di spot multiway: null se qualcuno folda o rilancia dove non deve. */
function tentativoMW(rng, filtro, forzaCall) {
  const voci = CONFIG_MULTIWAY
    .filter((c) => !filtro.heroPos || c.apre === filtro.heroPos || c.chiamano.includes(filtro.heroPos))
    .map((c) => [c, c.peso]);
  if (!voci.length) return null;
  let pre = null, cfg = null;
  for (let i = 0; i < 10 && !pre; i++) { cfg = pescaPesata(voci, rng); pre = preparaPreflopMW(cfg); }
  if (!pre) return null;

  let heroPos;
  if (filtro.heroPos) heroPos = filtro.heroPos;
  else if (filtro.ruolo === 'aggressore') heroPos = cfg.apre;
  else if (filtro.ruolo === 'difensore') heroPos = cfg.chiamano[Math.floor(rng() * cfg.chiamano.length)];
  else heroPos = pre.posizioni[Math.floor(rng() * pre.posizioni.length)];
  if (filtro.ruolo === 'aggressore' && heroPos !== cfg.apre) return null;
  if (filtro.ruolo === 'difensore' && heroPos === cfg.apre) return null;
  const strada = filtro.strada || (rng() < 0.75 ? 'flop' : 'turn');
  const strade = ['flop', 'turn', 'river'];
  const fino = strade.indexOf(strada);
  if (fino < 0) return null;

  // carte: prima l'eroe, poi gli altri senza carte in comune
  const ordine = pre.posizioni;
  const mani = {};
  const morte = [];
  for (const pos of [heroPos, ...ordine.filter((p) => p !== heroPos)]) {
    const c = pescaCombo(pre.range[pos], morte, rng);
    if (!c) return null;
    mani[pos] = c;
    morte.push(...c);
  }
  const mazzo = mescola(nuovoMazzo().filter((c) => !morte.includes(c)), rng);
  const tutteBoard = mazzo.slice(0, 5);

  const G = {};
  for (const pos of ordine) {
    G[pos] = { pos, mie: mani[pos], range: pre.range[pos], stack: pre.stack, puntata: 0, giaAgito: false, haAgito: false, inGioco: true };
  }
  let piatto = pre.pot;
  const storia = pre.storia.slice();
  const frasi = [pre.frase];
  const n = ordine.length;

  for (let i = 0; i <= fino; i++) {
    const st = strade[i];
    const board = tutteBoard.slice(0, 3 + i);
    const nuove = i === 0 ? board : [board[board.length - 1]];
    storia.push(NOME_STRADA[st] + ': ' + nuove.map(cartaBella).join(' '));
    let eventi = [];
    const intestazione = NOME_STRADA[st] + ' ' + nuove.map(cartaBella).join('');
    for (const pos of ordine) Object.assign(G[pos], { puntata: 0, giaAgito: false, haAgito: false });
    let chiPunta = null;
    const ultima = i === fino;

    const sitDi = (pos) => sitMultiway({
      heroPos: pos,
      board,
      strada: st,
      giocatori: ordine.map((q) => ({ ...G[q], mie: q === pos ? G[q].mie : undefined })),
      piatto,
      aggressore: pre.aggressore,
      tipoPiatto: 'singolo',
      chiPunta,
    });
    const massimo = () => Math.max(...ordine.map((q) => G[q].puntata));
    const deveAgire = (q) => G[q].inGioco && (!G[q].haAgito || G[q].puntata < massimo());
    const metti = (q, x) => {
      const y = Math.min(x, G[q].stack);
      G[q].stack = Math.round((G[q].stack - y) * 100) / 100;
      G[q].puntata = Math.round((G[q].puntata + y) * 100) / 100;
      piatto = Math.round((piatto + y) * 100) / 100;
    };
    const salva = () => ({
      G: Object.fromEntries(ordine.map((q) => [q, { ...G[q] }])),
      piatto, chiPunta, nStoria: storia.length, eventi: eventi.slice(),
    });
    const ripristina = (s) => {
      for (const q of ordine) Object.assign(G[q], s.G[q]);
      piatto = s.piatto; chiPunta = s.chiPunta; storia.length = s.nStoria; eventi = s.eventi;
    };

    let idx = 0;
    let fotografia = null; // stato prima del check "di prova" dell'eroe
    let sitFinale = null;
    for (let guardia = 0; guardia < 40 && !sitFinale; guardia++) {
      let q = null;
      for (let k = 0; k < n; k++) {
        const c = ordine[(idx + k) % n];
        if (deveAgire(c)) { q = c; idx = (idx + k) % n; break; }
      }
      if (q === null) {
        // strada finita: se l'eroe aveva fatto check di prova e nessuno ha puntato, si torna lì
        if (ultima && fotografia) { ripristina(fotografia); sitFinale = sitDi(heroPos); }
        break;
      }
      const sit = sitDi(q);
      if (ultima && q === heroPos) {
        if (sit.daPagare > 0 || fotografia) { sitFinale = sit; break; }
        const sH = strategiaMultiway(sit, { veloce: true, rng });
        if (rng() < 0.5 || sH.freq.check < 0.15) { sitFinale = sit; break; }
        // l'eroe fa check e vediamo se qualcuno punta dopo di lui
        fotografia = salva();
        G[q].range = restringiRangeMultiway(G[q].range, board, sit, 'check');
        G[q].haAgito = true; G[q].giaAgito = true;
        storia.push(testoAzione(q, 'check', 0));
        eventi.push(fraseAzione(q, 'check', 0));
        idx = (idx + 1) % n;
        continue;
      }
      const s = strategiaMultiway(sit, { veloce: true, rng });
      const escluse = sit.daPagare > 0 ? ['allin', 'raise'] : ['allin'];
      let id = pescaAzione(s.freq, rng, escluse);
      if (id === null) id = sit.daPagare > 0 ? 'call' : 'check';
      if (sit.daPagare > 0 && id === 'fold') {
        if (!forzaCall) return null; // resterebbero in due: tentativo scartato
        id = 'call';
      }
      G[q].range = restringiRangeMultiway(G[q].range, board, sit, id);
      G[q].haAgito = true; G[q].giaAgito = true;
      let importo = 0;
      if (id === 'call') {
        importo = sit.daPagare;
        metti(q, importo);
      } else if (id !== 'check') {
        const az = s.azioni.find((a) => a.id === id);
        importo = az ? az.importo : Math.round(sit.pot * 0.33 * 10) / 10;
        metti(q, importo);
        for (const o of ordine) if (o !== q) G[o].haAgito = false;
        chiPunta = q;
      }
      storia.push(testoAzione(q, id, importo));
      eventi.push(fraseAzione(q, id, importo));
      idx = (idx + 1) % n;
    }

    if (ultima) {
      if (!sitFinale) return null;
      const frase = intestazione + (eventi.length ? ': ' + eventi.join(', ') + '.' : '.') + ' Tocca a te (' + heroPos + ').';
      frasi.push(frase);
      const villainPos = sitFinale.daPagare > 0 ? sitFinale.chiPunta : null;
      const maniAvversari = {};
      for (const q of ordine) if (q !== heroPos) maniAvversari[q] = mani[q].slice();
      return {
        sit: sitFinale,
        descrizione: frasi.join(' '),
        storia,
        heroPos,
        villainPos,
        strada: st,
        tipoPiatto: 'singolo',
        manoVillain: villainPos ? mani[villainPos].slice() : null,
        maniAvversari,
        posizioniInGioco: ordine.slice(),
        numeroGiocatori: ordine.length,
      };
    }
    frasi.push(intestazione + ': ' + eventi.join(', ') + '.');
    if (G[heroPos].stack <= 0.5) return null;
  }
  return null;
}

/**
 * Uno spot MULTIWAY (piatto a tre) pronto per l'interfaccia, stessa forma di generaSpotPostflop
 * più sit.avversari, villainPos (l'ultimo che ha puntato, o null), posizioniInGioco,
 * maniAvversari e numeroGiocatori.
 * filtro: { strada?: 'flop'|'turn'|'river', ruolo?: 'aggressore'|'difensore', heroPos? }
 */
export function generaSpotMultiway(rng = Math.random, filtro = {}) {
  filtro = filtro || {};
  let ripiego = null;
  for (let t = 0; t < 60; t++) {
    const spot = tentativoMW(rng, filtro, t >= 30);
    if (!spot) continue;
    const s = strategiaMultiway(spot.sit, { veloce: true, rng });
    const max = Math.max(...Object.values(s.freq));
    if (max >= 0.97 && t < 45 && rng() < 0.7) { ripiego = ripiego || spot; continue; }
    return spot;
  }
  if (ripiego) return ripiego;
  for (let t = 0; t < 50; t++) {
    const spot = tentativoMW(rng, { ...filtro, strada: filtro.strada || 'flop' }, true);
    if (spot) return spot;
  }
  throw new Error('Impossibile generare uno spot multiway');
}
