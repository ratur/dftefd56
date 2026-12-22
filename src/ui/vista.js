// Pezzi di interfaccia: carte, tavolo, griglia dei range, barre delle frequenze.
import * as Range from '../motore/range.js';
import { POSIZIONI } from '../motore/range.js';
import { GRIGLIA } from '../motore/carte.js';

// Taglie preflop a 100bb, se il motore dei range non sa dare quelle dello stack.
const TAGLIE_100 = {
  open: 2.5, openSB: 3, treBetIP: 7.5, treBetOOP: 10, treBetBBvsSB: 9,
  quattroBetIP: 22, quattroBetOOP: 24, allIn: 100,
  squeezeIP: 11, squeezeSB: 13, squeezeBB: 12,
};

function stackDi(spot) {
  const n = Number(spot && spot.stack);
  return Number.isFinite(n) && n > 0 ? n : 100;
}

// taglie della profondità dello spot (in bb, totali) e lo stack di partenza
function taglieDi(spot) {
  const S = stackDi(spot);
  let T = null;
  try { if (typeof Range.taglie === 'function') T = Range.taglie(S); } catch (e) { T = null; }
  if (!T && S === 100) T = Range.TAGLIE || TAGLIE_100;
  if (!T) return { T: TAGLIE_100, S: 100 };
  return { T: { ...TAGLIE_100, ...T }, S };
}

// le azioni della strategia dello spot (a 40bb contro una 4bet all-in non c'è il rilancio)
function azioniDi(spot) {
  try { return Range.strategia(spot).azioni; } catch (e) { /* stack non supportato */ }
  return spot.tipo === 'rfi' ? ['fold', 'raise'] : ['fold', 'call', 'raise'];
}

// il rilancio dell'eroe nello spot è all-in?
function rilancioAllIn(spot) {
  if (spot.tipo === 'vs4bet') return true;
  try {
    const { T } = taglieDi(spot);
    return Range.tagliaRilancio(spot) >= T.allIn;
  } catch (e) { return false; }
}

const SIMBOLI = { s: '♠', h: '♥', d: '♦', c: '♣' };

export function nomeRango(r) {
  return r === 'T' ? '10' : r;
}

export function testoCarta(c) {
  return nomeRango(c[0]) + SIMBOLI[c[1]];
}

export function testoBoard(board) {
  return board.map(testoCarta).join(' ');
}

export function carta(c, classe = '') {
  if (!c) return `<div class="carta coperta ${classe}"></div>`;
  return `<div class="carta seme-${c[1]} ${classe}"><span class="r">${nomeRango(c[0])}</span><span class="s">${SIMBOLI[c[1]]}</span></div>`;
}

export function fmtBB(x) {
  if (x == null) return '';
  const v = Math.round(x * 10) / 10;
  return `${v}bb`;
}

// --- Tavolo ----------------------------------------------------------------
// posti: [{ pos, stato: 'attivo'|'fold'|'hero', puntata, stack, carte (null = coperte), nota }]
export function tavolo({ posti, heroPos, board = [], pot = 0, mieCarte = [] }) {
  const iHero = POSIZIONI.indexOf(heroPos);
  const slot = (pos) => (POSIZIONI.indexOf(pos) - iHero + 6) % 6;
  const sedie = posti.map((p) => {
    const s = slot(p.pos);
    const eHero = p.pos === heroPos;
    const carteHtml = eHero ? '' : p.stato === 'fold' ? '' : p.carte
      ? `<div class="mini-carte">${p.carte.map((c) => carta(c, 'mini')).join('')}</div>`
      : `<div class="mini-carte">${carta(null, 'mini')}${carta(null, 'mini')}</div>`;
    return `<div class="posto slot-${s} ${p.stato}${eHero ? ' hero' : ''}">
      ${carteHtml}
      <div class="targhetta">
        <b>${p.pos}</b>${p.pos === 'BTN' ? '<i class="bottone">D</i>' : ''}
        <small>${p.stato === 'fold' ? 'fold' : p.stack != null ? fmtBB(p.stack) : ''}</small>
      </div>
      ${p.nota ? `<div class="nota-posto">${p.nota}</div>` : ''}
      ${p.puntata ? `<div class="fiches slot-f-${s}"><span class="fiche"></span>${fmtBB(p.puntata)}</div>` : ''}
    </div>`;
  }).join('');
  const boardHtml = [0, 1, 2, 3, 4].map((i) => board[i] ? carta(board[i], 'board') : `<div class="carta vuota board"></div>`).join('');
  return `<div class="tavolo">
    <div class="feltro">
      <div class="centro">
        <div class="board-riga">${board.length ? boardHtml : ''}</div>
        <div class="piatto">Piatto <b>${fmtBB(pot)}</b></div>
      </div>
    </div>
    ${sedie}
    <div class="mie-carte">${mieCarte.map((c) => carta(c, 'grande')).join('')}</div>
  </div>`;
}

