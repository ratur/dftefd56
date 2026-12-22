// Generatore di spot postflop per l'allenamento.
// Sceglie una configurazione preflop (piatto singolo o 3bet), pesca le mani dai range,
// gioca le strade precedenti con la strategia veloce (restringendo i range a ogni azione)
// e si ferma quando tocca all'eroe.
//
// Alla strada dello spot l'azione è vera, con le misure di misure.js e fino a 2 rilanci: l'eroe
// può decidere per primo, dopo un check, di fronte a una puntata, di fronte a un rilancio sulla
// sua puntata o a una 3bet sul suo rilancio. Per arrivarci, alla prima decisione l'eroe a volte
// "gioca di prova" (con la strategia veloce): se poi nessuno rilancia si torna a quella decisione.
// Nelle strade precedenti: niente fold né all-in, al massimo un rilancio (chiamato).
// Col filtro rilancio l'eroe deve puntare (o rilanciare) alla prova e l'avversario rilancia: la
// sua mano viene poi ripescata dal range ristretto da tutte le sue azioni (vedi tentativo).
//
// Stack: filtro.stack (es. 40, 60, 100, 150; default 100) è lo stack di tutti a inizio mano;
// piatto, SPR e all-in seguono da lì, e il preflop (range e taglie) è quello di range.js per
// quella profondità (per gli stack fuori tabella, la profondità più vicina: vedi campoStack).
//
// La `sit` dello spot ha, oltre ai campi di strategiaPostflop: heroPos, villainPos, potInizio e
// stackInizio (piatto e stack effettivo a inizio strada), rilanci (quanti rilanci sulla strada) e
// azioniStrada ([{ pos, id, importo }]: le azioni della strada in ordine, importo = totale messo
// sulla strada da chi agisce). Servono al solver (percorso nell'albero) e alla libreria dei flop.
// rangeHero/rangeVillain sono i range ristretti da TUTTE le azioni fatte (anche su questa strada,
// per la strategia a regole); rangeHeroInizio/rangeVillainInizio quelli di inizio strada, la
// radice dell'albero del solver (che segue azioniStrada e restringe da sé).

import { rangeDopo, tagliaRilancio, STACK_DISPONIBILI } from '../motore/range.js';
import { nuovoMazzo, mescola, comboDi } from '../motore/carte.js';
import { strategiaPostflop, restringiRange } from './strategia.js';
import { formattaBB, MAX_RILANCI, eAggressiva } from './misure.js';
import { strategiaMultiway, restringiRangeMultiway, sitMultiway } from './multiway.js';
import { cartaBella } from './texture.js';

const ORDINE_POSTFLOP = { SB: 0, BB: 1, UTG: 2, HJ: 3, CO: 4, BTN: 5 };
const CHI = { UTG: 'UTG', HJ: "l'HJ", CO: 'il CO', BTN: 'il BTN', SB: 'lo SB', BB: 'il BB' };
const r2 = (x) => Math.round(x * 100) / 100;

/** Gli stack proposti dall'app (il generatore accetta qualsiasi stack positivo). */
export const STACK_POSSIBILI = [40, 60, 100, 150];
export const STACK_DEFAULT = 100;

function stackDa(filtro) {
  const s = Number(filtro && filtro.stack);
  return Number.isFinite(s) && s >= 10 ? s : STACK_DEFAULT;
}

/**
 * Il campo `stack` degli spot preflop di range.js per uno stack S: le tabelle (range e taglie)
 * esistono a 40, 60, 100 e 150bb; per gli altri stack si usa la profondità più vicina.
 * A 100bb nessun campo (come gli spot di range.js).
 */
export function campoStack(S) {
  const lista = Array.isArray(STACK_DISPONIBILI) && STACK_DISPONIBILI.length ? STACK_DISPONIBILI : [STACK_DEFAULT];
  let T = lista[0];
  for (const x of lista) if (Math.abs(x - S) < Math.abs(T - S)) T = x;
  return T === STACK_DEFAULT ? {} : { stack: T };
}

