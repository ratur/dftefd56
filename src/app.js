// GTO Trainer: schermate e flusso dell'allenamento.
import { strategiaFlopDaLibreria } from './solver/libreria.js';
import * as P from './progressi.js';
import { generaSpotPreflop, creaSpot, strategiaCache, rangeDiArrivo, TIPI, spotDelloStack, leggiStack, stackDisponibili, stackFunziona } from './allenamento/preflop.js';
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
import { SBLOCCHI, classiTema, classeCornice } from './sblocchi.js';
import {
  badgeFascia, graficoElo, selettoreGrafico, mappaSituazioni, rigaPerdita, pannelloMissioni,
  schermataPromozione, riepilogoSessione, grigliaSblocchi, avvisoSblocco,
} from './ui/progressione.js';
import * as M from './percorso/motore.js';
import * as E from './percorso/energia.js';
import { comeSiVincono } from './percorso/premi.js';
import { PAREGGIO } from './percorso/generatori.js';
import * as UP from './ui/percorso.js';
import { ADESIVI } from './ui/personaggi.js';

const app = document.getElementById('app');
const S = {
  schermata: 'mappa', // si parte dal Percorso; l'allenamento libero è 'home'
  filtri: { preflop: { tipo: 'tutti', posizione: 'tutte', stack: '100' }, postflop: { strada: 'tutte', ruolo: 'tutti', giocatori: 'tutti', stack: '100', rilancio: 'no' }, mano: { posizione: 'tutte', stack: '100' }, casuale: { preflop: 'si', postflop: 'si', mano: 'si' } },
  casuale: false, // modalità casuale: pesca da tutte e tre le modalità
  corrente: null, // spot in gioco
  risposta: null, // esito dell'ultima scelta
  mostraGriglia: false,
  ripasso: false,
  mano: null, // stato della mano completa
  passoMano: null, // ultimo risultato di avanza()
  rangeVista: { tipo: 'rfi', hero: 'UTG', villain: null, stack: '100' },
  popup: null, // popup in vista: { tipo: 'testo' | 'promo' | 'sessione' | 'sblocco' | 'missioni', ... }
  coda: [], // popup in attesa, in ordine
  gruppo: null, // allenamento mirato su un gruppo di situazioni (id di P.GRUPPI)
  modoGrafico: 'medio',
  espScelta: null, // risposta alla domanda sull'esperienza, prima del test
  test: null, // test iniziale in corso: { T, es, i, risposta, esito, selezione }
  lez: null, // lezione in corso: { L, scheda, sess, es, i, risposta, esito, selezione, serie }
  fine: null, // esito dell'ultima lezione, per la schermata di fine
  esitoTest: null,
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
  if (CON_NAV.includes(schermata)) S.tabPrima = schermata;
  Object.assign(S, { schermata, risposta: null, mostraGriglia: false }, extra);
  disegna();
  window.scrollTo(0, 0);
}

// Le quattro schermate principali, con la barra di navigazione in basso
const SCHEDE_NAV = [
  ['mappa', '🗺️', 'Percorso'],
  ['home', '🎯', 'Allenamento'],
  ['album', '🎴', 'Adesivi'],
  ['profilo', '👤', 'Profilo'],
];
const CON_NAV = SCHEDE_NAV.map(([id]) => id);
// Schermate con lo sfondo da casinò (sala.css); in quelle "quiete" è più buio, per leggere bene
const SALA_QUIETA = ['pc-lezione', 'pc-test'];
const SALA = ['mappa', 'album', 'premium', 'pc-benvenuto', 'pc-risultato', 'pc-fine', ...SALA_QUIETA];

function navGiu() {
  return `<nav class="nav-giu" aria-label="Sezioni">${SCHEDE_NAV.map(([id, ic, nome]) => `<button class="${S.schermata === id ? 'on' : ''}" data-a="tab" data-v="${id}" ${S.schermata === id ? 'aria-current="page"' : ''}><span aria-hidden="true">${ic}</span><small>${nome}</small></button>`).join('')}</nav>`;
}

function disegna() {
  if ((S.schermata === 'home' || S.schermata === 'mappa') && P.profiloAttivo()?.nuovo) S.schermata = 'benvenuto';
  // prima volta nel Percorso (profilo nuovo o di prima): la domanda sull'esperienza
  if (S.schermata === 'mappa' && !P.stato().percorso?.esperienza) S.schermata = 'pc-benvenuto';
  const f = SCHERMATE[S.schermata] || SCHERMATE.mappa;
  applicaTema();
  document.body.classList.toggle('sala', SALA.includes(S.schermata));
  document.body.classList.toggle('sala-quieta', SALA_QUIETA.includes(S.schermata));
  const nav = CON_NAV.includes(S.schermata);
  app.classList.toggle('con-nav', nav);
  app.innerHTML = f() + (nav ? navGiu() : '') + (S.popup ? popupHtml() : '');
  if (S.popup?.tipo === 'missioni') chiudiDaSolo(S.popup);
  if (S.popup?.tipo === 'pubblicita') avviaPubblicita(S.popup);
  if (S.schermata === 'home') {
    const b = document.getElementById('installa');
    if (b) preparaInstallazione(b);
  }
}

function barraSu(titolo, destra = '', { indietro = 'indietro' } = {}) {
  return `<header class="barra-su">
    ${indietro ? `<button class="indietro" data-a="${indietro}" aria-label="Indietro">‹</button>` : ''}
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
    <div class="tab-testa"><h1>Allenamento libero</h1><small>Tutte le situazioni, votate dal GTO</small></div>
    <button class="chi-sono" data-a="vai" data-s="profilo"><span class="avatar">${prof.avatar}</span><b>${prof.nome}</b><small>Profilo ›</small></button>
    <section class="profilo">
      <div class="livello-tondo"><span>${lv.n}</span></div>
      <div class="profilo-testo">
        <div class="titolo-liv">${lv.titolo}</div>
        <div class="xp"><div class="xp-pieno" style="width:${(lv.dentro / lv.serve) * 100}%"></div></div>
        <small>${lv.dentro} / ${lv.serve} XP al livello ${lv.n + 1}</small>
      </div>
      <div class="elo-box"><b>${elo}</b><small>ELO medio</small></div>
    </section>
    <div class="fascia-home" data-a="vai" data-s="statistiche">${badgeFascia(P.fasciaUfficiale('medio'), { provvisorio: tot < P.DECISIONI_PROVVISORIO })}</div>
    <section class="giornata">
      <div class="anello" style="--p:${ob * 360}deg"><span>${oggi}</span></div>
      <div>
        <b>${oggi >= P.OBIETTIVO_GIORNO ? 'Obiettivo di oggi fatto!' : `Obiettivo di oggi: ${P.OBIETTIVO_GIORNO} decisioni`}</b>
        <small>🔥 ${d.giorniDiFila || 0} ${d.giorniDiFila === 1 ? 'giorno' : 'giorni'} di fila · serie migliore ${d.serieMigliore}</small>
      </div>
    </section>
    ${serveBackup ? `<button class="avviso-backup" data-a="vai" data-s="profilo">💾 Hai ${tot} decisioni: salva un backup del profilo, così non le perdi se cambi telefono.</button>` : ''}
    ${missioniMini()}
    <section class="modi">
      ${modo('preflop', '🂡', 'Preflop', 'Aperture, difese, 3bet e 4bet per posizione', d.elo.preflop, d.partite.preflop)}
      ${modo('postflop', '🃏', 'Postflop', 'Flop, turn e river: c-bet, difese, rilanci', d.elo.postflop, d.partite.postflop)}
      ${modo('mano', '♠', 'Mano completa', 'Una mano intera a 6: gli avversari giocano da soli', d.elo.mano, d.partite.mano)}
      ${modo('casuale', '🎲', 'Casuale', 'Situazioni a sorpresa (e più spesso i tuoi punti deboli)', P.eloMedio(), tot)}
    </section>
    ${prossimoSbloccoHtml()}
    <section class="altri">
      <button class="riquadro" data-a="ripassa" ${d.errori.length ? '' : 'disabled'}>📚 Ripassa errori <small class="${d.errori.length ? '' : 'zero'}">${d.errori.length}</small></button>
      <button class="riquadro" data-a="vai" data-s="range">🔢 Tabelle range</button>
      <button class="riquadro" data-a="vai" data-s="statistiche">📊 Statistiche</button>
      <button class="riquadro" data-a="vai" data-s="traguardi">🏅 Traguardi <em>${Object.keys(d.traguardi || {}).length}/${TRAGUARDI.length}</em></button>
      <button class="riquadro" data-a="vai" data-s="impostazioni">⚙️ Impostazioni</button>
    </section>
    <button id="installa" class="installa" hidden>Installa l'app</button>
    <p class="nota">Preflop: range calcolati da un solver preflop (6-max, con un modello di realizzazione dell'equity) a 40, 60, 100 e 150bb. Turn e river testa a testa: risolti dal vivo dal solver. Flop: dalla libreria dei flop risolti quando c'è il flop giusto, altrimenti strategia approssimata. Piatti a tre: approssimati.</p>
  </main>`;
}