// posti per uno spot preflop, con le puntate già fatte
export function postiPreflop(spot) {
  const { tipo, hero, villain } = spot;
  const iH = POSIZIONI.indexOf(hero);
  const iV = villain ? POSIZIONI.indexOf(villain) : -1;
  const puntate = { SB: 0.5, BB: 1 };
  const note = {};
  const attivi = new Set([hero]);
  const ip = (a, b) => {
    // a in posizione su b postflop? (i bui giocano per primi)
    const ordine = ['SB', 'BB', 'UTG', 'HJ', 'CO', 'BTN'];
    return ordine.indexOf(a) > ordine.indexOf(b);
  };
  // taglie della profondità dello spot (40, 60, 100, 150bb)
  const { T, S } = taglieDi(spot);
  const open = (pos) => (pos === 'SB' ? T.openSB : T.open);
  const tre = (chi, contro) => (chi === 'BB' && contro === 'SB' ? T.treBetBBvsSB
    : chi === 'SB' || chi === 'BB' ? T.treBetOOP : ip(chi, contro) ? T.treBetIP : T.treBetOOP);
  const quattro = (chi, contro) => Math.min(S, ip(chi, contro) ? T.quattroBetIP : T.quattroBetOOP);
  const squeezeDi = (chi) => (chi === 'SB' ? T.squeezeSB : chi === 'BB' ? T.squeezeBB : T.squeezeIP);
  if (tipo === 'vsOpen') {
    attivi.add(villain);
    puntate[villain] = open(villain);
    note[villain] = 'apre';
  } else if (tipo === 'vs3bet') {
    attivi.add(villain);
    puntate[hero] = open(hero);
    puntate[villain] = tre(villain, hero);
    note[villain] = '3bet';
  } else if (tipo === 'vs4bet') {
    attivi.add(villain);
    puntate[hero] = tre(hero, villain);
    puntate[villain] = quattro(villain, hero);
    note[villain] = puntate[villain] >= S ? 'all-in' : '4bet';
  } else if (tipo === 'squeeze') {
    attivi.add(villain).add(spot.caller);
    puntate[villain] = open(villain);
    puntate[spot.caller] = open(villain);
    note[villain] = 'apre';
    note[spot.caller] = 'chiama';
  } else if (tipo === 'vsSqueeze') {
    const ruolo = spot.ruolo || (POSIZIONI.indexOf(spot.altro) < iH ? 'caller' : 'apritore');
    const apritore = ruolo === 'apritore' ? hero : spot.altro;
    const chiamante = ruolo === 'apritore' ? spot.altro : hero;
    attivi.add(villain);
    puntate[apritore] = open(apritore);
    puntate[chiamante] = open(apritore);
    puntate[villain] = squeezeDi(villain);
    note[villain] = 'squeeze';
    // da apritore: il caller parla dopo di te; da caller: l'apritore ha già foldato
    if (ruolo === 'apritore') { attivi.add(spot.altro); note[spot.altro] = 'ha chiamato'; }
    else note[spot.altro] = 'folda';
  }
  // rfi e vsOpen: chi parla prima di hero ha foldato, gli altri devono ancora parlare.
  // vs3bet e vs4bet: l'azione è tornata a hero, quindi tutti gli altri hanno foldato.
  const posti = POSIZIONI.map((pos, i) => {
    let stato = 'attivo';
    if (!attivi.has(pos)) {
      const haFoldato = tipo === 'rfi' || tipo === 'vsOpen' || tipo === 'squeeze' ? i < iH : true;
      stato = haFoldato ? 'fold' : 'attivo';
    }
    if (pos === hero) stato = 'hero';
    return { pos, stato, puntata: puntate[pos] || 0, stack: Math.max(0, S - (puntate[pos] || 0)), nota: note[pos] };
  });
  const pot = Object.values(puntate).reduce((a, b) => a + b, 0);
  return { posti, pot, stack: S };
}