// range di uno spot preflop, {} se lo spot non esiste nelle tabelle (codice difensivo: le tabelle
// di range.js possono cambiare, per es. coi flat call dello SB)
function rangeSicuro(spot, azione) {
  try { return rangeDopo(spot, azione) || {}; } catch (e) { return {}; }
}
const vuoto = (r) => !r || !Object.keys(r).length;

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

function fraseStack(S) {
  return S === STACK_DEFAULT ? '' : 'Stack di ' + formattaBB(S) + '. ';
}

/** Range, piatto e storia preflop di una configurazione (null se il range è vuoto). */
function preparaPreflop(cfg, S = STACK_DEFAULT) {
  const k = cfg.tipo + cfg.apre + (cfg.chiama || cfg.treBet) + '@' + S;
  if (CACHE_PREFLOP.has(k)) return CACHE_PREFLOP.get(k);
  let out = null;
  try {
    // range e taglie preflop della profondità giusta (a 40bb si apre a 2.1, la 3bet è più piccola...)
    const st = campoStack(S);
    const open = tagliaRilancio({ tipo: 'rfi', hero: cfg.apre, ...st });
    const rangeApre = rangeDopo({ tipo: 'rfi', hero: cfg.apre, ...st }, 'raise');
    if (cfg.tipo === 'singolo') {
      const rangeChiama = rangeSicuro({ tipo: 'vsOpen', hero: cfg.chiama, villain: cfg.apre, ...st }, 'call');
      // soldi morti: i bui che non giocano la mano
      const morto = (cfg.apre !== 'SB' && cfg.chiama !== 'SB' ? 0.5 : 0)
        + (cfg.apre !== 'BB' && cfg.chiama !== 'BB' ? 1 : 0);
      out = {
        aggressore: cfg.apre, difensore: cfg.chiama,
        rangeAggr: rangeApre, rangeDif: rangeChiama,
        pot: 2 * open + morto, stack: S - open,
        storia: [cfg.apre + ' rilancia ' + formattaBB(open), cfg.chiama + ' chiama'],
        frase: fraseStack(S) + cfg.apre + ' apre a ' + formattaBB(open) + ', ' + cfg.chiama + ' chiama.',
      };
    } else {
      const tre = tagliaRilancio({ tipo: 'vsOpen', hero: cfg.treBet, villain: cfg.apre, ...st });
      const rangeTre = rangeDopo({ tipo: 'vsOpen', hero: cfg.treBet, villain: cfg.apre, ...st }, 'raise');
      const rangeChiama = rangeDopo({ tipo: 'vs3bet', hero: cfg.apre, villain: cfg.treBet, ...st }, 'call');
      const morto = (cfg.apre !== 'SB' && cfg.treBet !== 'SB' ? 0.5 : 0) + (cfg.apre !== 'BB' && cfg.treBet !== 'BB' ? 1 : 0);
      out = {
        aggressore: cfg.treBet, difensore: cfg.apre,
        rangeAggr: rangeTre, rangeDif: rangeChiama,
        pot: 2 * tre + morto, stack: S - tre,
        storia: [cfg.apre + ' rilancia ' + formattaBB(open), cfg.treBet + ' rilancia a ' + formattaBB(tre), cfg.apre + ' chiama'],
        frase: fraseStack(S) + cfg.apre + ' apre a ' + formattaBB(open) + ', ' + cfg.treBet + ' fa 3bet a ' + formattaBB(tre) + ', ' + cfg.apre + ' chiama.',
      };
    }
    if (vuoto(out.rangeAggr) || vuoto(out.rangeDif) || !(out.stack > 1)) out = null;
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
    case 'fold': return chi + ' folda';
    case 'allin': return chi + ' va all-in';
    case 'raise': return chi + ' rilancia a ' + formattaBB(importo);
    default: return chi + ' punta ' + formattaBB(importo);
  }
}