function modo(id, icona, nome, desc, elo, partite) {
  return `<button class="modo" data-a="vai" data-s="scegli-${id}">
    <span class="icona">${icona}</span>
    <span class="modo-testo"><b>${nome}</b><small>${desc}</small></span>
    <span class="modo-elo">${elo}${badgeFascia(P.fasciaUfficiale(P.MODI[id] ? id : 'medio'), { piccolo: true, provvisorio: partite < P.DECISIONI_PROVVISORIO })}</span>
  </button>`;
}

// missioni di oggi in poche righe: tocca per la schermata completa
function missioniMini() {
  const m = P.missioni();
  const fatte = m.giornaliere.filter((x) => x.completata).length;
  const riga = (x) => `<li class="${x.completata ? 'fatta' : ''}"><span>${x.completata ? '✓ ' : ''}${x.titolo}</span><i><b style="width:${Math.min(100, (x.fatto / Math.max(1, x.obiettivo)) * 100)}%"></b></i><small>${x.fatto}/${x.obiettivo}</small></li>`;
  return `<div class="missioni-mini" data-a="vai" data-s="missioni" role="button" tabindex="0">
    <div class="mm-testa"><b>🎯 Missioni di oggi</b><small>${fatte}/${m.giornaliere.length} · tutte ›</small></div>
    <ul>${m.giornaliere.map(riga).join('')}</ul>
  </div>`;
}

const NOME_TIPO_SBLOCCO = { tavolo: 'tavolo', dorso: 'dorso', avatar: 'avatar', cornice: 'cornice' };
function prossimoSbloccoHtml() {
  const s = P.prossimoSblocco();
  if (!s) return '<button class="prossimo-sblocco" data-a="vai" data-s="personalizza">🎨 Hai sbloccato tutto: <b>Personalizza</b></button>';
  return `<button class="prossimo-sblocco" data-a="vai" data-s="personalizza">🎁 Al livello ${s.livello}: <b>${s.nome}</b> <small>(${NOME_TIPO_SBLOCCO[s.tipo]}) · Personalizza ›</small></button>`;
}

function missioniSchermata() {
  const m = P.missioni();
  return `${barraSu('Missioni')}
  <main class="scegli">
    ${pannelloMissioni(m)}
    <p class="aiuto">Tre missioni nuove ogni giorno (una sul tuo punto debole, quando ce n'è uno) e una per la settimana. Le decisioni contano in qualsiasi modalità; gli XP arrivano appena la missione è completa.</p>
  </main>`;
}

function personalizza() {
  const lv = P.livello().n;
  const prof = P.profiloAttivo();
  const avatarId = SBLOCCHI.find((s) => s.tipo === 'avatar' && s.anteprima === prof.avatar)?.id;
  return `${barraSu('Personalizza', `<span class="pill">Livello ${lv}</span>`)}
  <main class="scegli personalizza">
    <div class="anteprima-tema">
      <span class="avatar ${classeCornice(P.tema().cornice)}">${prof.avatar}</span>
      <div class="carta coperta"></div><div class="carta coperta"></div>
      <div class="feltro mini-feltro"></div>
    </div>
    <p class="aiuto">Tavoli, dorsi delle carte, avatar e cornici si sbloccano salendo di livello. Tocca per usarli.</p>
    ${grigliaSblocchi(SBLOCCHI, lv, { ...P.tema(), avatar: avatarId })}
  </main>`;
}

// classi del tema sul body, senza toccare le altre
function applicaTema() {
  const b = document.body;
  if (!b) return;
  const voglio = classiTema(P.tema()).split(' ').filter(Boolean);
  for (const c of [...b.classList]) if (/^(tavolo|dorso|cornice)-/.test(c) && !voglio.includes(c)) b.classList.remove(c);
  for (const c of voglio) b.classList.add(c);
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
    <h3>Stack</h3>
    <div class="chips">${chipStackPreflop('preflop.stack', f.stack)}</div>
    <p class="aiuto">${aiutoPreflop(f)}</p>
    <button class="grande" data-a="inizia" data-m="preflop">Inizia</button>
  </main>`;
}

// Stack preflop che il motore dei range sa calcolare: 100bb per primo, poi gli altri in ordine
// (come nei filtri del postflop). Se il motore non conosce ancora uno stack, il chip non c'è.
function stackPreflop() {
  const l = stackDisponibili().filter((s) => s === 100 || stackFunziona(s));
  return [100, ...l.filter((s) => s !== 100).sort((a, b) => a - b)];
}

function chipStackPreflop(gruppo, scelto) {
  const attivo = String(leggiStack(scelto) ?? 100);
  return stackPreflop().map((s) => chip(gruppo, String(s), `${s}bb`, attivo === String(s))).join('');
}

const AIUTO_STACK = {
  40: 'A 40bb si apre più piccolo, la 4bet è direttamente all-in e le mani speculative valgono meno.',
  60: 'A 60bb la 4bet è piccola e dopo resta solo l\'all-in; le mani speculative valgono un po\' meno che a 100bb.',
  150: 'A 150bb 3bet e 4bet sono più grosse, le mani speculative e la posizione valgono di più, quelle dominate soffrono.',
};

function aiutoPreflop(f) {
  const st = leggiStack(f.stack) ?? 100;
  const n = spotDelloStack(st).filter((s) => (f.tipo === 'tutti' || s.tipo === f.tipo) && (f.posizione === 'tutte' || s.hero === f.posizione)).length;
  if (!n) return 'Nessuna situazione con questi filtri (es. dal BB non si apre mai): userò tutte le situazioni.';
  return `${n} situazioni diverse. Le mani al bordo del range escono più spesso: sono quelle che si sbagliano.${AIUTO_STACK[st] ? ' ' + AIUTO_STACK[st] : ''}`;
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
    <h3>Stack</h3>
    <div class="chips">${[['100', '100bb'], ['40', '40bb'], ['60', '60bb'], ['150', '150bb']].map(([k, n]) => chip('postflop.stack', k, n, String(f.stack) === k)).join('')}</div>
    <h3>Di fronte a un rilancio</h3>
    <div class="chips">${[['no', 'Tutti gli spot'], ['si', 'Solo contro rilanci e 3bet']].map(([k, n]) => chip('postflop.rilancio', k, n, f.rilancio === k)).join('')}</div>
    <p class="aiuto">Piatti rilanciati singoli e 3bet, in e fuori posizione. Turn e river testa a testa li risolve il solver; il flop usa la libreria dei flop risolti quando c'è il flop giusto. A tre si punta molto meno e quasi solo per valore: lì la strategia è approssimata.</p>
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
    <h3>Stack</h3>
    <div class="chips">${[['100', '100bb'], ['40', '40bb'], ['60', '60bb'], ['150', '150bb']].map(([k, n]) => chip('mano.stack', k, n, String(f.stack) === k)).join('')}</div>
    <p class="aiuto">Si gioca una mano intera a 6. Gli avversari giocano secondo la strategia GTO (preflop dai range, postflop con l'approssimazione). A ogni tua decisione vedi cosa avrebbe fatto il GTO; a fine mano la tua aderenza.</p>
    <button class="grande" data-a="inizia" data-m="mano">Distribuisci</button>
  </main>`;
}

