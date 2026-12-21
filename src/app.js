// GTO Trainer: schermate e flusso dell'allenamento.
import * as P from './progressi.js';
import { generaSpotPreflop, creaSpot, strategiaCache, rangeDiArrivo, TIPI } from './allenamento/preflop.js';
import { tavolo, postiPreflop, barreFreq, griglia, legenda, carta, testoBoard, fmtBB, nomeRilancio } from './ui/vista.js';
import { POSIZIONI, spotValidi, descriviSpot, rangeDopo, percentuale } from './motore/range.js';
import { strategiaPostflop, generaSpotPostflop, texture } from './postflop/strategia.js';
import { strategiaMultiway } from './postflop/multiway.js';
import { generaSpotMultiway } from './postflop/spot.js';
import { nuovaMano, avanza, agisciHero, riepilogo } from './mano/simula.js';
import { registraPWA, preparaInstallazione } from './pwa.js';
import { risolviPerHero, spiegaSoluzione } from './allenamento/solver.js';
import { spiegaPreflop } from './allenamento/spiegazioni.js';
import { TRAGUARDI } from './traguardi.js';

const app = document.getElementById('app');
const S = {
  schermata: 'home',
  filtri: { preflop: { tipo: 'tutti', posizione: 'tutte' }, postflop: { strada: 'tutte', ruolo: 'tutti', giocatori: 'tutti' }, mano: { posizione: 'tutte' }, casuale: { preflop: 'si', postflop: 'si', mano: 'si' } },
  casuale: false, // modalità casuale: pesca da tutte e tre le modalità
  corrente: null, // spot in gioco
  risposta: null, // esito dell'ultima scelta
  mostraGriglia: false,
  ripasso: false,
  mano: null, // stato della mano completa
  passoMano: null, // ultimo risultato di avanza()
  rangeVista: { tipo: 'rfi', hero: 'UTG', villain: null },
  popup: null,
  sessione: { n: 0, punti: 0 },
};

// ------------------------------------------------------------------ suoni
let audio;
function suono(tipo) {
  if (!P.impostazione('suoni')) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    const note = { giusto: [660, 880], mix: [660, 740], sbagliato: [300, 220], livello: [523, 659, 784, 1047] }[tipo];
    note.forEach((f, i) => {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.type = 'triangle';
      o.frequency.value = f;
      const t = audio.currentTime + i * 0.09;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(g).connect(audio.destination);
      o.start(t);
      o.stop(t + 0.18);
    });
  } catch (e) { /* niente audio */ }
}
function vibra(ms) {
  if (P.impostazione('vibrazione') && navigator.vibrate) navigator.vibrate(ms);
}

// ------------------------------------------------------------------ navigazione
function vai(schermata, extra = {}) {
  Object.assign(S, { schermata, risposta: null, mostraGriglia: false }, extra);
  disegna();
  window.scrollTo(0, 0);
}

function disegna() {
  if (S.schermata === 'home' && P.profiloAttivo()?.nuovo) S.schermata = 'benvenuto';
  const f = SCHERMATE[S.schermata] || SCHERMATE.home;
  app.innerHTML = f() + (S.popup ? popupHtml() : '');
  if (S.schermata === 'home') {
    const b = document.getElementById('installa');
    if (b) preparaInstallazione(b);
  }
}

function barraSu(titolo, destra = '') {
  return `<header class="barra-su">
    <button class="indietro" data-a="home" aria-label="Indietro">‹</button>
    <h2>${titolo}</h2>
    <div class="destra">${destra}</div>
  </header>`;
}

function chip(gruppo, valore, etichetta, attivo) {
  return `<button class="chip${attivo ? ' on' : ''}" data-a="filtro" data-g="${gruppo}" data-v="${valore}">${etichetta}</button>`;
}

// ------------------------------------------------------------------ home
function home() {
  const d = P.stato();
  const lv = P.livello();
  const elo = P.eloMedio();
  const oggi = P.decisioniOggi();
  const ob = Math.min(1, oggi / P.OBIETTIVO_GIORNO);
  const prof = P.profiloAttivo();
  const tot = d.partite.preflop + d.partite.postflop + d.partite.mano;
  const serveBackup = tot >= 150 && (!prof.ultimoBackup || Date.now() - prof.ultimoBackup > 14 * 86400000);
  return `<main class="home">
    <button class="chi-sono" data-a="vai" data-s="profilo"><span class="avatar">${prof.avatar}</span><b>${prof.nome}</b><small>Profilo ›</small></button>
    <section class="profilo">
      <div class="livello-tondo"><span>${lv.n}</span></div>
      <div class="profilo-testo">
        <div class="titolo-liv">${lv.titolo}</div>
        <div class="xp"><div class="xp-pieno" style="width:${(lv.dentro / lv.serve) * 100}%"></div></div>
        <small>${lv.dentro} / ${lv.serve} XP al livello ${lv.n + 1}</small>
      </div>
      <div class="elo-box"><b>${elo}</b><small>ELO · ${P.gradoElo(elo)}</small></div>
    </section>
    <section class="giornata">
      <div class="anello" style="--p:${ob * 360}deg"><span>${oggi}</span></div>
      <div>
        <b>${oggi >= P.OBIETTIVO_GIORNO ? 'Obiettivo di oggi fatto!' : `Obiettivo di oggi: ${P.OBIETTIVO_GIORNO} decisioni`}</b>
        <small>🔥 ${d.giorniDiFila || 0} ${d.giorniDiFila === 1 ? 'giorno' : 'giorni'} di fila · serie migliore ${d.serieMigliore}</small>
      </div>
    </section>
    ${serveBackup ? `<button class="avviso-backup" data-a="vai" data-s="profilo">💾 Hai ${tot} decisioni: salva un backup del profilo, così non le perdi se cambi telefono.</button>` : ''}
    <section class="modi">
      ${modo('preflop', '🂡', 'Preflop', 'Aperture, difese, 3bet e 4bet per posizione', d.elo.preflop)}
      ${modo('postflop', '🃏', 'Postflop', 'Flop, turn e river: c-bet, difese, rilanci', d.elo.postflop)}
      ${modo('mano', '♠', 'Mano completa', 'Una mano intera a 6: gli avversari giocano da soli', d.elo.mano)}
      ${modo('casuale', '🎲', 'Casuale', 'Situazioni a sorpresa da tutte e tre le modalità', P.eloMedio())}
    </section>
    <section class="altri">
      <button class="riquadro" data-a="ripassa" ${d.errori.length ? '' : 'disabled'}>📚 Ripassa errori <small class="${d.errori.length ? '' : 'zero'}">${d.errori.length}</small></button>
      <button class="riquadro" data-a="vai" data-s="range">🔢 Tabelle range</button>
      <button class="riquadro" data-a="vai" data-s="statistiche">📊 Statistiche</button>
      <button class="riquadro" data-a="vai" data-s="traguardi">🏅 Traguardi <em>${Object.keys(d.traguardi || {}).length}/${TRAGUARDI.length}</em></button>
      <button class="riquadro" data-a="vai" data-s="impostazioni">⚙️ Impostazioni</button>
    </section>
    <button id="installa" class="installa" hidden>Installa l'app</button>
    <p class="nota">Preflop: range scritti a mano ispirati a soluzioni GTO note per 6-max 100bb. Flop e turn: strategia approssimata con principi GTO. River: risolto da un solver vero (CFR) a partire da quei range.</p>
  </main>`;
}