/** Un tentativo di generazione: può fallire (null) se qualcuno folda prima del punto giusto. */
function tentativo(rng, filtro, forzaCall) {
  const S = stackDa(filtro);
  // configurazione
  const voci = CONFIGURAZIONI.filter(c => !filtro.tipoPiatto || c.tipo === filtro.tipoPiatto).map(c => [c, c.peso]);
  if (!voci.length) return null;
  let pre = null, cfg = null;
  for (let i = 0; i < 10 && !pre; i++) { cfg = pescaPesata(voci, rng); pre = preparaPreflop(cfg, S); }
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
  let mieVillain = pescaCombo(giocatori.villain.range, mieHero, rng);
  if (!mieVillain) return null;
  giocatori.hero.mie = mieHero;
  giocatori.villain.mie = mieVillain;
  const mazzo = mescola(nuovoMazzo().filter(c => !mieHero.includes(c) && !mieVillain.includes(c)), rng);
  const tutteBoard = mazzo.slice(0, 5);

  let pot = pre.pot, stack = pre.stack;
  const storia = pre.storia.slice();
  const frasi = [pre.frase];
  const oop = heroIP ? 'villain' : 'hero';
  const tipoPiatto = cfg.tipo;
  const strade = ['flop', 'turn', 'river'];
  const fino = strade.indexOf(strada);
  const altroDi = (chi) => (chi === 'hero' ? 'villain' : 'hero');

  for (let i = 0; i <= fino; i++) {
    const st = strade[i];
    const board = tutteBoard.slice(0, 3 + i);
    const nuove = i === 0 ? board : [board[board.length - 1]];
    storia.push(NOME_STRADA[st] + ': ' + nuove.map(cartaBella).join(' '));
    const intestazione = NOME_STRADA[st] + ' ' + nuove.map(cartaBella).join('');
    const ultima = i === fino;

    // stato della strada
    const potInizio = pot, stackInizio = stack;
    let inv = { hero: 0, villain: 0 };
    let rilanci = 0;
    let azioniStrada = [];
    let agito = { hero: false, villain: false };
    let eventi = [];
    // range di inizio strada: la radice dell'albero del solver (che poi segue azioniStrada)
    const rangeInizio = { hero: giocatori.hero.range, villain: giocatori.villain.range };

    const sitPer = (chi) => {
      const io = giocatori[chi], lui = giocatori[altroDi(chi)];
      return {
        mie: io.mie, board, strada: st,
        pot: r2(potInizio + 2 * inv[chi]), stack: r2(stackInizio - inv[chi]),
        daPagare: r2(Math.max(0, inv[altroDi(chi)] - inv[chi])), puntataVillain: r2(inv[altroDi(chi)]),
        ruolo: io.ruolo, inPosizione: io.ip, rangeHero: io.range, rangeVillain: lui.range, tipoPiatto,
        heroPos: io.pos, villainPos: lui.pos,
        rangeHeroInizio: rangeInizio[chi], rangeVillainInizio: rangeInizio[altroDi(chi)],
        potInizio, stackInizio, rilanci, azioniStrada: azioniStrada.map((a) => ({ ...a })),
      };
    };
    const salva = () => ({
      inv: { ...inv }, rilanci, azioniStrada: azioniStrada.slice(), agito: { ...agito }, eventi: eventi.slice(),
      nStoria: storia.length, range: { hero: giocatori.hero.range, villain: giocatori.villain.range },
    });
    const ripristina = (f) => {
      inv = { ...f.inv }; rilanci = f.rilanci; azioniStrada = f.azioniStrada.slice(); agito = { ...f.agito };
      eventi = f.eventi.slice(); storia.length = f.nStoria;
      giocatori.hero.range = f.range.hero; giocatori.villain.range = f.range.villain;
    };
    // `chi` fa l'azione id (già scelta): range ristretto, importi, storia. true se chiude la strada.
    const applica = (chi, sit, s, id) => {
      const altro = altroDi(chi);
      giocatori[chi].range = restringiRange(giocatori[chi].range, board, sit, id);
      let mostra = 0;
      if (id === 'call') {
        inv[chi] = Math.min(inv[altro], stackInizio);
        mostra = inv[chi];
      } else if (eAggressiva(id)) {
        const az = s.azioni.find((a) => a.id === id);
        const totale = az ? az.importo : inv[altro] * 3;
        if (inv[altro] > inv[chi]) rilanci++;
        inv[chi] = Math.min(totale, stackInizio);
        mostra = inv[chi];
      }
      inv[chi] = r2(inv[chi]);
      const chiude = id === 'call' || (id === 'check' && agito[altro]);
      agito[chi] = true;
      azioniStrada.push({ pos: giocatori[chi].pos, id, importo: inv[chi] });
      storia.push(testoAzione(giocatori[chi].pos, id, mostra));
      eventi.push(fraseAzione(giocatori[chi].pos, id, mostra));
      return chiude;
    };

    let turno = oop;
    let foto = null; // la prima decisione dell'eroe, se ha "giocato di prova"
    let sitFinale = null;
    let chiusa = false;
    for (let guardia = 0; guardia < 12 && !sitFinale && !chiusa; guardia++) {
      const chi = turno;
      const sit = sitPer(chi);
      if (ultima && chi === 'hero') {
        const fermaQui = agito.hero || (filtro.rilancio ? false : rng() < 0.6);
        if (fermaQui) { sitFinale = sit; break; }
        // prova: l'eroe agisce e si vede se qualcuno rilancia
        const s = strategiaPostflop(sit, { veloce: true, rng });
        const id = pescaAzione(s.freq, rng, ['fold']);
        if (!id) { sitFinale = sit; break; }
        // filtro rilancio: serve una puntata (o un rilancio) dell'eroe che lasci fiches dietro.
        // Si scarta il tentativo con la stessa probabilità con cui la mano non punta: le mani
        // dell'eroe restano pesate come nel gioco vero.
        if (filtro.rilancio && (!eAggressiva(id) || id === 'allin')) return null;
        foto = { stato: salva(), sit };
        if (applica('hero', sit, s, id)) { ripristina(foto.stato); sitFinale = foto.sit; break; }
        turno = altroDi(chi);
        continue;
      }
      const s = strategiaPostflop(sit, { veloce: true, rng });
      if (ultima && filtro.rilancio && foto && chi === 'villain' && sit.daPagare > 0) {
        // filtro rilancio: l'avversario rilancia sulla puntata dell'eroe. Aspettare che lo faccia
        // da solo costa decine di tentativi (rilancia il 5-15% delle volte): lo si fa rilanciare
        // e poi si ripesca la sua mano dal range ristretto da tutte le sue azioni, così la mano
        // resta coerente con la storia (è come scartare i tentativi in cui non rilancia).
        const fr = s.freq.raise || 0, fa = s.freq.allin || 0;
        const ids = s.azioni.map((a) => a.id);
        const id = ids.includes('raise') && ids.includes('allin')
          ? (fr + fa > 0 ? (rng() * (fr + fa) < fr ? 'raise' : 'allin') : 'raise')
          : ids.includes('raise') ? 'raise' : ids.includes('allin') ? 'allin' : null;
        if (!id) return null;
        applica(chi, sit, s, id);
        const nuova = pescaCombo(giocatori.villain.range, [...mieHero, ...tutteBoard], rng);
        if (!nuova) return null;
        giocatori.villain.mie = nuova;
        mieVillain = nuova;
        turno = altroDi(chi);
        continue;
      }
      // strade precedenti: niente all-in e al massimo un rilancio
      const escluse = ultima ? [] : ['allin', ...(rilanci >= 1 ? ['raise'] : [])];
      let id = pescaAzione(s.freq, rng, escluse);
      if (id === null) id = sit.daPagare > 0 ? 'call' : 'check';
      if (id === 'fold') {
        if (ultima && foto) { ripristina(foto.stato); sitFinale = foto.sit; break; }
        if (!forzaCall) return null; // fold: tentativo scartato
        id = 'call';
      }
      if (!ultima && rilanci >= MAX_RILANCI - 1 && sit.daPagare > 0 && id !== 'call') id = 'call';
      if (applica(chi, sit, s, id)) {
        if (ultima) {
          if (!foto) return null;
          ripristina(foto.stato); sitFinale = foto.sit;
        }
        chiusa = true;
        break;
      }
      turno = altroDi(chi);
    }

    if (ultima) {
      if (!sitFinale) return null;
      if (filtro.rilancio && !(sitFinale.daPagare > 0 && sitFinale.rilanci >= 1)) return null;
      const frase = intestazione + (eventi.length ? ': ' + eventi.join(', ') + '.' : '.') + ' Tocca a te (' + heroPos + ').';
      frasi.push(frase);
      return {
        sit: sitFinale,
        descrizione: frasi.join(' '),
        storia,
        heroPos,
        villainPos,
        strada: st,
        tipoPiatto,
        manoVillain: mieVillain,
        stackIniziale: S,
      };
    }
    if (!chiusa) return null;
    pot = r2(potInizio + inv.hero + inv.villain);
    stack = r2(stackInizio - inv.hero);
    frasi.push(intestazione + ': ' + eventi.join(', ') + '.');
    if (stack <= 0.5) return null;
  }
  return null;
}