// ------------------------------------------------------------------ allenamento (preflop/postflop/ripasso)
// Allenamento mirato: uno spot del gruppo di situazioni (vedi P.gruppoDi). null se il gruppo non
// si può generare come spot singolo (mani complete, altro): chi chiama ripiega sulla modalità.
const caso = (lista) => lista[Math.floor(Math.random() * lista.length)];
const GRUPPI_MANO = ['mano-preflop', 'mano-postflop', 'mano-river'];
function spotDiGruppo(id) {
  const pre = (tipo, posizioni) => {
    const ok = spotValidi().filter((s) => s.tipo === tipo && (!posizioni || posizioni.includes(s.hero)));
    const hero = ok.length ? caso([...new Set(ok.map((s) => s.hero))]) : 'tutte';
    return spotDaPreflop(generaSpotPreflop({ tipo, posizione: hero }));
  };
  const post = (strada, ruolo) => spotDaPostflop(generaSpotPostflop(Math.random, ruolo ? { strada, ruolo } : { strada }));
  switch (id) {
    case 'pre-apertura': return pre('rfi', ['UTG', 'HJ', 'CO']);
    case 'pre-rubata': return pre('rfi', ['BTN', 'SB']);
    case 'pre-difesa-bb': return pre('vsOpen', ['BB']);
    case 'pre-contro-apertura': return pre('vsOpen', ['UTG', 'HJ', 'CO', 'BTN', 'SB']);
    case 'pre-vs3bet': return pre('vs3bet');
    case 'pre-vs4bet': return pre('vs4bet');
    case 'pre-squeeze': return pre(Math.random() < 0.6 ? 'squeeze' : 'vsSqueeze');
    case 'post-cbet': return post('flop', 'aggressore');
    case 'post-difesa': return post('flop', 'difensore');
    case 'post-turn-attacco': return post('turn', 'aggressore');
    case 'post-turn-difesa': return post('turn', 'difensore');
    case 'river': return post('river');
    case 'multiway':
      try { return spotDaPostflop(generaSpotMultiway(Math.random, {})); } catch (e) { return null; }
    default: return null;
  }
}

// il gruppo si può pescare con questi filtri della modalità casuale?
function gruppoInCasuale(id, f) {
  if (id.startsWith('pre-')) return f.preflop === 'si';
  if (GRUPPI_MANO.includes(id)) return f.mano === 'si';
  if (id === 'altro') return false;
  return f.postflop === 'si';
}

function nuovoSpot(modo) {
  if (S.gruppo) {
    const c = spotDiGruppo(S.gruppo);
    if (c) return c;
  }
  if (S.casuale) {
    if (modo === 'preflop') return spotDaPreflop(generaSpotPreflop({}));
    return spotDaPostflop(Math.random() < 0.15 ? generaSpotMultiway(Math.random, {}) : generaSpotPostflop(Math.random, {}));
  }
  if (modo === 'preflop') {
    const f = S.filtri.preflop;
    return spotDaPreflop(generaSpotPreflop({ tipo: f.tipo, posizione: f.posizione, stack: f.stack }));
  }
  const f = S.filtri.postflop;
  const filtro = {};
  if (f.strada !== 'tutte') filtro.strada = f.strada;
  if (f.ruolo !== 'tutti') filtro.ruolo = f.ruolo;
  filtro.stack = Number(f.stack) || 100;
  if (f.rilancio === 'si') filtro.rilancio = true;
  const multi = f.rilancio !== 'si' && (f.giocatori === '3' || (f.giocatori === 'tutti' && Math.random() < 0.2));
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
    strada: 'preflop',
    numeroGiocatori: 2,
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
    strada: sit.strada,
    numeroGiocatori: g.numeroGiocatori || 2,
    difficoltaExtra: bonusStrada,
    ripasso: { tipo: 'postflop', gen: g },
  };
  if (!multi && (sit.strada === 'river' || sit.strada === 'turn')) chiediSolver(c, sit);
  if (!multi && sit.strada === 'flop') chiediLibreria(c, sit);
  return c;
}

// Flop testa a testa: se nella libreria c'è un flop risolto vicino, la strategia viene da lì.
function chiediLibreria(c, sit) {
  strategiaFlopDaLibreria(sit, { base: './dati/flop/' }).then((res) => {
    if (!res || !res.freq || !res.azioni?.length) return;
    if (S.corrente !== c || S.risposta) return;
    c.azioni = res.azioni;
    c.freq = res.freq;
    c.spiegazione = spiegaLibreria(res, c.spiegazione);
    c.daSolver = true;
    if (S.schermata === 'allena') disegna();
  }).catch(() => {});
}

function spiegaLibreria(res, prima) {
  const flop = res.esatto ? 'questo flop' : `un flop molto simile (${res.flopUsato})`;
  return `Strategia del solver presa dalla libreria dei flop risolti: ${flop}, calcolato di notte con i range di questa situazione. ${prima || ''}`;
}

function chiediSolver(c, sit) {
  c.inAttesa = true;
  risolviPerHero(sit).then((res) => {
    c.inAttesa = false;
    if (res) {
      c.azioni = res.azioni;
      c.freq = res.freq;
      c.spiegazione = spiegaSoluzione(res);
      c.ev = evDelle(res.ev, c.azioni);
      c.daSolver = true;
    }
    if (S.corrente === c && !S.risposta && S.schermata === 'allena') disegna();
  });
}

// EV in bb del solver, solo per le azioni proposte (null se mancano)
function evDelle(ev, azioni) {
  if (!ev) return null;
  const out = {};
  for (const a of azioni || []) if (Number.isFinite(ev[a.id])) out[a.id] = ev[a.id];
  return Object.keys(out).length ? out : null;
}

function spotDaRipasso(r) {
  if (r.tipo === 'preflop') return spotDaPreflop(creaSpot(r.spot, r.mano, r.carte));
  return spotDaPostflop(r.gen);
}

function allena() {
  const c = S.corrente;
  const r = S.risposta;
  const nomeGruppo = S.gruppo && P.GRUPPI.find((g) => g.id === S.gruppo)?.nome;
  const modoNome = S.ripasso ? 'Ripasso' : nomeGruppo ? `🎯 ${nomeGruppo}` : S.casuale ? `🎲 ${P.MODI[c.modo]}` : P.MODI[c.modo];
  const elo = P.stato().elo[c.modo];
  return `${barraSu(modoNome, `<span class="pill">ELO ${elo}</span><span class="pill">🔥${P.stato().serie}</span>`)}
  <main class="allena">
    ${tavolo({ posti: c.posti, heroPos: c.heroPos, board: c.board, pot: c.pot, mieCarte: c.carte })}
    <div class="situazione">
      ${c.storia?.length ? `<div class="storia">${c.storia.map((x) => `<span>${x}</span>`).join('')}</div>` : ''}
      <p>${c.descrizione}</p>
      ${c.texture ? `<small class="tex">Board: ${c.texture}</small>` : ''}
      ${c.daSolver ? '<small class="solver">⚡ Risolto dal solver</small>' : ''}
      ${c.multi ? '<small class="solver">👥 Piatto a tre</small>' : ''}
      ${c.debole ? `<small class="solver">🎯 Punto debole: ${c.debole}</small>` : ''}
    </div>
    ${r ? rispostaHtml(c, r) : c.inAttesa ? attesaHtml(c.azioni) : `<div class="azioni">${c.azioni.map((a) => `<button class="azione az-${a.id}" data-a="scegli" data-id="${a.id}">${a.etichetta}</button>`).join('')}</div>`}
    ${barraSessione()}
  </main>`;
}