function modo(id, icona, nome, desc, elo) {
  return `<button class="modo" data-a="vai" data-s="scegli-${id}">
    <span class="icona">${icona}</span>
    <span class="modo-testo"><b>${nome}</b><small>${desc}</small></span>
    <span class="modo-elo">${elo}<small>${P.gradoElo(elo)}</small></span>
  </button>`;
}

// ------------------------------------------------------------------ scelta allenamento
function scegliPreflop() {
  const f = S.filtri.preflop;
  return `${barraSu('Preflop')}
  <main class="scegli">
    <h3>Situazione</h3>
    <div class="chips">${Object.entries(TIPI).map(([k, n]) => chip('preflop.tipo', k, n, f.tipo === k)).join('')}</div>
    <h3>La tua posizione</h3>
    <div class="chips">${chip('preflop.posizione', 'tutte', 'Tutte', f.posizione === 'tutte')}${POSIZIONI.map((p) => chip('preflop.posizione', p, p, f.posizione === p)).join('')}</div>
    <p class="aiuto">${aiutoPreflop(f)}</p>
    <button class="grande" data-a="inizia" data-m="preflop">Inizia</button>
  </main>`;
}

function aiutoPreflop(f) {
  const n = spotValidi().filter((s) => (f.tipo === 'tutti' || s.tipo === f.tipo) && (f.posizione === 'tutte' || s.hero === f.posizione)).length;
  if (!n) return 'Nessuna situazione con questi filtri (es. dal BB non si apre mai): userò tutte le situazioni.';
  return `${n} situazioni diverse. Le mani al bordo del range escono più spesso: sono quelle che si sbagliano.`;
}

function scegliPostflop() {
  const f = S.filtri.postflop;
  return `${barraSu('Postflop')}
  <main class="scegli">
    <h3>Strada</h3>
    <div class="chips">${[['tutte', 'Tutte'], ['flop', 'Flop'], ['turn', 'Turn'], ['river', 'River']].map(([k, n]) => chip('postflop.strada', k, n, f.strada === k)).join('')}</div>
    <h3>Ruolo</h3>
    <div class="chips">${[['tutti', 'Tutti'], ['aggressore', 'Hai rilanciato preflop'], ['difensore', 'Hai chiamato preflop']].map(([k, n]) => chip('postflop.ruolo', k, n, f.ruolo === k)).join('')}</div>
    <h3>Giocatori nel piatto</h3>
    <div class="chips">${[['tutti', 'Misti'], ['2', 'Testa a testa'], ['3', 'A tre']].map(([k, n]) => chip('postflop.giocatori', k, n, f.giocatori === k)).join('')}</div>
    <p class="aiuto">Piatti rilanciati singoli e 3bet, in e fuori posizione. A tre si punta molto meno e quasi solo per valore: la strategia multiway è approssimata (nessun solver gestisce bene i piatti a tre sul telefono).</p>
    <button class="grande" data-a="inizia" data-m="postflop">Inizia</button>
  </main>`;
}

function scegliCasuale() {
  const f = S.filtri.casuale;
  const voce = (k, n) => chip(`casuale.${k}`, f[k] === 'si' ? 'no' : 'si', `${f[k] === 'si' ? '✓ ' : ''}${n}`, f[k] === 'si');
  return `${barraSu('Casuale')}
  <main class="scegli">
    <h3>Pesca da</h3>
    <div class="chips">${voce('preflop', 'Preflop')}${voce('postflop', 'Postflop')}${voce('mano', 'Mano completa')}</div>
    <p class="aiuto">Ogni volta esce una situazione a sorpresa: uno spot preflop, uno spot postflop o una mano intera da giocare fino in fondo, da tutte le posizioni e in tutti i tipi di piatto. Come al tavolo vero, non sai cosa ti arriva. Ogni decisione conta per l'ELO della sua modalità.</p>
    <button class="grande" data-a="inizia" data-m="casuale">Inizia</button>
  </main>`;
}

function scegliMano() {
  const f = S.filtri.mano;
  return `${barraSu('Mano completa')}
  <main class="scegli">
    <h3>La tua posizione</h3>
    <div class="chips">${chip('mano.posizione', 'tutte', 'A caso', f.posizione === 'tutte')}${POSIZIONI.map((p) => chip('mano.posizione', p, p, f.posizione === p)).join('')}</div>
    <p class="aiuto">Si gioca una mano intera a 6. Gli avversari giocano secondo la strategia GTO (preflop dai range, postflop con l'approssimazione). A ogni tua decisione vedi cosa avrebbe fatto il GTO; a fine mano la tua aderenza.</p>
    <button class="grande" data-a="inizia" data-m="mano">Distribuisci</button>
  </main>`;
}