/**
 * Uno spot di allenamento pronto per l'interfaccia.
 * filtro: { strada?: 'flop'|'turn'|'river', ruolo?: 'aggressore'|'difensore',
 *           inPosizione?: bool, tipoPiatto?: 'singolo'|'3bet', stack?: bb a inizio mano (default 100),
 *           rilancio?: true → l'eroe è di fronte a un rilancio (sulla sua puntata o sul suo rilancio) }
 * → { sit, descrizione, storia, heroPos, villainPos, strada, tipoPiatto, manoVillain, stackIniziale }
 */
export function generaSpotPostflop(rng = Math.random, filtro = {}) {
  filtro = filtro || {};
  let ripiego = null;
  const tentativi = filtro.rilancio ? 150 : 60;
  for (let t = 0; t < tentativi; t++) {
    const spot = tentativo(rng, filtro, t >= tentativi * 0.66);
    if (!spot) continue;
    // preferisci mani non banali: scarta spesso quelle con un'azione quasi pura
    const s = strategiaPostflop(spot.sit, { veloce: true, rng });
    const max = Math.max(...Object.values(s.freq));
    if (max >= 0.97 && t < tentativi * 0.83 && rng() < 0.75) { ripiego = ripiego || spot; continue; }
    return spot;
  }
  if (ripiego) return ripiego;
  // ultima spiaggia: flop senza filtro di posizione né di rilancio
  for (let t = 0; t < 50; t++) {
    const spot = tentativo(rng, { ...filtro, strada: filtro.strada || 'flop', inPosizione: undefined, rilancio: undefined }, true);
    if (spot) return spot;
  }
  throw new Error('Impossibile generare uno spot postflop');
}