// blocco da 20 in corso: "7/20" con la precisione
function barraSessione() {
  const s = P.statoSessione();
  const prec = s.precisione == null ? '–' : `${Math.round(s.precisione * 100)}%`;
  return `<div class="sessione"><div class="sess-testo"><span>Blocco <b>${s.n}/${s.su}</b></span><span>precisione ${prec}</span></div><div class="sess-barra"><i style="width:${(s.n / s.su) * 100}%"></i></div></div>`;
}

// riga sotto il voto: perdita in bb, ELO, badge provvisorio
function premiHtml(r) {
  const elo = `ELO ${r.deltaElo >= 0 ? '+' : '−'}${Math.abs(r.deltaElo)}`;
  return `<span class="premi">${rigaPerdita(r.perditaBb, r.perditaStimata)}<span>+${r.xp} XP</span><span class="${r.deltaElo > 0 ? 'pg-su' : r.deltaElo < 0 ? 'pg-giu' : ''}">${elo}</span>${r.provvisorio ? '<span class="pg-provv">provvisorio</span>' : ''}</span>`;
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
      ${premiHtml(r)}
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
    pot: c.pot,
    strada: c.strada,
    numeroGiocatori: c.numeroGiocatori,
  };
  if (c.daSolver && c.ev) voce.ev = c.ev;
  const r = P.registra(voce);
  r.scelta = id;
  S.risposta = r;
  if (S.ripasso && (r.esito === 'perfetto' || r.esito === 'corretto')) P.togliErrore(S.indiceRipasso);
  contaPerPubblicita(r);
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
  accodaPopup(r);
}

// Coda dei popup dopo una risposta, in quest'ordine: cambio di fascia → voto del blocco da 20 →
// oggetti sbloccati → missioni completate (leggero, si chiude da solo) → livello, obiettivo e traguardi.
function accodaPopup(r) {
  const coda = [];
  if (r.cambioFascia && nuovoCambioFascia(r)) coda.push({ tipo: 'promo', fasciaPrima: r.fasciaPrima, fasciaDopo: r.fasciaDopo, direzione: r.cambioFascia, piazzamento: r.piazzamento });
  if (r.sessione) coda.push({ tipo: 'sessione', riepilogo: r.sessione });
  if (r.pubblicita) coda.push({ tipo: 'pubblicita', scopo: 'allenamento' });
  if (r.sblocchi?.length) coda.push({ tipo: 'sblocco', elenco: r.sblocchi });
  if (r.missioni?.length) coda.push({ tipo: 'missioni', elenco: r.missioni });
  const voci = [];
  if (r.salitoDiLivello) {
    voci.push({ titolo: `Livello ${r.salitoDiLivello}!`, testo: `Ora sei: <b>${P.titoloDi(r.salitoDiLivello)}</b>` });
  }
  if (r.obiettivoAppenaRaggiunto) voci.push({ titolo: 'Obiettivo di oggi!', testo: `${P.OBIETTIVO_GIORNO} decisioni fatte: +${P.XP_OBIETTIVO_GIORNO} XP bonus.` });
  else if (r.serie && r.serie % 10 === 0) voci.push({ titolo: `Serie di ${r.serie}!`, testo: 'Le serie danno XP in più (fino a +50%).' });
  for (const t of r.traguardi || []) {
    voci.push({ titolo: `${t.icona} ${t.nome}`, testo: `Traguardo ${t.livello} sbloccato: ${t.descrizione}<br><b>+${P.XP_TRAGUARDO[t.livello]} XP</b>` });
  }
  if (voci.length) coda.push({ tipo: 'testo', titolo: voci[0].titolo, testo: voci.map((v, i) => (i ? `<h4>${v.titolo}</h4>` : '') + `<p>${v.testo}</p>`).join('') });
  if (!coda.length) return;
  if (r.salitoDiLivello || r.traguardi?.length || r.cambioFascia === 'su' || r.sblocchi?.length) setTimeout(() => suono('livello'), 250);
  S.coda.push(...coda);
  if (!S.popup) S.popup = S.coda.shift();
}

// Allenamento libero con l'anteprima della monetizzazione accesa: ogni tot decisioni una
// "pubblicità" di prova (finta, 10 s). Spenta: non fa niente.
function contaPerPubblicita(r) {
  const d = P.stato();
  if (!E.monetizzazioneAttiva(d)) return;
  r.pubblicita = E.contaAllenamento(d);
  P.salva();
}

// Vicino al confine di una fascia l'ELO può salire e scendere più volte di fila: ogni salita o
// discesa verso una certa fascia si festeggia (o si segnala) una volta sola per apertura dell'app.
const cambiFasciaVisti = new Set();
function nuovoCambioFascia(r) {
  const chiave = `${P.profiloAttivo()?.id}:${r.modo || ''}:${r.cambioFascia}:${r.fasciaDopo?.id}`;
  if (cambiFasciaVisti.has(chiave)) return false;
  cambiFasciaVisti.add(chiave);
  return true;
}

function prossimoPopup() {
  if (S.popup?.intervallo) clearInterval(S.popup.intervallo);
  S.popup = S.coda.shift() || null;
}

// Pubblicità di prova: conto alla rovescia di PUBBLICITA_SECONDI; ogni secondo si ridisegna solo
// il suo riquadro (il resto della pagina resta com'è).
function avviaPubblicita(p) {
  if (p.intervallo) return;
  if (p.secondi == null) p.secondi = E.PUBBLICITA_SECONDI;
  if (p.secondi <= 0) return;
  p.intervallo = setInterval(() => {
    if (S.popup !== p) { clearInterval(p.intervallo); return; }
    p.secondi = Math.max(0, p.secondi - 1);
    if (p.secondi === 0) clearInterval(p.intervallo);
    const el = app.querySelector('.pc-pubblicita');
    if (el) el.outerHTML = pubblicitaHtml(p);
  }, 1000);
}

function pubblicitaHtml(p) {
  const html = UP.pubblicitaProva(p.secondi ?? E.PUBBLICITA_SECONDI, { totale: E.PUBBLICITA_SECONDI, premio: E.ENERGIA.premioPubblicita });
  if (p.scopo !== 'allenamento') return html;
  // nell'allenamento non si vincono fiche: il bottone finale dice solo "continua"
  return html.replace(/Prendi \+\d+ fiche/, 'Continua ad allenarti');
}

// le missioni completate sono un avviso leggero: sparisce da solo dopo un po'
function chiudiDaSolo(p) {
  if (p.timer) return;
  p.timer = setTimeout(() => {
    if (S.popup !== p) return;
    prossimoPopup();
    disegna();
  }, 2600);
}

