// Generatore di spot postflop per l'allenamento.
// Sceglie una configurazione preflop (piatto singolo o 3bet), pesca le mani dai range,
// gioca le strade precedenti con la strategia veloce (restringendo i range a ogni azione)
// e si ferma quando tocca all'eroe.

import { rangeDopo, tagliaRilancio } from '../motore/range.js';
import { nuovoMazzo, mescola, comboDi } from '../motore/carte.js';
import { strategiaPostflop, restringiRange, formattaBB } from './strategia.js';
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