// ---------------------------------------------------------------------------
// Spot MULTIWAY (piatti a tre) per l'allenamento postflop.
// Configurazioni tipiche: un'apertura, un call in posizione e l'overcall di chi parla dopo
// (quasi sempre il BB, che chiude l'azione col prezzo buono); c'è anche lo SB che overcalla dopo
// apertura del CO e call del BTN (raro). Se le tabelle preflop hanno i flat call dello SB su
// un'apertura, si usano anche "apertura + call di SB e BB" (altrimenti quelle configurazioni
// restano vuote e non escono).
// Piatti 3bet a tre: apertura, call, squeeze, e chiamano sia chi ha aperto sia chi aveva chiamato
// (lo squeezer è l'aggressore, SPR intorno a 2-3).
// Le strade precedenti si giocano con strategiaMultiway veloce senza fold né rilanci (resta a tre),
// e alla strada dello spot (flop, turn o river) chi parla prima dell'eroe agisce davvero, anche
// rilanciando: l'eroe può trovarsi a decidere senza puntata (anche dopo il check degli altri), di
// fronte a una puntata o a un rilancio, con chi ha già pagato e chi deve ancora parlare.

const CONFIG_MULTIWAY = [
  { tipo: 'singolo', apre: 'CO', chiamano: ['BTN', 'BB'], peso: 30 },
  { tipo: 'singolo', apre: 'UTG', chiamano: ['BTN', 'BB'], peso: 12 },
  { tipo: 'singolo', apre: 'HJ', chiamano: ['BTN', 'BB'], peso: 12 },
  { tipo: 'singolo', apre: 'HJ', chiamano: ['CO', 'BB'], peso: 10 },
  { tipo: 'singolo', apre: 'UTG', chiamano: ['HJ', 'BB'], peso: 6 },
  { tipo: 'singolo', apre: 'UTG', chiamano: ['CO', 'BB'], peso: 6 },
  { tipo: 'singolo', apre: 'UTG', chiamano: ['HJ', 'BTN'], peso: 4 },
  { tipo: 'singolo', apre: 'HJ', chiamano: ['CO', 'BTN'], peso: 4 },
  { tipo: 'singolo', apre: 'CO', chiamano: ['BTN', 'SB'], peso: 3 },
  // flat dello SB (solo se range.js li prevede)
  { tipo: 'singolo', apre: 'BTN', chiamano: ['SB', 'BB'], peso: 6 },
  { tipo: 'singolo', apre: 'CO', chiamano: ['SB', 'BB'], peso: 3 },
  // squeeze chiamato da tutti e due: piatto 3bet a tre
  { tipo: '3bet', apre: 'CO', chiamano: ['BTN'], squeeze: 'BB', peso: 6 },
  { tipo: '3bet', apre: 'CO', chiamano: ['BTN'], squeeze: 'SB', peso: 4 },
  { tipo: '3bet', apre: 'HJ', chiamano: ['BTN'], squeeze: 'BB', peso: 3 },
  { tipo: '3bet', apre: 'HJ', chiamano: ['CO'], squeeze: 'BTN', peso: 3 },
  { tipo: '3bet', apre: 'UTG', chiamano: ['BTN'], squeeze: 'BB', peso: 2 },
];