function popupHtml() {
  const p = S.popup;
  if (p.tipo === 'promo') return schermataPromozione(p);
  if (p.tipo === 'sessione') return riepilogoSessione(p.riepilogo);
  if (p.tipo === 'sblocco') return avvisoSblocco(p.elenco);
  if (p.tipo === 'energia') return UP.popupEnergiaFinita({ ...E.energia(P.stato()), costoLezione: E.ENERGIA.costoLezione, premioPubblicita: E.ENERGIA.premioPubblicita });
  if (p.tipo === 'pubblicita') return pubblicitaHtml(p);
  if (p.tipo === 'missioni') {
    return `<div class="velo velo-leggero" data-a="chiudi-popup"><div class="popup toast-missioni" data-a="chiudi-popup">
      <h3>${p.elenco.length > 1 ? 'Missioni completate!' : 'Missione completata!'}</h3>
      ${p.elenco.map((m) => `<p data-a="chiudi-popup">✓ ${m.titolo} <b class="pg-oro">+${m.xp} XP</b></p>`).join('')}
    </div></div>`;
  }
  return `<div class="velo" data-a="chiudi-popup"><div class="popup"><h3>${p.titolo}</h3>${p.testo}<button class="grande" data-a="chiudi-popup">Ok</button></div></div>`;
}

// avviso semplice, in fondo alla coda se ci sono già altri popup
function mostraAvviso(titolo, testo) {
  const p = { tipo: 'testo', titolo, testo };
  if (S.popup) S.coda.push(p); else S.popup = p;
}