// ------------------------------------------------------------------ allenamento (preflop/postflop/ripasso)
function nuovoSpot(modo) {
  if (S.casuale) {
    if (modo === 'preflop') return spotDaPreflop(generaSpotPreflop({}));
    return spotDaPostflop(Math.random() < 0.15 ? generaSpotMultiway(Math.random, {}) : generaSpotPostflop(Math.random, {}));
  }
  if (modo === 'preflop') {
    const f = S.filtri.preflop;
    return spotDaPreflop(generaSpotPreflop({ tipo: f.tipo, posizione: f.posizione }));
  }
  const f = S.filtri.postflop;
  const filtro = {};
  if (f.strada !== 'tutte') filtro.strada = f.strada;
  if (f.ruolo !== 'tutti') filtro.ruolo = f.ruolo;
  // a 3 giocatori: solo flop e turn (il generatore non fa river multiway)
  const multi = f.giocatori === '3' || (f.giocatori === 'tutti' && f.strada !== 'river' && Math.random() < 0.2);
  if (multi) {
    try { return spotDaPostflop(generaSpotMultiway(Math.random, filtro)); } catch (e) { /* ripiego testa a testa */ }
  }
  return spotDaPostflop(generaSpotPostflop(Math.random, filtro));
}

function spotDaPreflop(s) {
  const { posti, pot } = postiPreflop(s.spot);
  return {
    ...s,
    heroPos: s.spot.hero,
    posti,
    pot,
    board: [],
    storia: [],
    ripasso: { tipo: 'preflop', spot: s.spot, mano: s.mano, carte: s.carte },
  };
}

function spotDaPostflop(g) {
  const sit = g.sit;
  const multi = (g.numeroGiocatori || 2) > 2;
  const strat = multi ? strategiaMultiway(sit) : strategiaPostflop(sit);
  const inGioco = g.posizioniInGioco || [g.heroPos, g.villainPos];
  const puntataDi = (pos) => {
    const a = sit.avversari?.find((x) => x.pos === pos);
    if (a) return a.puntata || 0;
    return pos === g.villainPos ? sit.daPagare : 0;
  };
  const posti = POSIZIONI.map((pos) => ({
    pos,
    stato: pos === g.heroPos ? 'hero' : inGioco.includes(pos) ? 'attivo' : 'fold',
    puntata: pos === g.heroPos ? 0 : puntataDi(pos),
    stack: pos === g.heroPos ? sit.stack : sit.stack - puntataDi(pos),
  }));
  const bonusStrada = ({ flop: 80, turn: 140, river: 200 }[sit.strada] || 0) + (multi ? 60 : 0);
  const c = {
    modo: 'postflop',
    carte: sit.mie,
    board: sit.board,
    heroPos: g.heroPos,
    posti,
    pot: sit.pot,
    azioni: strat.azioni,
    freq: strat.freq,
    spiegazione: strat.spiegazione,
    descrizione: g.descrizione,
    storia: g.storia,
    texture: texture(sit.board).descrizione,
    categoria: `post:${sit.strada}:${sit.ruolo}:${sit.inPosizione ? 'ip' : 'oop'}${multi ? ':mw' : ''}`,
    multi,
    difficoltaExtra: bonusStrada,
    ripasso: { tipo: 'postflop', gen: g },
  };
  if (sit.strada === 'river' || sit.strada === 'turn') chiediSolver(c, sit);
  return c;
}

function chiediSolver(c, sit) {
  c.inAttesa = true;
  risolviPerHero(sit).then((res) => {
    c.inAttesa = false;
    if (res) {
      c.azioni = res.azioni;
      c.freq = res.freq;
      c.spiegazione = spiegaSoluzione(res);
      c.daSolver = true;
    }
    if (S.corrente === c && !S.risposta && S.schermata === 'allena') disegna();
  });
}

function spotDaRipasso(r) {
  if (r.tipo === 'preflop') return spotDaPreflop(creaSpot(r.spot, r.mano, r.carte));
  return spotDaPostflop(r.gen);
}

function allena() {
  const c = S.corrente;
  const r = S.risposta;
  const modoNome = S.ripasso ? 'Ripasso' : S.casuale ? `🎲 ${P.MODI[c.modo]}` : P.MODI[c.modo];
  const elo = P.stato().elo[c.modo];
  const sess = S.sessione.n ? `${Math.round((S.sessione.punti / S.sessione.n) * 100)}%` : '–';
  return `${barraSu(modoNome, `<span class="pill">ELO ${elo}</span><span class="pill">🔥${P.stato().serie}</span>`)}
  <main class="allena">
    ${tavolo({ posti: c.posti, heroPos: c.heroPos, board: c.board, pot: c.pot, mieCarte: c.carte })}
    <div class="situazione">
      ${c.storia?.length ? `<div class="storia">${c.storia.map((x) => `<span>${x}</span>`).join('')}</div>` : ''}
      <p>${c.descrizione}</p>
      ${c.texture ? `<small class="tex">Board: ${c.texture}</small>` : ''}
      ${c.daSolver ? '<small class="solver">⚡ Risolto dal solver</small>' : ''}
      ${c.multi ? '<small class="solver">👥 Piatto a tre</small>' : ''}
    </div>
    ${r ? rispostaHtml(c, r) : c.inAttesa ? attesaHtml(c.azioni) : `<div class="azioni">${c.azioni.map((a) => `<button class="azione az-${a.id}" data-a="scegli" data-id="${a.id}">${a.etichetta}</button>`).join('')}</div>`}
    <div class="sessione">Sessione: ${S.sessione.n} decisioni · precisione ${sess}</div>
  </main>`;
}

function attesaHtml(azioni) {
  return `<p class="attesa">Il solver sta calcolando l'equilibrio…</p>
  <div class="azioni">${azioni.map((a) => `<button class="azione az-${a.id}" disabled>${a.etichetta}</button>`).join('')}</div>`;
}

function rispostaHtml(c, r) {
  const es = P.ESITI[r.esito];
  const nomeMigliore = c.azioni.find((a) => a.id === r.migliore)?.etichetta;
  return `<div class="risposta es-${es.colore}">
    <div class="esito-riga">
      <span class="esito">${es.nome}</span>
      <span class="premi">+${r.xp} XP · ELO ${r.deltaElo >= 0 ? '+' : ''}${r.deltaElo}</span>
    </div>
    ${r.esito !== 'perfetto' ? `<p class="meglio">Il GTO preferisce: <b>${nomeMigliore}</b></p>` : ''}
    ${barreFreq(c.azioni, c.freq, r.scelta)}
    ${c.spiegazione ? `<p class="spiega">${c.spiegazione}</p>` : ''}
    ${c.modo === 'preflop' ? `<button class="sottile" data-a="griglia">${S.mostraGriglia ? 'Nascondi' : 'Vedi'} il range di questa situazione</button>` : ''}
    ${S.mostraGriglia && c.modo === 'preflop' ? `<div class="griglia-box">${legenda(c.spot)}${griglia(strategiaCache(c.spot).freq, c.mano, rangeDiArrivo(c.spot))}${rangeDiArrivo(c.spot) ? '<small>Sbiadite: le mani che non arrivano a questa situazione.</small>' : ''}</div>` : ''}
    <button class="grande" data-a="avanti">${S.ripasso && !P.stato().errori.length ? 'Fine ripasso' : 'Avanti'}</button>
  </div>`;
}