const CACHE_PREFLOP_MW = new Map();

const posizioniDi = (cfg) => (cfg.squeeze ? [cfg.apre, ...cfg.chiamano, cfg.squeeze] : [cfg.apre, ...cfg.chiamano]);

function preparaPreflopMW(cfg, S = STACK_DEFAULT) {
  const k = cfg.tipo + ':' + posizioniDi(cfg).join('-') + '@' + S;
  if (CACHE_PREFLOP_MW.has(k)) return CACHE_PREFLOP_MW.get(k);
  let out = null;
  try {
    const st = campoStack(S);
    const open = tagliaRilancio({ tipo: 'rfi', hero: cfg.apre, ...st });
    const dentro = posizioniDi(cfg);
    const morto = (dentro.includes('SB') ? 0 : 0.5) + (dentro.includes('BB') ? 0 : 1);
    const range = { [cfg.apre]: rangeDopo({ tipo: 'rfi', hero: cfg.apre, ...st }, 'raise') };
    let pot, investito, storia, frase, aggressore;
    if (cfg.tipo === '3bet') {
      const [c1] = cfg.chiamano;
      const sq = cfg.squeeze;
      const spotSq = { tipo: 'squeeze', hero: sq, villain: cfg.apre, caller: c1, ...st };
      const tre = tagliaRilancio(spotSq);
      range[sq] = rangeSicuro(spotSq, 'raise');
      range[cfg.apre] = rangeSicuro({ tipo: 'vsSqueeze', hero: cfg.apre, villain: sq, altro: c1, ruolo: 'apritore', ...st }, 'call');
      range[c1] = rangeSicuro({ tipo: 'vsSqueeze', hero: c1, villain: sq, altro: cfg.apre, ruolo: 'caller', ...st }, 'call');
      investito = tre;
      pot = 3 * tre + morto;
      aggressore = sq;
      storia = [cfg.apre + ' rilancia ' + formattaBB(open), c1 + ' chiama', sq + ' fa squeeze a ' + formattaBB(tre), cfg.apre + ' chiama', c1 + ' chiama'];
      frase = cfg.apre + ' apre a ' + formattaBB(open) + ', ' + c1 + ' chiama, ' + sq + ' fa squeeze a ' + formattaBB(tre) + ', ' + cfg.apre + ' e ' + c1 + ' chiamano.';
    } else {
      const [c1, c2] = cfg.chiamano;
      range[c1] = rangeSicuro({ tipo: 'vsOpen', hero: c1, villain: cfg.apre, ...st }, 'call');
      // l'overcall: dalla tabella squeeze se c'è, altrimenti (caller che le tabelle squeeze non
      // prevedono, es. lo SB) il call contro l'apertura
      range[c2] = rangeSicuro({ tipo: 'squeeze', hero: c2, villain: cfg.apre, caller: c1, ...st }, 'call');
      if (vuoto(range[c2])) range[c2] = rangeSicuro({ tipo: 'vsOpen', hero: c2, villain: cfg.apre, ...st }, 'call');
      investito = open;
      pot = 3 * open + morto;
      aggressore = cfg.apre;
      storia = [cfg.apre + ' rilancia ' + formattaBB(open), c1 + ' chiama', c2 + ' chiama'];
      frase = cfg.apre + ' apre a ' + formattaBB(open) + ', ' + c1 + ' chiama, ' + c2 + ' chiama.';
    }
    out = {
      tipo: cfg.tipo,
      aggressore,
      posizioni: dentro.slice().sort((a, b) => ORDINE_POSTFLOP[a] - ORDINE_POSTFLOP[b]),
      range,
      pot,
      stack: S - investito,
      storia,
      frase: fraseStack(S) + frase,
    };
    if (dentro.some((p) => vuoto(range[p])) || !(out.stack > 1)) out = null;
  } catch (e) {
    out = null;
  }
  CACHE_PREFLOP_MW.set(k, out);
  return out;
}