const PESI_CASUALE = { preflop: 0.45, postflop: 0.35, mano: 0.2 };
const QUOTA_DEBOLI = 0.3;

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
  // una volta su tre (circa) uno spot di un punto debole, se ce ne sono fra le modalità scelte
  const deboli = P.puntiDeboli(3).filter((g) => gruppoInCasuale(g.id, modi.length ? f : { preflop: 'si', postflop: 'si', mano: 'si' }));
  if (deboli.length && Math.random() < QUOTA_DEBOLI) {
    const g = caso(deboli);
    if (GRUPPI_MANO.includes(g.id)) return iniziaMano();
    let c = null;
    try { c = spotDiGruppo(g.id); } catch (e) { c = null; }
    if (c) {
      c.debole = g.nome;
      S.corrente = c;
      S.schermata = 'allena';
      disegna();
      window.scrollTo(0, 0);
      return;
    }
  }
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
  const stack = S.casuale ? 100 : Number(S.filtri.mano.stack) || 100;
  S.mano = nuovaMano({ heroPos: pos === 'tutte' ? null : pos, stack });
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
  if (p.fase === 'flop' && p.sit && (p.numeroGiocatori || 2) === 2) {
    strategiaFlopDaLibreria(p.sit, { base: './dati/flop/' }).then((res) => {
      if (!res?.freq || S.passoMano !== p || S.risposta) return;
      const ids = new Set(p.azioni.map((a) => a.id));
      if (!Object.keys(res.freq).every((k) => ids.has(k) || res.freq[k] < 0.005)) return;
      p.freqGTO = Object.fromEntries(p.azioni.map((a) => [a.id, res.freq[a.id] || 0]));
      p.spiegazione = spiegaLibreria(res, p.spiegazione);
      p.daSolver = true;
      if (S.schermata === 'mano') disegna();
    }).catch(() => {});
  }
  if ((p.fase === 'river' || p.fase === 'turn') && p.sit) {
    p.inAttesa = true;
    const etichette = Object.fromEntries(p.azioni.map((a) => [a.id, a.etichetta]));
    risolviPerHero(p.sit, { idAmmessi: p.azioni.map((a) => a.id) }).then((res) => {
      p.inAttesa = false;
      if (res) {
        p.freqGTO = res.freq;
        p.spiegazione = spiegaSoluzione(res, etichette);
        p.ev = evDelle(res.ev, p.azioni);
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
        <div class="esito-riga"><span class="esito">${P.ESITI[r.esito].nome}</span>${premiHtml(r)}</div>
        ${barreFreq(azioni, p.freqGTO, r.scelta)}
        ${p.spiegazione ? `<p class="spiega">${p.spiegazione}</p>` : ''}
        <button class="grande" data-a="continua-mano">Continua</button>
      </div>`
      : p.inAttesa ? attesaHtml(azioni) : `<div class="azioni">${azioni.map((a) => `<button class="azione az-${a.id}" data-a="scegli-mano" data-id="${a.id}">${a.etichetta}</button>`).join('')}</div>`}
    ${barraSessione()}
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
    pot: p.pot,
    strada: p.fase,
    numeroGiocatori: p.numeroGiocatori || 2,
    ...(p.daSolver && p.ev ? { ev: p.ev } : {}),
  });
  r.scelta = id;
  S.risposta = r;
  S.sceltaMano = id;
  const et = (k) => p.azioni.find((a) => a.id === k)?.etichetta || k;
  S.decisioniMano.push({ fase: p.fase, scelta: id, etichettaScelta: et(id), migliore: r.migliore, etichettaMigliore: et(r.migliore), freqScelta: r.fScelta, freqMigliore: r.fMax, freqGTO: { ...p.freqGTO } });
  contaPerPubblicita(r);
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
    accodaPopup(fine);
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
  const stack = leggiStack(v.stack) ?? 100;
  const tutti = spotDelloStack(stack);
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
    <div class="chips chips-stack">${chipStackPreflop('range.stack', v.stack)}</div>
    <div class="chips">${tipi.map((t) => chip('range.tipo', t, TIPI[t], v.tipo === t)).join('')}</div>
    <h3>Tu sei</h3>
    <div class="chips">${heroPossibili.map((p) => chip('range.hero', p, p, v.hero === p)).join('')}</div>
    ${v.tipo !== 'rfi' ? `<h3>${{ vsOpen: 'Chi apre', vs3bet: 'Chi fa 3bet', vs4bet: 'Chi fa 4bet' }[v.tipo] || 'Situazione'}</h3><div class="chips">${situazioni.map((s) => chip('range.villain', chiaveSit(s), nomeSit(s), v.villain === chiaveSit(s))).join('')}</div>` : ''}
    <p class="aiuto">${descriviSpot(spot)}</p>
    ${legenda(spot)}
    ${griglia(strat.freq, null, rangeDiArrivo(spot))}
    <p class="aiuto">${strat.azioni.filter((a) => a !== 'fold').map((a) => `${a === 'raise' ? nomeRilancio(v.tipo, spot) : v.tipo === 'squeeze' ? 'Overcall' : 'Call'}: ${pct(a)}%`).join(' · ')} delle mani</p>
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
    <div class="elo-modi">${Object.entries(P.MODI).map(([k, n]) => `<div><small>${n}</small><b>${d.elo[k]}</b>${badgeFascia(P.fasciaUfficiale(k), { piccolo: true, provvisorio: d.partite[k] < P.DECISIONI_PROVVISORIO })}<small>${d.partite[k]} decisioni</small></div>`).join('')}</div>
    <h3>ELO negli ultimi 30 giorni</h3>
    ${selettoreGrafico(S.modoGrafico)}
    ${graficoElo(P.storicoElo(S.modoGrafico, 30), { fasce: P.FASCE })}
    <h3>Situazioni</h3>
    ${fortiDeboli()}
    ${mappaSituazioni(P.mappaSituazioni())}
    <h3>Ultimi 7 giorni</h3>
    <div class="colonne">${giorni.map((g) => `<div class="col"><div class="col-b" style="height:${(g.decisioni / maxG) * 100}%"></div><small>${g.giorno.slice(8)}</small><small>${g.precisione == null ? '' : Math.round(g.precisione * 100) + '%'}</small></div>`).join('')}</div>
    <h3>Dove sbagli di più</h3>
    ${cat.length ? `<ul class="cat">${cat.slice(0, 12).map((c) => `<li><span>${nomeCategoria(c.k)}</span><span class="bar"><i style="width:${c.prec * 100}%"></i></span><b>${Math.round(c.prec * 100)}%</b><small>${c.n}</small></li>`).join('')}</ul>` : '<p class="aiuto">Gioca qualche decisione in più (almeno 3 per situazione).</p>'}
    <h3>Mani complete</h3>
    <p>${d.mani.giocate} mani · ${d.mani.bb >= 0 ? '+' : ''}${fmtBB(d.mani.bb)} · aderenza media ${d.mani.giocate ? Math.round((d.mani.aderenzaTot / d.mani.giocate) * 100) : 0}%</p>
    <p class="aiuto">${tot} decisioni in tutto · ${d.xp} XP · serie migliore ${d.serieMigliore}</p>
  </main>`;
}

function fortiDeboli() {
  // stessa regola della mappa: i primi 3 sono forti, i deboli si cercano fra gli altri
  const forti = P.puntiForti(3);
  const deboli = P.puntiDeboli(3).filter((x) => !forti.some((f) => f.id === x.id)).slice(0, 2);
  if (!forti.length) return '<p class="aiuto">Servono almeno 10 decisioni in una situazione per capire se è un punto forte o debole.</p>';
  return `<p class="aiuto">${forti.length ? `💪 Punti forti: <b>${forti.map((x) => x.nome).join(', ')}</b>.` : ''}
    ${deboli.length ? ` 🎯 Da allenare: <b>${deboli.map((x) => x.nome).join(', ')}</b> (tocca Allena per uno spot mirato).` : ''}</p>`;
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
    <h3>Anteprima</h3>
    <label class="interr"><input type="checkbox" data-a="monetizzazione" ${P.stato().percorso?.monetizzazione ? 'checked' : ''}> Prova energia e pubblicità (anteprima)</label>
    <p class="aiuto">Per vedere come funzionerà l'app in futuro: ogni lezione del Percorso costa ${E.ENERGIA.costoLezione} fiche (massimo ${E.ENERGIA.max}, +1 ogni ${E.ENERGIA.ricaricaMinuti} minuti) e nell'allenamento libero ogni ${E.ALLENAMENTO_PUBBLICITA_OGNI} decisioni parte una pubblicità di prova. Sono finte: nessuna pubblicità vera, nessun pagamento, nessun dato inviato. Spento, è tutto gratis e infinito.</p>
    <button class="sottile" data-a="vai" data-s="premium">👑 Com'è il Premium</button>
    <h3>Percorso</h3>
    <button class="sottile" data-a="rifai-esperienza">Rispondi di nuovo sulla tua esperienza (e rifai il test)</button>
    <h3>Come funziona il punteggio</h3>
    <p class="aiuto"><b>Perfetto</b>: hai scelto l'azione che il GTO fa più spesso. <b>Corretto</b>: un'azione che il GTO fa spesso (mix). <b>Impreciso</b>: la fa raramente. <b>Errore</b>: quasi mai.<br>
    L'<b>ELO</b> parte da 1000 per ogni modalità: sale se indovini gli spot difficili (mani al bordo del range, spot dove sbagliare è facile, turn e river) e scende se sbagli quelli facili. Le mani miste perdonano: un'azione giocata spesso dal GTO conta come corretta, anche se non è la sua preferita. Ogni risposta mostra anche quanti <b>bb</b> hai lasciato rispetto alla scelta migliore (esatti quando risponde il solver, stimati con ≈ negli altri casi).<br>
    L'ELO si legge in <b>fasce</b>: Bronzo, Argento, Oro, Platino, Diamante e Maestro, ognuna con tre gradini (III è il più alto), e il Solver in cima. Per riferimento, chi clicca a caso resta in Bronzo (~770), chi gioca come un buon regular arriva in Platino o Diamante, chi sceglie sempre l'azione preferita dal GTO arriva in Maestro. Nelle prime 30 decisioni di una modalità la fascia è <b>provvisoria</b>: l'ELO si muove di più.<br>
    Gli <b>XP</b> non scendono mai: crescono con le decisioni, di più se sono difficili e se sei in serie, più i bonus di missioni, obiettivo del giorno e blocchi da 20 (voto da D a S).</p>
    <h3>Aspetto</h3>
    <button class="sottile" data-a="vai" data-s="personalizza">🎨 Personalizza tavolo, carte e avatar</button>
    <h3>Dati</h3>
    <button class="sottile" data-a="vai" data-s="profilo">Profili e backup</button><br>
    <button class="sottile pericolo" data-a="azzera">Azzera i progressi di questo profilo</button>
  </main>`;
}

// ------------------------------------------------------------------ Percorso (corso alla Duolingo)
// Motore in src/percorso/, schermate in src/ui/percorso.js (docs/percorso-contratto.md).
function mappaSchermata() {
  const d = P.stato();
  const p = d.percorso;
  return UP.mappaPercorso(M.nodiMappa(d), M.elencoUnita(), {
    energia: E.monetizzazioneAttiva(d) ? E.energia(d) : null,
    serie: M.serieAttiva(d),
    adesivi: p.adesivi.length,
    titolo: 'Percorso',
  });
}

function albumSchermata() {
  const come = comeSiVincono(M.elencoUnita());
  return UP.albumAdesivi(ADESIVI.map((a) => ({ ...a, come: come[a.id] })), P.stato().percorso.adesivi);
}

function premiumSchermata() {
  return UP.paginaPremium();
}

function benvenutoPercorsoSchermata() {
  return UP.benvenutoPercorso(S.espScelta);
}

function testSchermata() {
  const t = S.test;
  if (!t?.es) return UP.benvenutoPercorso(S.espScelta);
  return UP.esercizioHtml(t.es, { i: t.i, n: t.T.n, test: true, risposta: t.risposta, esito: t.esitoUi, selezione: t.selezione, personaggio: 're' });
}

function risultatoTestSchermata() {
  return UP.risultatoTest(S.esitoTest, M.elencoUnita());
}

function lezioneSchermata() {
  const z = S.lez;
  if (!z) return mappaSchermata();
  if (z.scheda < z.L.schede.length) return UP.schedaTeoria(z.L.schede[z.scheda], z.scheda, z.L.schede.length);
  // indice per la barra in alto: le diverse azzeccate prima di questo esercizio
  // (dopo un errore la barra non avanza)
  const i = z.esito && !z.esito.giusta ? Math.max(0, z.i - 1) : z.i;
  return UP.esercizioHtml(z.es, {
    i, n: z.sess.n, risposta: z.risposta, esito: z.esitoUi, selezione: z.selezione,
    serie: z.serie, personaggio: z.L.personaggio,
  });
}

function fineLezioneSchermata() {
  return UP.fineLezione(S.fine);
}

// Risposta dai data-v dei bottoni al formato che vuole il motore
function rispostaPerMotore(es, v) {
  switch (es.tipo) {
    case 'vero-falso': return v === 'vero';
    case 'ordina': return String(v).split(',').filter((x) => x !== '').map(Number);
    case 'numero': return Number(String(v).replace(',', '.'));
    case 'vincitore': return v === 'pareggio' ? PAREGGIO : /^\d+$/.test(v) ? Number(v) : v;
    case 'scelta':
    case 'combinazione': return /^\d+$/.test(v) ? Number(v) : v;
    default: return v; // decisione: id dell'azione
  }
}

// La correzione del motore come la legge l'interfaccia (pareggio e combinazioni dei vincitori)
function esitoPerUi(es, c) {
  if (es.tipo !== 'vincitore') return c;
  const d = c.dettagli || {};
  return {
    ...c,
    giustaRisposta: d.pareggio ? 'pareggio' : c.giustaRisposta,
    dettagli: { ...d, combinazioni: d.descrizioni },
  };
}

function suonoEsito(giusta) {
  if (giusta) suono('giusto');
  else { suono('sbagliato'); vibra(60); }
}

// Prima della lezione: energia (solo con l'anteprima accesa), poi le schede di teoria
function apriLezione(id) {
  const d = P.stato();
  if (!E.puoGiocare(d)) {
    S.popup = { tipo: 'energia' };
    return disegna();
  }
  let L;
  try {
    L = M.iniziaLezione(d, id, Math.random);
  } catch (e) {
    return avviso('Lezione non disponibile', e.message || 'Riprova più tardi.');
  }
  E.consuma(d);
  P.salva();
  S.popup = null;
  S.coda = [];
  S.lez = { L, scheda: 0, sess: null, es: null, i: 0, risposta: null, esito: null, esitoUi: null, selezione: null, serie: 0 };
  if (!L.schede.length) {
    iniziaEsercizi();
    if (!S.lez) return vai('pc-fine'); // lezione senza esercizi: subito la fine
  }
  vai('pc-lezione');
}

function iniziaEsercizi() {
  const z = S.lez;
  z.scheda = z.L.schede.length;
  z.sess = M.sessioneLezione(z.L);
  prossimoEsercizio();
}

function prossimoEsercizio() {
  const z = S.lez;
  Object.assign(z, { risposta: null, esito: null, esitoUi: null, selezione: null });
  if (z.sess.finita) return chiudiLezioneOra();
  z.es = M.esercizioCorrente(z.sess);
  z.i = z.sess.giuste.filter(Boolean).length;
  z.selezione = z.es.tipo === 'ordina' ? [] : z.es.tipo === 'numero' ? '' : null;
}

function chiudiLezioneOra() {
  const z = S.lez;
  const d = P.stato();
  const esito = M.chiudiLezione(d, z.L.id, z.sess);
  const reg = P.registraLezione(esito);
  const giuste = z.sess.esiti.filter((e) => e.giusta).length;
  S.fine = {
    ...esito,
    titolo: z.L.titolo,
    giuste,
    totale: z.sess.esiti.length,
    unitaFinita: esito.unitaFinita ? { titolo: z.L.titoloUnita } : false,
  };
  S.lez = null;
  S.schermata = 'pc-fine';
  suono('livello');
  accodaPopup(reg);
}

function rispondiLezione(v) {
  const z = S.lez;
  if (!z?.es || z.esito) return;
  const r = rispostaPerMotore(z.es, v);
  const c = M.rispondi(z.sess, r);
  z.risposta = z.es.tipo === 'ordina' ? z.selezione : v;
  z.esito = c;
  z.esitoUi = esitoPerUi(z.es, c);
  z.serie = c.giusta ? z.serie + 1 : 0;
  suonoEsito(c.giusta);
  disegna();
}

function rispondiTestOra(v) {
  const t = S.test;
  if (!t?.es || t.esito) return;
  const c = M.rispondiTest(t.T, rispostaPerMotore(t.es, v));
  t.risposta = t.es.tipo === 'ordina' ? t.selezione : v;
  t.esito = c;
  t.esitoUi = esitoPerUi(t.es, c);
  suonoEsito(c.giusta);
  disegna();
}

function prossimaDomandaTest() {
  const t = S.test;
  if (t.T.finito) {
    const d = P.stato();
    S.esitoTest = M.esitoTest(t.T);
    M.applicaTest(d, S.esitoTest);
    P.salva();
    S.test = null;
    return vai('pc-risultato');
  }
  Object.assign(t, { es: t.T.corrente, i: t.T.esiti.length, risposta: null, esito: null, esitoUi: null });
  t.selezione = t.es.tipo === 'ordina' ? [] : t.es.tipo === 'numero' ? '' : null;
  disegna();
  window.scrollTo(0, 0);
}

// stato dell'esercizio in vista (lezione o test) per tastierino e "ordina"
function inCorso() {
  if (S.schermata === 'pc-test') return S.test;
  if (S.schermata === 'pc-lezione') return S.lez;
  return null;
}

function centraMappa() {
  const n = app.querySelector('.pc-nodo-box.corrente');
  if (n) n.scrollIntoView({ block: 'center' });
}

// Azioni delle schermate del Percorso: true se l'azione era sua
function azionePercorso(a, el) {
  const v = el.dataset.v;
  const d = P.stato();
  switch (a) {
    case 'tab': {
      S.ripasso = false; S.casuale = false; S.gruppo = null;
      vai(v);
      if (v === 'mappa') centraMappa();
      return true;
    }
    case 'mappa':
    case 'torna-mappa':
      S.fine = null;
      vai('mappa');
      centraMappa();
      return true;
    case 'album': vai('album'); return true;
    case 'apri-lezione': apriLezione(v); return true;
    case 'avanti-scheda': {
      const z = S.lez;
      if (!z) return true;
      z.scheda++;
      if (z.scheda >= z.L.schede.length) iniziaEsercizi();
      disegna();
      window.scrollTo(0, 0);
      return true;
    }
    case 'rispondi':
      if (S.schermata === 'pc-test') rispondiTestOra(v); else rispondiLezione(v);
      return true;
    case 'continua':
      if (S.schermata === 'pc-test') return prossimaDomandaTest(), true;
      if (!S.lez) return true;
      prossimoEsercizio();
      disegna();
      window.scrollTo(0, 0);
      return true;
    case 'ordina-tocca': {
      const z = inCorso();
      if (!z || z.esito) return true;
      const k = Number(v);
      if (!z.selezione.includes(k)) z.selezione.push(k);
      disegna();
      return true;
    }
    case 'ordina-annulla': {
      const z = inCorso();
      if (z && !z.esito) { z.selezione.pop(); disegna(); }
      return true;
    }
    case 'numero-cifra': {
      const z = inCorso();
      if (!z || z.esito) return true;
      const s = String(z.selezione ?? '');
      if (v === ',' && (s.includes(',') || !s)) return true;
      if (s.length >= 6) return true;
      z.selezione = s === '0' && v !== ',' ? v : s + v;
      disegna();
      return true;
    }
    case 'numero-cancella': {
      const z = inCorso();
      if (z && !z.esito) { z.selezione = String(z.selezione ?? '').slice(0, -1); disegna(); }
      return true;
    }
    case 'esci-lezione': {
      if (S.schermata === 'pc-test') {
        if (!confirm('Vuoi lasciare il test? Puoi rifarlo da capo o partire dall\'inizio del percorso.')) return true;
        S.test = null;
        vai('pc-benvenuto');
        return true;
      }
      const z = S.lez;
      const aMeta = z && (z.scheda > 0 || z.sess?.esiti.length);
      if (aMeta && !confirm('Vuoi uscire dalla lezione? Quello che hai fatto finora non viene salvato.')) return true;
      S.lez = null;
      vai('mappa');
      centraMappa();
      return true;
    }
    case 'esperienza': S.espScelta = v; disegna(); return true;
    case 'cambia-esperienza': S.espScelta = null; disegna(); return true;
    case 'inizia-test': {
      const T = M.testIniziale(S.espScelta, Math.random);
      if (T.finito) { M.impostaEsperienza(d, S.espScelta || 'mai'); P.salva(); vai('mappa'); return true; }
      S.test = { T, es: null };
      prossimaDomandaTest();
      S.schermata = 'pc-test';
      disegna();
      return true;
    }
    case 'salta-test':
      M.impostaEsperienza(d, S.espScelta || 'mai');
      P.salva();
      vai('mappa');
      return true;
    case 'inizia-percorso':
      S.esitoTest = null;
      vai('mappa');
      centraMappa();
      return true;
    case 'energia': {
      const e = E.energia(d);
      if (e.infinita) {
        mostraAvviso('Fiche infinite', '<p>Adesso le lezioni sono gratis e senza limiti. Per vedere come funzionerà l\'energia, accendi l\'anteprima in Impostazioni.</p>');
      } else if (e.valore < E.ENERGIA.costoLezione) {
        S.popup = { tipo: 'energia' };
      } else {
        mostraAvviso(`${e.valore} fiche su ${e.max}`, `<p>Ogni lezione costa ${E.ENERGIA.costoLezione} fiche. ${e.valore < e.max ? `La prossima arriva tra <b>${UP.durata(e.prossimaTra)}</b>.` : 'Sei al massimo.'}</p><p class="aiuto">Anteprima: in futuro con il Premium le fiche saranno infinite.</p>`);
      }
      disegna();
      return true;
    }
    case 'guarda-pubblicita':
      if (S.popup?.intervallo) clearInterval(S.popup.intervallo);
      S.popup = { tipo: 'pubblicita', scopo: 'energia' };
      disegna();
      return true;
    case 'fine-pubblicita': {
      const p = S.popup;
      if (p?.tipo === 'pubblicita' && p.scopo === 'energia') {
        E.ricaricaConPubblicita(d);
        P.salva();
      }
      prossimoPopup();
      disegna();
      return true;
    }
    case 'vai-premium':
      prossimoPopup();
      S.coda = [];
      vai('premium');
      return true;
    case 'rifai-esperienza':
      d.percorso.esperienza = null;
      P.salva();
      S.espScelta = null;
      vai('mappa');
      return true;
    default:
      return false;
  }
}

const SCHERMATE = {
  mappa: mappaSchermata,
  album: albumSchermata,
  premium: premiumSchermata,
  'pc-benvenuto': benvenutoPercorsoSchermata,
  'pc-test': testSchermata,
  'pc-risultato': risultatoTestSchermata,
  'pc-lezione': lezioneSchermata,
  'pc-fine': fineLezioneSchermata,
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
  missioni: missioniSchermata,
  personalizza,
};

function avatarScelta(attuale) {
  return `<div class="avatar-griglia">${P.avatarDisponibili().map((a) => `<button class="avatar-op${a === attuale ? ' on' : ''}" data-a="avatar" data-v="${a}">${a}</button>`).join('')}</div>`;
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
  return `${barraSu('Profilo', '', { indietro: null })}
  <main class="scegli">
    <div class="profilo-grande"><span class="avatar">${S.avatarScelto || prof.avatar}</span>
      <input class="campo" id="nome-profilo" maxlength="24" value="${S.nomeBozza ?? prof.nome}"></div>
    ${avatarScelta(S.avatarScelto || prof.avatar)}
    <button class="grande" data-a="salva-profilo">Salva nome e avatar</button>
    <button class="riquadro largo" data-a="vai" data-s="personalizza">🎨 Personalizza: tavolo, dorso, cornice</button>
    <div class="due">
      <button class="riquadro" data-a="vai" data-s="impostazioni">⚙️ Impostazioni</button>
      <button class="riquadro" data-a="vai" data-s="statistiche">📊 Statistiche</button>
    </div>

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
        <span class="avatar ${p.id === prof.id ? classeCornice(P.tema().cornice) : ''}">${p.avatar}</span>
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
      vai('mappa');
      avviso('Backup caricato', `Bentornato, <b>${prof.nome}</b>: livello ${P.livello().n}, ELO ${P.eloMedio()}.`);
    } catch (e) {
      avviso('Non riesco a caricarlo', e.message || 'File non valido.');
    }
  };
  input.click();
}

function avviso(titolo, testo) {
  mostraAvviso(titolo, `<p>${testo}</p>`);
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

// Allena un gruppo di situazioni (dalla mappa in Statistiche). Le mani complete non si possono
// fermare su una strada precisa: si gioca la mano intera. "Altre situazioni" → casuale.
function allenaGruppo(id) {
  S.ripasso = false;
  S.popup = null;
  S.coda = [];
  if (GRUPPI_MANO.includes(id)) {
    S.gruppo = null;
    S.casuale = false;
    return iniziaMano();
  }
  let c = null;
  try { c = spotDiGruppo(id); } catch (e) { c = null; }
  if (!c) {
    S.gruppo = null;
    S.casuale = true;
    return prossimoCasuale();
  }
  S.gruppo = id;
  S.casuale = false;
  S.corrente = c;
  return vai('allena');
}

// ------------------------------------------------------------------ eventi
app.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]');
  if (!el || el.disabled) return;
  const a = el.dataset.a;
  if (a === 'chiudi-popup') {
    // sul velo solo se il tocco è fuori dal riquadro; i bottoni e l'avviso leggero sempre
    if (e.target === el || el.tagName === 'BUTTON' || el.closest('.velo-leggero')) { prossimoPopup(); disegna(); }
    return;
  }
  if (a === 'vedi-sblocchi') { prossimoPopup(); return vai('personalizza'); }
  if (a === 'grafico-modo') { S.modoGrafico = el.dataset.v; return disegna(); }
  if (a === 'scegli-tema') {
    const tipo = el.dataset.t, id = el.dataset.v;
    if (tipo === 'avatar') {
      const s = SBLOCCHI.find((x) => x.tipo === 'avatar' && x.id === id);
      if (s && s.livello <= P.livello().n) P.modificaProfilo({ avatar: s.anteprima });
    } else P.scegliTema(tipo, id);
    return disegna();
  }
  if (a === 'allena-gruppo') return allenaGruppo(el.dataset.v);
  if (azionePercorso(a, el)) return;
  if (a === 'home') return vai('home', { ripasso: false, casuale: false, gruppo: null });
  if (a === 'indietro') return vai(S.tabPrima || 'home', { ripasso: false, casuale: false, gruppo: null });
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
    S.gruppo = null;
    if (m === 'casuale') {
      S.casuale = true;
      return prossimoCasuale();
    }
    S.casuale = false;
    if (m === 'mano') return iniziaMano();
    S.corrente = nuovoSpot(m);
    return vai('allena');
  }
  if (a === 'scegli') return scegli(el.dataset.id);
  if (a === 'avanti') return avanti();
  if (a === 'griglia') { S.mostraGriglia = !S.mostraGriglia; return disegna(); }
  if (a === 'ripassa') { S.ripasso = true; S.gruppo = null; S.casuale = false; return prossimoRipasso(); }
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
    if (eraNuovo) return vai('mappa');
    return avviso('Fatto', 'Profilo aggiornato.');
  }
  if (a === 'esporta') return esporta();
  if (a === 'importa') return importa();
  if (a === 'usa-profilo') { P.cambiaProfilo(el.dataset.id); S.avatarScelto = null; return vai('mappa'); }
  if (a === 'nuovo-profilo') {
    const nome = prompt('Nome del nuovo profilo?');
    if (nome == null) return;
    P.creaProfilo(nome.trim() || 'Giocatore', P.AVATAR[Math.floor(Math.random() * P.AVATAR.length)]);
    return vai('mappa');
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
    if (confirm(`Vuoi davvero cancellare XP, ELO e statistiche del profilo "${P.profiloAttivo().nome}"?`)) { P.azzera(); S.espScelta = null; vai('mappa'); }
  }
});

app.addEventListener('change', (e) => {
  const el = e.target.closest('[data-a="imp"]');
  if (el) P.impostazione(el.dataset.k, el.checked);
  const m = e.target.closest('[data-a="monetizzazione"]');
  if (m) {
    E.impostaMonetizzazione(P.stato(), m.checked);
    P.salva();
  }
});

registraPWA();
P.chiediSpazioPersistente().then((ok) => { S.persistente = ok; });
disegna();