// --- Frequenze -------------------------------------------------------------
const NOMI_COLORE = { fold: 'c-fold', check: 'c-fold', call: 'c-call', raise: 'c-raise', bet33: 'c-call', bet50: 'c-bet50', bet75: 'c-raise', bet125: 'c-bet125', allin: 'c-allin' };

export function barreFreq(azioni, freq, scelta) {
  return `<div class="barre">${azioni.map((a) => {
    const f = freq[a.id] || 0;
    return `<div class="barra ${a.id === scelta ? 'scelta' : ''}">
      <div class="barra-et">${a.etichetta}${a.id === scelta ? ' <span class="tua">tua</span>' : ''}</div>
      <div class="barra-fondo"><div class="barra-pieno ${NOMI_COLORE[a.id] || 'c-raise'}" style="width:${(f * 100).toFixed(1)}%"></div></div>
      <div class="barra-pct">${Math.round(f * 100)}%</div>
    </div>`;
  }).join('')}</div>`;
}

// --- Griglia 13x13 -----------------------------------------------------------
// freq: { mano: { fold, call, raise } }
export function griglia(freq, evidenzia = null, arrivo = null) {
  let html = '<div class="griglia">';
  for (const riga of GRIGLIA) {
    for (const m of riga) {
      const f = freq[m] || { fold: 1 };
      const r = (f.raise || 0) * 100;
      const c = (f.call || 0) * 100;
      const sfondo = `linear-gradient(90deg, var(--raise) 0 ${r}%, var(--call) ${r}% ${r + c}%, var(--fold) ${r + c}% 100%)`;
      const fuori = arrivo && !(arrivo[m] > 0);
      html += `<div class="cella${m === evidenzia ? ' evid' : ''}${fuori ? ' fuori' : ''}" style="background:${sfondo}" data-mano="${m}">${m}</div>`;
    }
  }
  return html + '</div>';
}

// nome del rilancio nello spot; con lo spot (non solo il tipo) tiene conto dello stack:
// a 40bb la 4bet contro il 3bet è all-in, a 40 e 60bb anche quella contro lo squeeze
export function nomeRilancio(tipo, spot = null) {
  if (spot && spot.tipo !== 'rfi' && rilancioAllIn(spot)) return 'All-in';
  return { rfi: 'Rilancio', vsOpen: '3bet', vs3bet: '4bet', vs4bet: 'All-in', squeeze: 'Squeeze', vsSqueeze: '4bet' }[tipo] || 'Rilancio';
}

export function legenda(spot) {
  const azioni = azioniDi(spot);
  const nomi = spot.tipo === 'rfi'
    ? [['raise', 'Rilancia'], ['fold', 'Fold']]
    : [['raise', nomeRilancio(spot.tipo, spot)], ['call', spot.tipo === 'squeeze' ? 'Overcall' : 'Call'], ['fold', 'Fold']]
      .filter(([k]) => k === 'fold' || azioni.includes(k));
  const st = stackDi(spot);
  return `<div class="legenda">${nomi.map(([k, n]) => `<span><i class="q c-${k}"></i>${n}</span>`).join('')}${st !== 100 ? `<span class="legenda-stack">${st}bb</span>` : ''}</div>`;
}