/** Un tentativo di spot multiway: null se qualcuno folda o rilancia dove non deve. */
function tentativoMW(rng, filtro, forzaCall) {
  const S = stackDa(filtro);
  const voci = CONFIG_MULTIWAY
    .filter((c) => !filtro.tipoPiatto || c.tipo === filtro.tipoPiatto)
    .filter((c) => !filtro.heroPos || posizioniDi(c).includes(filtro.heroPos))
    .map((c) => [c, c.peso]);
  if (!voci.length) return null;
  let pre = null, cfg = null;
  for (let i = 0; i < 10 && !pre; i++) { cfg = pescaPesata(voci, rng); pre = preparaPreflopMW(cfg, S); }
  if (!pre) return null;

  const chiNonAggr = pre.posizioni.filter((p) => p !== pre.aggressore);
  let heroPos;
  if (filtro.heroPos) heroPos = filtro.heroPos;
  else if (filtro.ruolo === 'aggressore') heroPos = pre.aggressore;
  else if (filtro.ruolo === 'difensore') heroPos = chiNonAggr[Math.floor(rng() * chiNonAggr.length)];
  else heroPos = pre.posizioni[Math.floor(rng() * pre.posizioni.length)];
  if (filtro.ruolo === 'aggressore' && heroPos !== pre.aggressore) return null;
  if (filtro.ruolo === 'difensore' && heroPos === pre.aggressore) return null;
  const strada = filtro.strada || (() => { const x = rng(); return x < 0.6 ? 'flop' : x < 0.87 ? 'turn' : 'river'; })();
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
    let rilanci = 0;
    let azioniStrada = [];
    const potInizio = piatto;
    const ultima = i === fino;

    const sitDi = (pos) => ({
      ...sitMultiway({
        heroPos: pos,
        board,
        strada: st,
        giocatori: ordine.map((q) => ({ ...G[q], mie: q === pos ? G[q].mie : undefined })),
        piatto,
        aggressore: pre.aggressore,
        tipoPiatto: pre.tipo,
        chiPunta,
        rilanci,
      }),
      potInizio,
      stackInizio: r2(G[pos].stack + G[pos].puntata),
      azioniStrada: azioniStrada.map((a) => ({ ...a })),
    });
    const massimo = () => Math.max(...ordine.map((q) => G[q].puntata));
    const deveAgire = (q) => G[q].inGioco && G[q].stack > 0 && (!G[q].haAgito || G[q].puntata < massimo());
    const metti = (q, totale) => {
      const y = Math.min(Math.max(0, totale - G[q].puntata), G[q].stack);
      G[q].stack = r2(G[q].stack - y);
      G[q].puntata = r2(G[q].puntata + y);
      piatto = r2(piatto + y);
    };
    const salva = () => ({
      G: Object.fromEntries(ordine.map((q) => [q, { ...G[q] }])),
      piatto, chiPunta, rilanci, azioniStrada: azioniStrada.slice(), nStoria: storia.length, eventi: eventi.slice(),
    });
    const ripristina = (s) => {
      for (const q of ordine) Object.assign(G[q], s.G[q]);
      piatto = s.piatto; chiPunta = s.chiPunta; rilanci = s.rilanci; azioniStrada = s.azioniStrada.slice();
      storia.length = s.nStoria; eventi = s.eventi;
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
        azioniStrada.push({ pos: q, id: 'check', importo: 0 });
        storia.push(testoAzione(q, 'check', 0));
        eventi.push(fraseAzione(q, 'check', 0));
        idx = (idx + 1) % n;
        continue;
      }
      const s = strategiaMultiway(sit, { veloce: true, rng });
      // strade precedenti: niente rilanci né all-in; alla strada dello spot si può rilanciare
      const escluse = ultima ? (sit.daPagare > 0 ? [] : ['allin']) : (sit.daPagare > 0 ? ['allin', 'raise'] : ['allin']);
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
        metti(q, massimo());
      } else if (id !== 'check') {
        const az = s.azioni.find((a) => a.id === id);
        const totale = az ? az.importo : Math.round(sit.pot * 0.33 * 10) / 10;
        if (sit.daPagare > 0) rilanci++;
        metti(q, totale);
        importo = G[q].puntata;
        for (const o of ordine) if (o !== q) G[o].haAgito = false;
        chiPunta = q;
      }
      azioniStrada.push({ pos: q, id, importo: G[q].puntata });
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
        tipoPiatto: pre.tipo,
        manoVillain: villainPos ? mani[villainPos].slice() : null,
        maniAvversari,
        posizioniInGioco: ordine.slice(),
        numeroGiocatori: ordine.length,
        stackIniziale: S,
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
 * filtro: { strada?: 'flop'|'turn'|'river', ruolo?: 'aggressore'|'difensore', heroPos?,
 *           tipoPiatto?: 'singolo'|'3bet', stack?: bb a inizio mano (default 100) }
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