function scegli(id) {
  const c = S.corrente;
  const voce = {
    modo: c.modo,
    categoria: c.categoria,
    freq: c.freq,
    scelta: id,
    difficolta: P.difficolta(c.freq, c.difficoltaExtra || 0),
    descrizione: `${c.carte.map((x) => x).join('')} ${c.board?.length ? testoBoard(c.board) + ' · ' : ''}${c.descrizione}`,
    ripasso: S.ripasso ? null : c.ripasso,
  };
  const r = P.registra(voce);
  r.scelta = id;
  S.risposta = r;
  S.sessione.n++;
  S.sessione.punti += r.punteggio;
  if (S.ripasso && (r.esito === 'perfetto' || r.esito === 'corretto')) P.togliErrore(S.indiceRipasso);
  feedback(r);
  disegna();
  mostraRisposta();
}

function mostraRisposta() {
  const el = app.querySelector('.risposta');
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function feedback(r) {
  if (r.esito === 'perfetto' || r.esito === 'corretto') suono(r.esito === 'perfetto' ? 'giusto' : 'mix');
  else { suono('sbagliato'); vibra(r.esito === 'errore' ? 120 : 40); }
  const voci = [];
  if (r.salitoDiLivello) {
    setTimeout(() => suono('livello'), 250);
    voci.push({ titolo: `Livello ${r.salitoDiLivello}!`, testo: `Ora sei: <b>${P.titoloDi(r.salitoDiLivello)}</b>` });
  }
  if (r.obiettivoAppenaRaggiunto) voci.push({ titolo: 'Obiettivo di oggi!', testo: `${P.OBIETTIVO_GIORNO} decisioni fatte: +50 XP bonus.` });
  else if (r.serie && r.serie % 10 === 0) voci.push({ titolo: `Serie di ${r.serie}!`, testo: 'Le serie danno XP in più (fino a +50%).' });
  avvisaTraguardi(r.traguardi, voci);
}

function avvisaTraguardi(traguardi, voci = []) {
  for (const t of traguardi || []) {
    voci.push({ titolo: `${t.icona} ${t.nome}`, testo: `Traguardo ${t.livello} sbloccato: ${t.descrizione}<br><b>+${P.XP_TRAGUARDO[t.livello]} XP</b>` });
  }
  if (!voci.length) return;
  if (voci.some((v) => v.titolo.startsWith('Livello')) || traguardi?.length) setTimeout(() => suono('livello'), 250);
  S.popup = { titolo: voci[0].titolo, testo: voci.map((v, i) => (i ? `<h4>${v.titolo}</h4>` : '') + `<p>${v.testo}</p>`).join('') };
}

function popupHtml() {
  return `<div class="velo" data-a="chiudi-popup"><div class="popup"><h3>${S.popup.titolo}</h3>${S.popup.testo}<button class="grande" data-a="chiudi-popup">Ok</button></div></div>`;
}

const PESI_CASUALE = { preflop: 0.45, postflop: 0.35, mano: 0.2 };

function prossimoCasuale() {
  const f = S.filtri.casuale;
  const modi = Object.keys(PESI_CASUALE).filter((m) => f[m] === 'si');
  const scelti = modi.length ? modi : Object.keys(PESI_CASUALE);
  const tot = scelti.reduce((a, m) => a + PESI_CASUALE[m], 0);
  let r = Math.random() * tot;
  let modo = scelti[scelti.length - 1];
  for (const m of scelti) { r -= PESI_CASUALE[m]; if (r <= 0) { modo = m; break; } }
  S.risposta = null;
  S.mostraGriglia = false;
  if (modo === 'mano') return iniziaMano();
  S.corrente = nuovoSpot(modo);
  S.schermata = 'allena';
  disegna();
  window.scrollTo(0, 0);
}

function avanti() {
  if (S.ripasso) return prossimoRipasso();
  if (S.casuale) return prossimoCasuale();
  S.corrente = nuovoSpot(S.corrente.modo);
  S.risposta = null;
  S.mostraGriglia = false;
  disegna();
  window.scrollTo(0, 0);
}

function prossimoRipasso() {
  const err = P.stato().errori;
  if (!err.length) return vai('home', { ripasso: false });
  S.indiceRipasso = Math.floor(Math.random() * Math.min(err.length, 15));
  try {
    S.corrente = spotDaRipasso(err[S.indiceRipasso]);
  } catch (e) {
    P.togliErrore(S.indiceRipasso);
    return prossimoRipasso();
  }
  S.risposta = null;
  S.mostraGriglia = false;
  S.schermata = 'allena';
  disegna();
  window.scrollTo(0, 0);
}

// ------------------------------------------------------------------ mano completa
function iniziaMano() {
  const pos = S.casuale ? 'tutte' : S.filtri.mano.posizione;
  S.mano = nuovaMano({ heroPos: pos === 'tutte' ? null : pos });
  S.decisioniMano = [];
  S.passoMano = preparaPasso(avanza(S.mano));
  S.risposta = null;
  S.schermata = 'mano';
  S.premioMano = null;
  if (S.passoMano.tipo === 'fine') chiudiMano();
  disegna();
}

function preparaPasso(p) {
  if (p.tipo !== 'decisione') return p;
  if (p.fase === 'preflop' && p.spot && p.mano) p.spiegazione = spiegaPreflop(p.spot, p.mano, p.freqGTO);
  if ((p.fase === 'river' || p.fase === 'turn') && p.sit) {
    p.inAttesa = true;
    const etichette = Object.fromEntries(p.azioni.map((a) => [a.id, a.etichetta]));
    risolviPerHero(p.sit, { idAmmessi: p.azioni.map((a) => a.id) }).then((res) => {
      p.inAttesa = false;
      if (res) {
        p.freqGTO = res.freq;
        p.spiegazione = spiegaSoluzione(res, etichette);
        p.daSolver = true;
      }
      if (S.passoMano === p && !S.risposta && S.schermata === 'mano') disegna();
    });
  }
  return p;
}

function postiDaTavolo(passo, showdown = null) {
  return passo.tavolo.map((t) => ({
    pos: t.pos,
    stato: t.eHero ? 'hero' : t.inGioco ? 'attivo' : 'fold',
    puntata: t.puntataStrada || 0,
    stack: t.stack,
    carte: showdown?.find((s) => s.pos === t.pos)?.carte || null,
  }));
}

function manoSchermata() {
  const p = S.passoMano;
  const heroT = p.tavolo?.find((t) => t.eHero);
  const heroPos = p.heroPos || heroT?.pos;
  const mie = p.carte || heroT?.carte || [];
  if (p.tipo === 'fine') return fineManoHtml(p, heroPos, mie);
  const r = S.risposta;
  const azioni = p.azioni;
  const descr = p.fase === 'preflop' ? descriviSpot(p.spot) : `board ${texture(p.board).descrizione}`;
  return `${barraSu(S.casuale ? '🎲 Mano completa' : 'Mano completa', `<span class="pill">ELO ${P.stato().elo.mano}</span>`)}
  <main class="allena">
    ${tavolo({ posti: postiDaTavolo(p), heroPos, board: p.board || [], pot: p.pot, mieCarte: mie })}
    <div class="situazione">
      <div class="storia">${(p.storia || []).slice(-8).map((x) => `<span>${x}</span>`).join('')}</div>
      <p><b>${nomeFase(p.fase)}</b>${descr ? ' · ' + descr : ''}</p>
      ${p.daSolver ? '<small class="solver">⚡ Risolto dal solver</small>' : ''}
    </div>
    ${r ? `<div class="risposta es-${P.ESITI[r.esito].colore}">
        <div class="esito-riga"><span class="esito">${P.ESITI[r.esito].nome}</span><span class="premi">+${r.xp} XP · ELO ${r.deltaElo >= 0 ? '+' : ''}${r.deltaElo}</span></div>
        ${barreFreq(azioni, p.freqGTO, r.scelta)}
        ${p.spiegazione ? `<p class="spiega">${p.spiegazione}</p>` : ''}
        <button class="grande" data-a="continua-mano">Continua</button>
      </div>`
      : p.inAttesa ? attesaHtml(azioni) : `<div class="azioni">${azioni.map((a) => `<button class="azione az-${a.id}" data-a="scegli-mano" data-id="${a.id}">${a.etichetta}</button>`).join('')}</div>`}
  </main>`;
}

function nomeFase(f) {
  return { preflop: 'Preflop', flop: 'Flop', turn: 'Turn', river: 'River' }[f] || f;
}

function scegliMano2(id) {
  const p = S.passoMano;
  const r = P.registra({
    modo: 'mano',
    categoria: `mano:${p.fase}`,
    freq: p.freqGTO,
    scelta: id,
    difficolta: P.difficolta(p.freqGTO, p.fase === 'preflop' ? 0 : 120),
    descrizione: `Mano completa, ${nomeFase(p.fase)}`,
  });
  r.scelta = id;
  S.risposta = r;
  S.sceltaMano = id;
  S.sessione.n++;
  S.sessione.punti += r.punteggio;
  const et = (k) => p.azioni.find((a) => a.id === k)?.etichetta || k;
  S.decisioniMano.push({ fase: p.fase, scelta: id, etichettaScelta: et(id), migliore: r.migliore, etichettaMigliore: et(r.migliore), freqScelta: r.fScelta, freqMigliore: r.fMax, freqGTO: { ...p.freqGTO } });
  feedback(r);
  disegna();
  mostraRisposta();
}

function continuaMano() {
  S.mano = agisciHero(S.mano, S.sceltaMano) || S.mano;
  S.passoMano = preparaPasso(avanza(S.mano));
  S.risposta = null;
  if (S.passoMano.tipo === 'fine') chiudiMano();
  disegna();
  window.scrollTo(0, 0);
}

// Il riepilogo usa le decisioni come le ha valutate l'app (al river con il solver, se ha risposto).
function chiudiMano() {
  const rie = riepilogo(S.mano);
  const decisioni = S.decisioniMano?.length ? S.decisioniMano : rie.decisioni;
  const aderenza = decisioni.length ? decisioni.reduce((a, d) => a + (d.freqMigliore > 0 ? Math.min(1, d.freqScelta / d.freqMigliore) : 0), 0) / decisioni.length : null;
  S.riepilogoMano = { ...rie, decisioni, aderenza };
  S.premioMano = 0;
  if (decisioni.length) {
    const fine = P.registraManoFinita(rie.risultatoHero || 0, aderenza);
    S.premioMano = fine.bonus;
    avvisaTraguardi(fine.traguardi);
  }
}

function fineManoHtml(p, heroPos, mie) {
  const rie = S.riepilogoMano || { decisioni: [], aderenza: null, risultatoHero: p.risultatoHero };
  const ris = p.risultatoHero ?? rie.risultatoHero ?? 0;
  const posti = postiDaTavolo({ tavolo: p.tavolo || POSIZIONI.map((pos) => ({ pos, inGioco: false, eHero: pos === heroPos })) }, p.showdown);
  const esitoDi = (d) => P.ESITI[P.valutaScelta(d.freqGTO, d.scelta).esito].colore;
  return `${barraSu('Fine mano')}
  <main class="allena">
    ${tavolo({ posti, heroPos, board: p.board || [], pot: p.piatto, mieCarte: mie })}
    <div class="fine-mano">
      <div class="risultato ${ris > 0 ? 'vinto' : ris < 0 ? 'perso' : ''}">${ris > 0 ? '+' : ''}${fmtBB(ris)}</div>
      <p>${p.vincitori?.includes(heroPos) ? 'Hai vinto il piatto.' : p.vincitori?.length ? `Vince ${p.vincitori.join(' e ')}.` : ''}
      ${p.showdown ? p.showdown.map((s) => `<br>${s.pos}: ${s.carte.map((c) => carta(c, 'mini inline')).join('')} ${s.mano}`).join('') : ''}</p>
      ${rie.decisioni.length ? `<div class="aderenza"><b>${Math.round(rie.aderenza * 100)}%</b><small>aderenza al GTO in questa mano · +${S.premioMano} XP</small></div>
      <ul class="decisioni">${rie.decisioni.map((d) => `<li class="es-${esitoDi(d)}">${nomeFase(d.fase)}: ${d.etichettaScelta} <small>(GTO ${Math.round(d.freqScelta * 100)}%${d.scelta !== d.migliore ? ` · preferisce ${d.etichettaMigliore} ${Math.round(d.freqMigliore * 100)}%` : ''})</small></li>`).join('')}</ul>`
      : '<p class="aiuto">Non hai dovuto decidere niente: la mano è finita prima che toccasse a te.</p>'}
      <div class="storia lunga">${(p.storia || []).map((x) => `<span>${x}</span>`).join('')}</div>
      ${S.casuale ? '<button class="grande" data-a="avanti">Avanti</button>' : '<button class="grande" data-a="inizia" data-m="mano">Nuova mano</button>'}
    </div>
  </main>`;
}

// ------------------------------------------------------------------ range
function rangeSchermata() {
  const v = S.rangeVista;
  const tutti = spotValidi();
  const tipi = ['rfi', 'vsOpen', 'vs3bet', 'vs4bet', 'squeeze', 'vsSqueeze'];
  const heroPossibili = [...new Set(tutti.filter((s) => s.tipo === v.tipo).map((s) => s.hero))];
  if (!heroPossibili.includes(v.hero)) v.hero = heroPossibili[0];
  // le situazioni possibili per questo tipo e questa posizione (avversari diversi)
  const situazioni = tutti.filter((s) => s.tipo === v.tipo && s.hero === v.hero);
  const chiaveSit = (s) => [s.villain, s.caller, s.altro, s.ruolo].filter(Boolean).join('-');
  if (!situazioni.some((s) => chiaveSit(s) === v.villain)) v.villain = situazioni[0] ? chiaveSit(situazioni[0]) : null;
  const spot = situazioni.find((s) => chiaveSit(s) === v.villain) || situazioni[0];
  const nomeSit = (s) => {
    if (s.tipo === 'squeeze') return `${s.villain} apre, ${s.caller} chiama`;
    if (s.tipo === 'vsSqueeze') return (s.ruolo || 'apritore') === 'apritore' ? `apri, ${s.altro} chiama, ${s.villain} squeeza` : `${s.altro} apre, chiami, ${s.villain} squeeza`;
    return s.villain;
  };
  const strat = strategiaCache(spot);
  const pct = (az) => percentuale(rangeDopo(spot, az)).toFixed(1);
  return `${barraSu('Tabelle range')}
  <main class="scegli">
    <div class="chips">${tipi.map((t) => chip('range.tipo', t, TIPI[t], v.tipo === t)).join('')}</div>
    <h3>Tu sei</h3>
    <div class="chips">${heroPossibili.map((p) => chip('range.hero', p, p, v.hero === p)).join('')}</div>
    ${v.tipo !== 'rfi' ? `<h3>${{ vsOpen: 'Chi apre', vs3bet: 'Chi fa 3bet', vs4bet: 'Chi fa 4bet' }[v.tipo] || 'Situazione'}</h3><div class="chips">${situazioni.map((s) => chip('range.villain', chiaveSit(s), nomeSit(s), v.villain === chiaveSit(s))).join('')}</div>` : ''}
    <p class="aiuto">${descriviSpot(spot)}</p>
    ${legenda(spot)}
    ${griglia(strat.freq, null, rangeDiArrivo(spot))}
    <p class="aiuto">${strat.azioni.filter((a) => a !== 'fold').map((a) => `${a === 'raise' ? nomeRilancio(v.tipo) : v.tipo === 'squeeze' ? 'Overcall' : 'Call'}: ${pct(a)}%`).join(' · ')} delle mani</p>
  </main>`;
}

// ------------------------------------------------------------------ statistiche
function statistiche() {
  const d = P.stato();
  const giorni = P.ultimiGiorni(7);
  const maxG = Math.max(1, ...giorni.map((g) => g.decisioni));
  const cat = Object.entries(d.categorie).filter(([, c]) => c.n >= 3)
    .map(([k, c]) => ({ k, ...c, prec: c.punti / c.n }))
    .sort((a, b) => a.prec - b.prec);
  const tot = d.partite.preflop + d.partite.postflop + d.partite.mano;
  return `${barraSu('Statistiche')}
  <main class="stat">
    <div class="elo-modi">${Object.entries(P.MODI).map(([k, n]) => `<div><small>${n}</small><b>${d.elo[k]}</b><small>${P.gradoElo(d.elo[k])} · ${d.partite[k]}</small></div>`).join('')}</div>
    <h3>Ultimi 7 giorni</h3>
    <div class="colonne">${giorni.map((g) => `<div class="col"><div class="col-b" style="height:${(g.decisioni / maxG) * 100}%"></div><small>${g.giorno.slice(8)}</small><small>${g.precisione == null ? '' : Math.round(g.precisione * 100) + '%'}</small></div>`).join('')}</div>
    <h3>Dove sbagli di più</h3>
    ${cat.length ? `<ul class="cat">${cat.slice(0, 12).map((c) => `<li><span>${nomeCategoria(c.k)}</span><span class="bar"><i style="width:${c.prec * 100}%"></i></span><b>${Math.round(c.prec * 100)}%</b><small>${c.n}</small></li>`).join('')}</ul>` : '<p class="aiuto">Gioca qualche decisione in più (almeno 3 per situazione).</p>'}
    <h3>Mani complete</h3>
    <p>${d.mani.giocate} mani · ${d.mani.bb >= 0 ? '+' : ''}${fmtBB(d.mani.bb)} · aderenza media ${d.mani.giocate ? Math.round((d.mani.aderenzaTot / d.mani.giocate) * 100) : 0}%</p>
    <p class="aiuto">${tot} decisioni in tutto · ${d.xp} XP · serie migliore ${d.serieMigliore}</p>
  </main>`;
}

function nomeCategoria(k) {
  const [m, a, b, c] = k.split(':');
  if (m === 'pre') return `${TIPI[a] || a} · ${b}`;
  if (m === 'post') return `${a} · ${b === 'aggressore' ? 'aggressore' : 'difensore'} ${c === 'ip' ? 'IP' : 'OOP'}${k.endsWith(':mw') ? ' · a 3' : ''}`;
  if (m === 'mano') return `Mano completa · ${a}`;
  return k;
}

// ------------------------------------------------------------------ impostazioni
function impostazioni() {
  return `${barraSu('Impostazioni')}
  <main class="scegli">
    <label class="interr"><input type="checkbox" data-a="imp" data-k="suoni" ${P.impostazione('suoni') ? 'checked' : ''}> Suoni</label>
    <label class="interr"><input type="checkbox" data-a="imp" data-k="vibrazione" ${P.impostazione('vibrazione') ? 'checked' : ''}> Vibrazione sugli errori</label>
    <h3>Come funziona il punteggio</h3>
    <p class="aiuto"><b>Perfetto</b>: hai scelto l'azione che il GTO fa più spesso. <b>Corretto</b>: un'azione che il GTO fa spesso (mix). <b>Impreciso</b>: la fa raramente. <b>Errore</b>: quasi mai.<br>
    L'<b>ELO</b> parte da 1000 per ogni modalità: sale se indovini gli spot difficili (mani al bordo del range, spot dove sbagliare è facile, turn e river) e scende se sbagli quelli facili. Le mani miste perdonano: un'azione giocata spesso dal GTO conta come corretta, anche se non è la sua preferita. Per riferimento, chi clicca a caso finisce intorno a 750-800, chi gioca sempre l'azione preferita dal GTO supera 1500. Gli <b>XP</b> non scendono mai: crescono con le decisioni, di più se sono difficili e se sei in serie.</p>
    <h3>Dati</h3>
    <button class="sottile" data-a="vai" data-s="profilo">Profili e backup</button><br>
    <button class="sottile pericolo" data-a="azzera">Azzera i progressi di questo profilo</button>
  </main>`;
}

const SCHERMATE = {
  home,
  'scegli-preflop': scegliPreflop,
  'scegli-postflop': scegliPostflop,
  'scegli-mano': scegliMano,
  'scegli-casuale': scegliCasuale,
  allena,
  mano: manoSchermata,
  range: rangeSchermata,
  statistiche,
  impostazioni,
  traguardi: traguardiSchermata,
  profilo: profiloSchermata,
  benvenuto,
};

function avatarScelta(attuale) {
  return `<div class="avatar-griglia">${P.AVATAR.map((a) => `<button class="avatar-op${a === attuale ? ' on' : ''}" data-a="avatar" data-v="${a}">${a}</button>`).join('')}</div>`;
}

function benvenuto() {
  const prof = P.profiloAttivo();
  return `<main class="scegli benvenuto">
    <h1>GTO Trainer</h1>
    <p class="aiuto">Allenati a giocare come la teoria dei giochi: scegli, guarda cosa fa il GTO, sali di livello.</p>
    <h3>Come ti chiami?</h3>
    <input class="campo" id="nome-profilo" maxlength="24" value="${S.nomeBozza ?? (prof.nome === 'Giocatore' ? '' : prof.nome)}" placeholder="Il tuo nome al tavolo" autocomplete="nickname">
    <h3>Scegli un avatar</h3>
    ${avatarScelta(S.avatarScelto || prof.avatar)}
    <button class="grande" data-a="salva-profilo">Inizia</button>
    <button class="sottile" data-a="importa">Ho già un backup: caricalo</button>
    <input type="file" id="file-backup" accept=".json,application/json" hidden>
  </main>`;
}

function profiloSchermata() {
  const prof = P.profiloAttivo();
  const elenco = P.elencoProfili();
  const fmtData = (t) => (t ? new Date(t).toLocaleDateString('it-IT') : 'mai');
  return `${barraSu('Profilo')}
  <main class="scegli">
    <div class="profilo-grande"><span class="avatar">${S.avatarScelto || prof.avatar}</span>
      <input class="campo" id="nome-profilo" maxlength="24" value="${S.nomeBozza ?? prof.nome}"></div>
    ${avatarScelta(S.avatarScelto || prof.avatar)}
    <button class="grande" data-a="salva-profilo">Salva nome e avatar</button>

    <h3>Backup dei progressi</h3>
    <p class="aiuto">I progressi si salvano da soli su questo dispositivo. Per non perderli (cambio telefono, pulizia del browser) o per portarli dal PC al telefono, salva un file di backup e caricalo dall'altra parte. Ultimo backup: <b>${fmtData(prof.ultimoBackup)}</b>.</p>
    <div class="due">
      <button class="riquadro" data-a="esporta">💾 Salva backup</button>
      <button class="riquadro" data-a="importa">📂 Carica backup</button>
    </div>
    <input type="file" id="file-backup" accept=".json,application/json" hidden>
    <p class="aiuto">${S.persistente ? '✅ Il browser ha promesso di non cancellare i dati di questa app.' : 'Su iPhone, finché l\'app non è installata nella schermata Home, Safari può cancellare i dati dei siti che non apri da 7 giorni: installala o salva un backup.'}</p>

    <h3>Profili su questo dispositivo</h3>
    <ul class="profili">${elenco.map((p) => {
      const r = P.riassuntoProfilo(P.datiDi(p.id));
      return `<li class="${p.id === prof.id ? 'attivo' : ''}">
        <span class="avatar">${p.avatar}</span>
        <span class="pr-testo"><b>${p.nome}</b><small>Livello ${r.livello} · ${r.decisioni} decisioni</small></span>
        ${p.id === prof.id ? '<small>in uso</small>' : `<button class="chip" data-a="usa-profilo" data-id="${p.id}">Usa</button>`}
        ${elenco.length > 1 ? `<button class="chip pericolo" data-a="elimina-profilo" data-id="${p.id}" aria-label="Elimina">✕</button>` : ''}
      </li>`;
    }).join('')}</ul>
    <button class="sottile" data-a="nuovo-profilo">+ Nuovo profilo (per un amico, o per ricominciare da zero)</button>
  </main>`;
}

async function esporta() {
  const testo = P.esportaProfilo();
  const prof = P.profiloAttivo();
  const giorno = new Date().toISOString().slice(0, 10);
  const nomeFile = `GTO-Trainer-${prof.nome.replace(/[^\w-]+/g, '_')}-${giorno}.json`;
  const file = typeof File !== 'undefined' ? new File([testo], nomeFile, { type: 'application/json' }) : null;
  // sul telefono: menu Condividi (WhatsApp, Drive, File...); altrove: download
  if (file && navigator.canShare?.({ files: [file] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
    try { await navigator.share({ files: [file], title: 'Backup GTO Trainer' }); avviso('Backup pronto', `Hai condiviso <b>${nomeFile}</b>. Tienilo in un posto sicuro (Drive, File, una chat con te stesso).`); return; } catch (e) { if (e?.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(new Blob([testo], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nomeFile;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  avviso('Backup salvato', `File <b>${nomeFile}</b> nei download. Per portarlo sul telefono: Profilo → Carica backup.`);
}

function importa() {
  const input = document.getElementById('file-backup');
  input.onchange = async () => {
    const f = input.files?.[0];
    if (!f) return;
    try {
      const testo = await f.text();
      const nome = JSON.parse(testo)?.profilo?.nome;
      const esiste = P.elencoProfili().some((p) => p.nome === nome);
      const sostituisci = esiste && confirm(`Esiste già un profilo "${nome}" qui. Vuoi sostituirlo con il backup? (Annulla = tienili tutti e due)`);
      const prof = P.importaProfilo(testo, { sostituisci });
      S.avatarScelto = null;
      vai('home');
      avviso('Backup caricato', `Bentornato, <b>${prof.nome}</b>: livello ${P.livello().n}, ELO ${P.eloMedio()}.`);
    } catch (e) {
      avviso('Non riesco a caricarlo', e.message || 'File non valido.');
    }
  };
  input.click();
}

function avviso(titolo, testo) {
  S.popup = { titolo, testo: `<p>${testo}</p>` };
  disegna();
}

function traguardiSchermata() {
  const d = P.stato();
  const presi = d.traguardi || {};
  const ordine = { oro: 0, argento: 1, bronzo: 2 };
  const lista = [...TRAGUARDI].sort((a, b) => (presi[b.id] ? 1 : 0) - (presi[a.id] ? 1 : 0) || ordine[a.livello] - ordine[b.livello]);
  return `${barraSu('Traguardi', `<span class="pill">${Object.keys(presi).length}/${TRAGUARDI.length}</span>`)}
  <main class="scegli">
    <ul class="traguardi">${lista.map((t) => {
      let pr = { ora: 0, obiettivo: 1 };
      try { pr = t.progresso(d); } catch (e) { /* stato strano */ }
      const pct = Math.max(0, Math.min(1, pr.obiettivo ? pr.ora / pr.obiettivo : 0));
      return `<li class="tr-${t.livello}${presi[t.id] ? ' preso' : ''}">
        <span class="tr-icona">${t.icona}</span>
        <span class="tr-testo"><b>${t.nome}</b><small>${t.descrizione}</small>
        ${presi[t.id] ? `<small class="tr-data">Sbloccato il ${new Date(presi[t.id]).toLocaleDateString('it-IT')}</small>` : `<span class="tr-barra"><i style="width:${pct * 100}%"></i></span>`}</span>
        <span class="tr-liv">${t.livello}</span>
      </li>`;
    }).join('')}</ul>
  </main>`;
}

// ------------------------------------------------------------------ eventi
app.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]');
  if (!el || el.disabled) return;
  const a = el.dataset.a;
  if (a === 'chiudi-popup') { if (e.target === el) { S.popup = null; disegna(); } return; }
  if (a === 'home') return vai('home', { ripasso: false, casuale: false });
  if (a === 'vai') return vai(el.dataset.s);
  if (a === 'filtro') {
    const [g, k] = el.dataset.g.split('.');
    if (g === 'range') S.rangeVista[k] = el.dataset.v;
    else S.filtri[g][k] = el.dataset.v;
    return disegna();
  }
  if (a === 'inizia') {
    const m = el.dataset.m;
    S.ripasso = false;
    if (m === 'casuale') {
      S.casuale = true;
      S.sessione = { n: 0, punti: 0 };
      return prossimoCasuale();
    }
    S.casuale = false;
    S.sessione = { n: 0, punti: 0 };
    if (m === 'mano') return iniziaMano();
    S.corrente = nuovoSpot(m);
    return vai('allena');
  }
  if (a === 'scegli') return scegli(el.dataset.id);
  if (a === 'avanti') return avanti();
  if (a === 'griglia') { S.mostraGriglia = !S.mostraGriglia; return disegna(); }
  if (a === 'ripassa') { S.ripasso = true; S.sessione = { n: 0, punti: 0 }; return prossimoRipasso(); }
  if (a === 'scegli-mano') return scegliMano2(el.dataset.id);
  if (a === 'continua-mano') return continuaMano();
  if (a === 'avatar') {
    S.avatarScelto = el.dataset.v;
    S.nomeBozza = document.getElementById('nome-profilo')?.value;
    return disegna();
  }
  if (a === 'salva-profilo') {
    const nome = document.getElementById('nome-profilo')?.value || '';
    const eraNuovo = P.profiloAttivo().nuovo;
    P.modificaProfilo({ nome, avatar: S.avatarScelto });
    S.avatarScelto = null;
    S.nomeBozza = undefined;
    if (eraNuovo) return vai('home');
    return avviso('Fatto', 'Profilo aggiornato.');
  }
  if (a === 'esporta') return esporta();
  if (a === 'importa') return importa();
  if (a === 'usa-profilo') { P.cambiaProfilo(el.dataset.id); S.avatarScelto = null; return vai('home'); }
  if (a === 'nuovo-profilo') {
    const nome = prompt('Nome del nuovo profilo?');
    if (nome == null) return;
    P.creaProfilo(nome.trim() || 'Giocatore', P.AVATAR[Math.floor(Math.random() * P.AVATAR.length)]);
    return vai('home');
  }
  if (a === 'elimina-profilo') {
    const p = P.elencoProfili().find((x) => x.id === el.dataset.id);
    if (p && confirm(`Eliminare il profilo "${p.nome}" e tutti i suoi progressi? Non si può annullare (a meno che tu non abbia un backup).`)) {
      P.eliminaProfilo(p.id);
      return disegna();
    }
    return;
  }
  if (a === 'azzera') {
    if (confirm(`Vuoi davvero cancellare XP, ELO e statistiche del profilo "${P.profiloAttivo().nome}"?`)) { P.azzera(); vai('home'); }
  }
});

app.addEventListener('change', (e) => {
  const el = e.target.closest('[data-a="imp"]');
  if (el) P.impostazione(el.dataset.k, el.checked);
});

registraPWA();
P.chiediSpazioPersistente().then((ok) => { S.persistente = ok; });
disegna();
