// Schermate del Percorso: il corso di poker alla Duolingo.
// Mappa a serpentina, schede di teoria, esercizi, fine lezione, benvenuto e test,
// album degli adesivi, energia (Fiche), pubblicità di prova e pagina Premium.
// Tutte le funzioni restituiscono stringhe HTML (niente DOM): i bottoni portano
// data-a (e data-v / data-t) che l'app gestisce nel suo click unico.
// Formati in docs/percorso-contratto.md. Classi con prefisso pc- (percorso.css).
import * as Pers from './personaggi.js';
import { tavolo, postiPreflop, barreFreq, carta as cartaVista, nomeRilancio } from './vista.js';
import { GRIGLIA } from '../motore/carte.js';

// --- Aiuti -------------------------------------------------------------------
function esc(x) {
  return String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
// testo dei contenuti: escapato, con **grassetto** e a capo
function md(x) {
  return esc(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
}
const finito = (x) => typeof x === 'number' && Number.isFinite(x);
const limita = (x, a, b) => Math.min(b, Math.max(a, x));
const intero = (x, rip = 0) => (finito(Number(x)) ? Math.round(Number(x)) : rip);
// numero con la virgola italiana, senza zeri inutili
function num(x) {
  const n = Number(x);
  if (!Number.isFinite(n)) return '';
  return String(Math.round(n * 100) / 100).replace('.', ',').replace('-', '−');
}
function coloreSicuro(c, ripiego = 'var(--oro)') {
  return typeof c === 'string' && /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|hsla?\([\d\s.,%deg]+\)|var\(--[\w-]+\))$/i.test(c.trim()) ? c.trim() : ripiego;
}
const lista = (x) => (Array.isArray(x) ? x.filter((v) => v != null) : []);

// durata in ms → "12 min", "1 h 5 min", "40 s"
export function durata(ms) {
  const s = Math.max(0, Math.ceil(Number(ms) / 1000) || 0);
  if (s < 60) return `${s} s`;
  const m = Math.ceil(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
}

// --- Personaggi e adesivi (da personaggi.js, con ripiego se manca qualcosa) ---------
const RIPIEGO_PERS = { regina: '👸', asso: '🂱', jack: '🤵', re: '🤴', fiche: '🟡' };
const NOMI_PERS = { regina: 'Regina di Picche', asso: 'Asso di Cuori', jack: 'Jack di Fiori', re: 'Re di Quadri', fiche: 'Fiche' };

export function pers(id, espressione = 'normale', dim = 96, classe = '') {
  const d = intero(dim, 96);
  try {
    if (typeof Pers.personaggio === 'function') {
      const s = Pers.personaggio(id, espressione, { dimensione: d });
      if (typeof s === 'string' && s.trim()) return `<span class="pc-pers ${classe}" style="--d:${d}px" aria-hidden="true">${s}</span>`;
    }
  } catch (e) { /* ripiego sotto */ }
  return `<span class="pc-pers pc-pers-ripiego ${classe}" style="--d:${d}px" aria-hidden="true">${RIPIEGO_PERS[id] || '🃏'}</span>`;
}

function datiAdesivo(id, elenco) {
  const fonte = lista(elenco).length ? elenco : lista(Pers.ADESIVI);
  return lista(fonte).find((a) => a && a.id === id) || null;
}

function adesivoHtml(a, dim = 72, elenco = null) {
  const id = a && typeof a === 'object' ? a.id : a;
  const info = (a && typeof a === 'object' ? a : null) || datiAdesivo(id, elenco) || { id };
  const d = intero(dim, 72);
  let dentro = '';
  try {
    if (typeof Pers.adesivo === 'function') {
      const s = Pers.adesivo(id, { dimensione: d });
      if (typeof s === 'string' && s.trim()) dentro = s;
    }
  } catch (e) { dentro = ''; }
  if (!dentro) dentro = info.svg && /^\s*<svg[\s>]/i.test(info.svg) ? info.svg : `<span class="pc-ades-emoji">${esc(info.emoji || '🃏')}</span>`;
  return `<span class="pc-ades rar-${esc(info.rarita || 'comune')}" style="--d:${d}px" aria-hidden="true">${dentro}</span>`;
}
const nomeAdesivo = (a, elenco) => {
  const info = (a && typeof a === 'object' ? a : null) || datiAdesivo(a, elenco);
  return info && info.nome ? String(info.nome) : 'Adesivo';
};

// --- Carte e visuale ----------------------------------------------------------
const CARTA_OK = /^[AKQJT2-9][shdc]$/;
function carta(c, classe = '') {
  return cartaVista(typeof c === 'string' && CARTA_OK.test(c) ? c : null, classe);
}
const riga = (carte, classe = 'grande') => lista(carte).map((c) => carta(c, classe)).join('');

function grigliaEvidenzia(evidenzia) {
  const set = new Set(lista(evidenzia).map(String));
  let html = '<div class="griglia pc-griglia">';
  for (const r of GRIGLIA) for (const m of r) html += `<div class="cella${set.has(m) ? ' pc-on' : ''}">${m}</div>`;
  return html + '</div>';
}

// visuale: { carte, board, mani, tavolo, numeri, griglia }
export function visualeHtml(v, { senzaMani = false } = {}) {
  if (!v || typeof v !== 'object') return '';
  const pezzi = [];
  const t = v.tavolo;
  let tavoloFatto = false;
  if (t && typeof t === 'object' && Array.isArray(t.posti) && t.posti.length && t.heroPos) {
    try {
      pezzi.push(`<div class="pc-tavolo">${tavolo({
        posti: t.posti.filter((p) => p && p.pos).map((p) => ({ ...p, stato: p.stato || 'attivo' })),
        heroPos: t.heroPos, board: lista(v.board).filter((c) => CARTA_OK.test(c)), pot: finito(t.pot) ? t.pot : 0,
        mieCarte: lista(v.carte).filter((c) => CARTA_OK.test(c)),
      })}</div>`);
      tavoloFatto = true;
    } catch (e) { tavoloFatto = false; }
  }
  if (!tavoloFatto) {
    const carte = lista(v.carte), board = lista(v.board);
    if (carte.length || board.length) {
      pezzi.push(`<div class="pc-carte-righe">
        ${carte.length ? `<div class="pc-carte-gruppo"><small>${carte.length === 2 ? 'Le tue carte' : 'Carte'}</small><div class="pc-carte">${riga(carte)}</div></div>` : ''}
        ${board.length ? `<div class="pc-carte-gruppo"><small>Board</small><div class="pc-carte pc-board">${riga(board, board.length > 3 ? 'pc-media' : 'grande')}</div></div>` : ''}
      </div>`);
    }
  }
  if (!senzaMani && lista(v.mani).length) {
    pezzi.push(`<div class="pc-mani">${lista(v.mani).map((m) => `<div class="pc-mano"><b>${esc(m.nome || '')}</b><div class="pc-carte">${riga(m.carte, 'pc-media')}</div></div>`).join('')}</div>`);
  }
  if (lista(v.numeri).length) {
    pezzi.push(`<div class="pc-numeri">${lista(v.numeri).map((n) => `<div><small>${esc(n.etichetta || '')}</small><b>${esc(n.valore ?? '')}</b></div>`).join('')}</div>`);
  }
  if (v.griglia && typeof v.griglia === 'object') pezzi.push(`<div class="pc-griglia-box">${grigliaEvidenzia(v.griglia.evidenzia)}</div>`);
  return pezzi.length ? `<div class="pc-visuale">${pezzi.join('')}</div>` : '';
}

// --- Barra energia ------------------------------------------------------------
// e = { valore, max, prossimaTra (ms), infinita }
export function barraEnergia(e) {
  if (!e || typeof e !== 'object') return '';
  const fiche = pers('fiche', 'normale', 28, 'pc-en-fiche');
  if (e.infinita) {
    return `<button class="pc-energia infinita" data-a="energia" aria-label="Energia infinita">${fiche}<b>∞</b></button>`;
  }
  const max = Math.max(1, intero(e.max, 25));
  const val = limita(intero(e.valore, 0), 0, max);
  const tacche = 5;
  const pieno = (val / max) * tacche;
  const segmenti = Array.from({ length: tacche }, (_, k) => {
    const f = limita(pieno - k, 0, 1);
    return `<i><b style="width:${(f * 100).toFixed(0)}%"></b></i>`;
  }).join('');
  const prossima = val < max && finito(e.prossimaTra) && e.prossimaTra > 0 ? `<small>+1 tra ${durata(e.prossimaTra)}</small>` : '';
  return `<button class="pc-energia${val === 0 ? ' vuota' : ''}" data-a="energia" aria-label="Energia: ${val} fiche su ${max}">
    ${fiche}
    <span class="pc-en-testo"><span class="pc-en-barra">${segmenti}</span>${prossima}</span>
    <b class="pc-en-num">${val}</b>
  </button>`;
}

// --- Mappa ----------------------------------------------------------------------
const ICONA_TIPO = { teoria: '📖', pratica: '🃏', ripasso: '🔁', sfida: '🏆' };
const OFFSET = [0, -46, -70, -46, 0, 46, 70, 46];
const LARGO = 300, RIGA = 120, NODO = 72, SOPRA = 50;

function idDi(x) { return x && typeof x === 'object' ? x.id : x; }

function stelline(n, classe = 'pc-stelle') {
  const s = limita(intero(n, 0), 0, 3);
  return `<div class="${classe}" aria-label="${s} stelle su 3">${[0, 1, 2].map((k) => `<i class="${k < s ? 'on' : ''}">★</i>`).join('')}</div>`;
}

function scrignoSvg(aperto = false) {
  return `<svg class="pc-scrigno-svg" viewBox="0 0 64 56" width="60" height="52" aria-hidden="true">
    <rect x="6" y="22" width="52" height="30" rx="5" fill="#8a5a2b" stroke="#3b2410" stroke-width="2.5"/>
    <path d="M6 24 C6 8 58 8 58 24 Z" fill="#a66d33" stroke="#3b2410" stroke-width="2.5" ${aperto ? 'transform="rotate(-24 8 24)"' : ''}/>
    <rect x="6" y="30" width="52" height="5" fill="#e6b84f"/>
    <rect x="27" y="26" width="10" height="14" rx="2" fill="#e6b84f" stroke="#3b2410" stroke-width="2"/>
    <circle cx="32" cy="32" r="2" fill="#3b2410"/>
  </svg>`;
}

function statoUnita(nodiU) {
  if (!nodiU.length) return 'bloccata';
  if (nodiU.every((n) => n.stato === 'bloccata')) return 'bloccata';
  if (nodiU.every((n) => n.stato === 'fatta' || n.stato === 'perfetta')) return 'fatta';
  return 'aperta';
}

function intestazioneUnita(u, numero, st, fatte, totali) {
  const col = coloreSicuro(u.colore, '#3fa36b');
  const blocco = st === 'bloccata';
  return `<header class="pc-unita-testa${blocco ? ' bloccata' : ''}" style="--u:${col}">
    <div class="pc-unita-testo">
      <small>UNITÀ ${esc(numero)}${!blocco && totali ? ` · ${fatte}/${totali}` : ''}</small>
      <b>${esc(u.titolo || `Unità ${numero}`)}</b>
      ${u.descrizione ? `<span>${esc(u.descrizione)}</span>` : ''}
      ${blocco ? '<em>🔒 Completa l\'unità precedente</em>' : st === 'fatta' ? '<em>✓ Completata</em>' : ''}
    </div>
    ${u.icona ? `<span class="pc-unita-icona" aria-hidden="true">${esc(u.icona)}</span>` : ''}
  </header>`;
}

function sentiero(u, nodiU, indiceUnita, idCorrente, st) {
  const col = coloreSicuro(u.colore, '#3fa36b');
  const verso = indiceUnita % 2 ? -1 : 1;
  const tot = nodiU.length + 1; // + scrigno
  // spazio in più sopra il nodo corrente, per la nuvoletta INIZIA
  const iCorr = nodiU.findIndex((n) => n.id === idCorrente);
  const extra = (k) => (iCorr > 0 && k >= iCorr ? 34 : 0);
  const pos = (k) => ({ x: LARGO / 2 + OFFSET[k % OFFSET.length] * verso, y: SOPRA + k * RIGA + extra(k) });
  const lezioni = lista(u.lezioni);
  // linee tratteggiate fra i centri
  let linee = '';
  for (let k = 1; k < tot; k++) {
    const a = pos(k - 1), b = pos(k);
    const y0 = a.y + 96, y1 = b.y - 2;
    const ym = (y0 + y1) / 2;
    const aperto = k < nodiU.length ? nodiU[k].stato !== 'bloccata' : st === 'fatta';
    linee += `<path d="M${a.x} ${y0} C${a.x} ${ym} ${b.x} ${ym} ${b.x} ${y1}" class="${aperto ? 'on' : ''}"/>`;
  }
  const altezza = SOPRA + (tot - 1) * RIGA + extra(tot - 1) + NODO + 30;
  const nodiHtml = nodiU.map((n, k) => {
    const { x, y } = pos(k);
    const lez = (n.lezione && typeof n.lezione === 'object' ? n.lezione : null) || lezioni.find((l) => l && l.id === n.id) || {};
    const tipo = lez.tipo || n.tipo || 'teoria';
    const stN = ['bloccata', 'aperta', 'fatta', 'perfetta'].includes(n.stato) ? n.stato : 'bloccata';
    const corrente = n.id === idCorrente;
    const titolo = lez.titolo || `Lezione ${k + 1}`;
    const descr = { bloccata: 'bloccata', aperta: 'da fare', fatta: 'fatta', perfetta: 'perfetta' }[stN];
    const icona = stN === 'bloccata' ? '🔒' : ICONA_TIPO[tipo] || '♠';
    const stelle = stN === 'fatta' || stN === 'perfetta' ? stelline(stN === 'perfetta' ? 3 : n.stelle) : '';
    return `<div class="pc-nodo-box${corrente ? ' corrente' : ''}" style="left:${x - NODO / 2}px;top:${y}px">
      ${corrente ? '<div class="pc-inizia"><b>INIZIA</b></div>' : ''}
      <button class="pc-nodo st-${stN} tipo-${esc(tipo)}${corrente ? ' corrente' : ''}" ${stN === 'bloccata' ? 'disabled' : `data-a="apri-lezione" data-v="${esc(n.id)}"`} aria-label="${esc(`Lezione ${k + 1}: ${titolo}, ${descr}`)}">
        <span class="pc-nodo-ic">${icona}</span>
        ${stN === 'perfetta' ? '<span class="pc-corona" aria-hidden="true">👑</span>' : ''}
      </button>
      ${corrente ? `<div class="pc-nodo-titolo">${esc(titolo)}</div>` : stelle}
    </div>`;
  }).join('');
  // scrigno / adesivo di fine unità
  const fine = pos(nodiU.length);
  const fatto = st === 'fatta';
  const nome = u.adesivo ? nomeAdesivo(u.adesivo) : 'Premio';
  const scrigno = `<div class="pc-scrigno-box${st === 'bloccata' ? ' bloccata' : ''}" style="left:${fine.x - NODO / 2}px;top:${fine.y}px">
    ${fatto && u.adesivo
      ? `<button class="pc-scrigno aperto" data-a="album" aria-label="${esc(`Adesivo ottenuto: ${nome}`)}">${adesivoHtml(u.adesivo, 60)}</button><small>${esc(nome)}</small>`
      : `<div class="pc-scrigno" aria-label="Premio di fine unità">${scrignoSvg(false)}</div><small>${u.adesivo ? 'Adesivo a fine unità' : 'Premio'}</small>`}
  </div>`;
  // personaggio a lato, dove la serpentina non passa
  let guida = '';
  if (nodiU.length >= 3 && u.personaggio) {
    const lato = OFFSET[2] * verso < 0 ? 'lato-dx' : 'lato-sx';
    guida = `<div class="pc-guida ${lato}" style="top:${SOPRA + RIGA + 10}px">${pers(u.personaggio, st === 'fatta' ? 'felice' : st === 'bloccata' ? 'normale' : 'pensa', 84)}</div>`;
  }
  return `<div class="pc-sentiero" style="height:${altezza}px;--u:${col}">
    <svg class="pc-linee" viewBox="0 0 ${LARGO} ${altezza}" width="${LARGO}" height="${altezza}" aria-hidden="true">${linee}</svg>
    ${guida}${nodiHtml}${scrigno}
  </div>`;
}

// nodi: [{ id, unita, lezione, stato, stelle, posizione }], unita: UNITA
// opz: { energia, serie, adesivi (quanti), titolo }
export function mappaPercorso(nodi, unita, opz = {}) {
  const o = opz && typeof opz === 'object' ? opz : {};
  const tutti = lista(nodi).filter((n) => n && n.id != null);
  const unitaArr = lista(unita).filter((u) => u && u.id != null);
  const gruppi = [];
  const viste = new Set();
  for (const u of unitaArr) {
    viste.add(u.id);
    let nodiU = tutti.filter((n) => idDi(n.unita) === u.id);
    if (!nodiU.length && lista(u.lezioni).length) nodiU = lista(u.lezioni).map((l) => ({ id: l.id, unita: u.id, stato: 'bloccata', stelle: 0 }));
    gruppi.push({ u, nodi: nodiU });
  }
  // nodi di unità che non conosco: in coda, raggruppati
  for (const n of tutti) {
    const idU = idDi(n.unita) ?? '?';
    if (viste.has(idU)) continue;
    let g = gruppi.find((x) => x.u.id === idU && x.orfano);
    if (!g) { g = { u: typeof n.unita === 'object' && n.unita ? n.unita : { id: idU, titolo: '' }, nodi: [], orfano: true }; gruppi.push(g); }
    g.nodi.push(n);
  }
  const corrente = tutti.find((n) => n.stato === 'aperta');
  const idCorrente = corrente ? corrente.id : null;

  const corpo = gruppi.map((g, i) => {
    const st = statoUnita(g.nodi);
    const fatte = g.nodi.filter((n) => n.stato === 'fatta' || n.stato === 'perfetta').length;
    const numero = finito(g.u.numero) ? g.u.numero : i + 1;
    return `<section class="pc-unita st-${st}" style="--u:${coloreSicuro(g.u.colore, '#3fa36b')}" id="unita-${esc(g.u.id)}">
      ${intestazioneUnita(g.u, numero, st, fatte, g.nodi.length)}
      ${sentiero(g.u, g.nodi, i, idCorrente, st)}
    </section>`;
  }).join('');

  const serie = intero(o.serie, 0);
  const su = `<div class="pc-mappa-su">
    <b class="pc-mappa-titolo">${esc(o.titolo || 'Percorso')}</b>
    ${serie > 0 ? `<span class="pc-chip-serie" aria-label="${serie} giorni di fila">🔥 ${serie}</span>` : ''}
    <button class="pc-chip-album" data-a="album" aria-label="Album degli adesivi">🎴${finito(o.adesivi) ? ` ${intero(o.adesivi)}` : ''}</button>
    ${o.energia ? barraEnergia(o.energia) : ''}
  </div>`;
  const vuoto = !gruppi.length ? `<div class="pc-vuoto">${pers('regina', 'pensa', 96)}<p>Il percorso si sta preparando…</p></div>` : '';
  const finale = gruppi.length && !idCorrente && gruppi.every((g) => statoUnita(g.nodi) === 'fatta')
    ? `<div class="pc-traguardo">${pers('asso', 'festa', 96)}<b>Hai finito il percorso!</b><small>Continua con l'allenamento libero: lì c'è tutto il GTO.</small></div>` : '';
  return `<div class="pc-mappa">${su}${vuoto}${corpo}${finale}</div>`;
}

// --- Testata della lezione ------------------------------------------------------
function testaLezione(p, { serie = 0, etichetta = '' } = {}) {
  const pct = limita(Number.isFinite(p) ? p : 0, 0, 1) * 100;
  return `<div class="pc-lez-su">
    <button class="pc-esci" data-a="esci-lezione" aria-label="Esci dalla lezione">✕</button>
    <div class="pc-avanz" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}"><i style="width:${pct.toFixed(1)}%"></i></div>
    ${serie >= 2 ? `<span class="pc-serie" aria-label="${serie} giuste di fila">🔥${serie}</span>` : ''}
  </div>${etichetta ? `<div class="pc-lez-etichetta">${etichetta}</div>` : ''}`;
}

function parla(id, espressione, testo, dim = 64, classe = '') {
  return `<div class="pc-parla ${classe}">${pers(id, espressione, dim)}<div class="pc-fumetto">${testo}</div></div>`;
}

// --- Scheda di teoria ------------------------------------------------------------
// scheda: { personaggio, espressione, testo, visuale }, i: indice (0..n-1), n: quante
export function schedaTeoria(scheda, i = 0, n = 1) {
  const s = scheda && typeof scheda === 'object' ? scheda : {};
  const tot = Math.max(1, intero(n, 1));
  const k = limita(intero(i, 0), 0, tot - 1);
  const ultima = k === tot - 1;
  const chi = s.personaggio || 'regina';
  return `<div class="pc-lezione pc-teoria">
    ${testaLezione((k + 1) / (tot + 1))}
    <div class="pc-teoria-corpo pc-entra">
      <div class="pc-chi"><small>${esc(NOMI_PERS[chi] || '')}</small></div>
      ${parla(chi, s.espressione || 'normale', md(s.testo || ''), 104, 'pc-parla-grande')}
      ${visualeHtml(s.visuale)}
    </div>
    <div class="pc-piede">
      <div class="pc-puntini" aria-hidden="true">${Array.from({ length: tot }, (_, j) => `<i class="${j <= k ? 'on' : ''}"></i>`).join('')}</div>
      <button class="pc-bottone" data-a="avanti-scheda">${ultima ? 'Proviamo! →' : 'Avanti'}</button>
    </div>
  </div>`;
}

// --- Esercizi --------------------------------------------------------------------
export const NOMI_COMBINAZIONI = ['Carta alta', 'Coppia', 'Doppia coppia', 'Tris', 'Scala', 'Colore', 'Full', 'Poker', 'Scala colore', 'Scala reale'];
const ETICHETTA_TIPO = {
  scelta: 'Scegli la risposta', 'vero-falso': 'Vero o falso?', vincitore: 'Chi vince la mano?',
  combinazione: 'Che combinazione è?', ordina: 'Metti in ordine', numero: 'Fai il conto', decisione: 'Cosa fai?',
};
const NOMI_AZIONI = { fold: 'Fold', check: 'Check', call: 'Call', raise: 'Rilancia', bet33: 'Punta 33%', bet50: 'Punta 50%', bet75: 'Punta 75%', bet125: 'Punta 125%', allin: 'All-in' };
const VOTI = { perfetto: 'Perfetto', corretto: 'Corretto', impreciso: 'Impreciso', errore: 'Errore' };
const BRAVO = ['Esatto!', 'Ottimo!', 'Giusto!', 'Perfetto!', 'Bravo!'];
const NO = ['Non proprio', 'Quasi!', 'Ops, no', 'Non è così'];

const norm = (x) => String(x ?? '').trim().toLowerCase();

function opzioniDi(es) {
  if (Array.isArray(es.opzioni) && es.opzioni.length) {
    return es.opzioni.map((o) => (o && typeof o === 'object'
      ? { testo: String(o.testo ?? o.nome ?? ''), giusta: typeof o.giusta === 'boolean' ? o.giusta : null, perche: o.perche || '' }
      : { testo: String(o ?? ''), giusta: null, perche: '' }));
  }
  if (es.tipo === 'combinazione') return NOMI_COMBINAZIONI.map((t) => ({ testo: t, giusta: null, perche: '' }));
  return [];
}
function giustaOpzione(op, k, gr) {
  if (op.giusta != null) return op.giusta;
  if (gr == null) return false;
  if (typeof gr === 'number') return gr === k;
  if (Array.isArray(gr)) return gr.some((g) => giustaOpzione(op, k, g));
  if (typeof gr === 'object') return norm(gr.testo ?? gr.nome) === norm(op.testo);
  return norm(gr) === norm(op.testo) || String(gr) === String(k);
}
function indiceScelto(r, opz) {
  if (typeof r === 'number') return r;
  if (typeof r === 'string' && /^\d+$/.test(r)) return Number(r);
  if (r != null) return opz.findIndex((o) => norm(o.testo) === norm(r));
  return -1;
}
function veroFalso(r) {
  if (typeof r === 'boolean') return r;
  if (r === 'vero' || r === 'true' || r === 1) return true;
  if (r === 'falso' || r === 'false' || r === 0) return false;
  return null;
}
// vincitori: indici delle mani giuste (più di uno = pareggio), o 'pareggio'
function vincitoriDi(gr, mani) {
  if (gr == null) return null;
  if (gr === 'pareggio' || (gr && gr.pareggio)) return { pareggio: true, indici: [] };
  const arr = Array.isArray(gr) ? gr : [gr];
  const indici = arr.map((g) => {
    if (typeof g === 'number') return g;
    if (typeof g === 'string' && /^\d+$/.test(g)) return Number(g);
    return mani.findIndex((m) => norm(m.nome) === norm(typeof g === 'object' ? g.nome : g));
  }).filter((x) => x >= 0);
  return { pareggio: indici.length > 1, indici };
}
function azioniDecisione(es, esito) {
  const d = (esito && esito.dettagli) || {};
  const fonte = lista(es.azioni).length ? es.azioni : lista(d.azioni);
  if (fonte.length) {
    return fonte.map((a) => (typeof a === 'string' ? { id: a, etichetta: NOMI_AZIONI[a] || a } : { id: String(a.id), etichetta: a.etichetta || NOMI_AZIONI[a.id] || String(a.id) }));
  }
  const spot = es.spot || {};
  if (spot.modo === 'preflop' && spot.tipo === 'rfi') return [{ id: 'fold', etichetta: 'Fold' }, { id: 'raise', etichetta: 'Rilancia' }];
  if (spot.modo === 'preflop') {
    let ril = 'Rilancia';
    try { ril = nomeRilancio(spot.tipo, spot); } catch (e) { ril = 'Rilancia'; }
    return [{ id: 'fold', etichetta: 'Fold' }, { id: 'call', etichetta: 'Call' }, { id: 'raise', etichetta: ril }];
  }
  return [{ id: 'check', etichetta: 'Check' }, { id: 'bet33', etichetta: 'Punta 33%' }, { id: 'bet75', etichetta: 'Punta 75%' }];
}
function visualeDecisione(es) {
  if (es.visuale) return visualeHtml(es.visuale);
  const spot = es.spot || {};
  const carte = lista(es.carte).length ? es.carte : lista(spot.carte);
  if (spot.modo === 'preflop' && spot.hero) {
    try {
      const { posti, pot } = postiPreflop(spot);
      return `<div class="pc-visuale"><div class="pc-tavolo">${tavolo({ posti, heroPos: spot.hero, pot, mieCarte: carte.filter((c) => CARTA_OK.test(c)) })}</div>
        ${!carte.length && spot.mano ? `<div class="pc-mano-nome">La tua mano: <b>${esc(spot.mano)}</b></div>` : ''}</div>`;
    } catch (e) { /* ripiego sotto */ }
  }
  return visualeHtml({ carte, board: lista(es.board).length ? es.board : spot.board });
}

function testoGiusto(es, esito) {
  const gr = esito ? esito.giustaRisposta : undefined;
  switch (es.tipo) {
    case 'scelta':
    case 'combinazione': {
      const opz = opzioniDi(es);
      const g = opz.filter((o, k) => giustaOpzione(o, k, gr)).map((o) => o.testo);
      return g.length ? g.join(' / ') : typeof gr === 'string' ? gr : '';
    }
    case 'vero-falso': {
      const v = typeof es.giusta === 'boolean' ? es.giusta : veroFalso(gr);
      return v == null ? '' : v ? 'Vero' : 'Falso';
    }
    case 'vincitore': {
      const mani = lista(es.mani);
      const w = vincitoriDi(gr, mani);
      if (!w) return '';
      if (w.pareggio) return w.indici.length ? `Pareggio fra ${w.indici.map((k) => mani[k] && mani[k].nome).filter(Boolean).join(' e ')}` : 'Pareggio';
      return w.indici.length && mani[w.indici[0]] ? String(mani[w.indici[0]].nome || '') : '';
    }
    case 'ordina': return lista(es.giusto).join(' → ');
    case 'numero': {
      const v = finito(Number(es.risposta)) ? es.risposta : gr;
      return finito(Number(v)) ? `${num(v)}${unitaTesto(es.unita)}` : '';
    }
    case 'decisione': {
      const az = azioniDecisione(es, esito);
      const a = az.find((x) => x.id === String(gr));
      return a ? a.etichetta : typeof gr === 'string' ? (NOMI_AZIONI[gr] || gr) : '';
    }
    default: return typeof gr === 'string' || typeof gr === 'number' ? String(gr) : '';
  }
}
function unitaTesto(u) {
  if (!u) return '';
  return u === '%' ? '%' : ` ${u}`;
}

function corpoScelta(es, stato, risposto) {
  const opz = opzioniDi(es);
  const gr = stato.esito ? stato.esito.giustaRisposta : undefined;
  const scelto = indiceScelto(stato.risposta, opz);
  const lunghe = opz.some((o) => o.testo.length > 22) || opz.length < 3;
  const perche = risposto && scelto >= 0 && opz[scelto] && opz[scelto].perche && !giustaOpzione(opz[scelto], scelto, gr)
    ? `<p class="pc-perche">${md(opz[scelto].perche)}</p>` : '';
  return `<div class="pc-opzioni${lunghe ? ' lunghe' : ''}">${opz.map((o, k) => {
    let cl = '';
    if (risposto) {
      if (giustaOpzione(o, k, gr)) cl = ' giusta';
      else if (k === scelto) cl = ' sbagliata';
      else cl = ' spenta';
    }
    return `<button class="pc-opz${cl}${k === scelto ? ' scelta' : ''}" ${risposto ? 'disabled' : `data-a="rispondi" data-v="${k}" data-t="${esc(o.testo)}"`}><span class="pc-opz-n">${k + 1}</span><span>${md(o.testo)}</span></button>`;
  }).join('')}</div>${perche}`;
}

function corpoVeroFalso(es, stato, risposto) {
  const scelto = veroFalso(stato.risposta);
  const giusto = typeof es.giusta === 'boolean' ? es.giusta : veroFalso(stato.esito && stato.esito.giustaRisposta);
  const b = (v, testo, ic) => {
    let cl = '';
    if (risposto) cl = v === giusto ? ' giusta' : v === scelto ? ' sbagliata' : ' spenta';
    return `<button class="pc-vf pc-vf-${v ? 'si' : 'no'}${cl}" ${risposto ? 'disabled' : `data-a="rispondi" data-v="${v ? 'vero' : 'falso'}"`}><span class="pc-vf-ic">${ic}</span>${testo}</button>`;
  };
  return `<div class="pc-vf-riga">${b(true, 'Vero', '✓')}${b(false, 'Falso', '✗')}</div>`;
}

function corpoVincitore(es, stato, risposto) {
  const mani = lista(es.mani);
  const board = lista(es.board);
  const w = risposto ? vincitoriDi(stato.esito.giustaRisposta, mani) : null;
  const r = stato.risposta;
  const sceltoPar = r === 'pareggio';
  const scelto = sceltoPar ? -1 : typeof r === 'number' ? r : typeof r === 'string' && /^\d+$/.test(r) ? Number(r) : mani.findIndex((m) => norm(m.nome) === norm(r));
  const det = (stato.esito && stato.esito.dettagli) || {};
  const combo = (k) => {
    const c = lista(det.combinazioni)[k] ?? (lista(det.mani)[k] && (det.mani[k].combinazione || det.mani[k].nome)) ?? mani[k].combinazione;
    return risposto && c ? `<small class="pc-combo">${esc(typeof c === 'object' ? c.nome || '' : c)}</small>` : '';
  };
  const cl = (giusto, sc) => (!risposto ? '' : giusto ? ' giusta' : sc ? ' sbagliata' : ' spenta');
  return `<div class="pc-visuale"><div class="pc-carte-gruppo"><small>Board</small><div class="pc-carte pc-board">${riga(board, 'pc-media')}</div></div></div>
  <div class="pc-mani-scelta">${mani.map((m, k) => {
    const giusto = !!w && !w.pareggio && w.indici.includes(k);
    return `<button class="pc-mano-btn${cl(giusto, k === scelto)}" ${risposto ? 'disabled' : `data-a="rispondi" data-v="${k}" data-t="${esc(m.nome || '')}"`}>
      <b>${esc(m.nome || `Giocatore ${k + 1}`)}</b><span class="pc-carte">${riga(m.carte, 'pc-media')}</span>${combo(k)}
    </button>`;
  }).join('')}
  <button class="pc-opz pc-pareggio${cl(!!w && w.pareggio, sceltoPar)}" ${risposto ? 'disabled' : 'data-a="rispondi" data-v="pareggio" data-t="Pareggio"'}><span class="pc-opz-n">=</span><span>Pareggio: si divide il piatto</span></button>
  </div>`;
}

function corpoCombinazione(es, stato, risposto) {
  const c = lista(es.carte);
  const vis = c.length === 7
    ? visualeHtml({ carte: c.slice(0, 2), board: c.slice(2) })
    : `<div class="pc-visuale"><div class="pc-carte pc-board">${riga(c, 'pc-media')}</div></div>`;
  return vis + corpoScelta({ ...es, tipo: 'combinazione' }, stato, risposto);
}

function corpoOrdina(es, stato, risposto) {
  const el = lista(es.elementi).map(String);
  const giusto = lista(es.giusto).map(String);
  let sel = Array.isArray(stato.selezione) ? stato.selezione : Array.isArray(stato.risposta) ? stato.risposta : [];
  sel = sel.map((x) => (typeof x === 'number' ? x : /^\d+$/.test(String(x)) ? Number(x) : el.indexOf(String(x)))).filter((x) => x >= 0 && x < el.length);
  sel = sel.filter((x, k) => sel.indexOf(x) === k);
  const completa = el.length > 0 && sel.length === el.length;
  const posti = el.map((_, k) => {
    const idx = sel[k];
    if (idx == null) return `<li class="pc-ord-posto vuoto"><span class="pc-ord-n">${k + 1}</span><span></span></li>`;
    const ok = risposto ? (giusto[k] === el[idx] ? ' giusta' : ' sbagliata') : '';
    return `<li class="pc-ord-posto${ok}"><span class="pc-ord-n">${k + 1}</span><span>${md(el[idx])}</span></li>`;
  }).join('');
  const pezzi = risposto ? '' : `<div class="pc-ord-pezzi">${el.map((t, k) => (sel.includes(k)
    ? `<button class="pc-ord-pezzo usato" disabled aria-hidden="true">${md(t)}</button>`
    : `<button class="pc-ord-pezzo" data-a="ordina-tocca" data-v="${k}">${md(t)}</button>`)).join('')}</div>`;
  const comandi = risposto ? '' : `<div class="pc-ord-comandi">
    <button class="pc-sec" data-a="ordina-annulla" ${sel.length ? '' : 'disabled'}>↩ Annulla</button>
    <button class="pc-bottone" ${completa ? `data-a="rispondi" data-v="${sel.join(',')}"` : 'disabled'}>Controlla</button>
  </div>`;
  const soluzione = risposto && !(stato.esito && stato.esito.giusta) && giusto.length
    ? `<div class="pc-ord-giusto"><small>Ordine giusto</small><ol>${giusto.map((t) => `<li>${md(t)}</li>`).join('')}</ol></div>` : '';
  return `${!risposto ? '<p class="pc-aiuto">Tocca gli elementi nell\'ordine giusto.</p>' : ''}<ol class="pc-ord-posti">${posti}</ol>${pezzi}${comandi}${soluzione}`;
}

function corpoNumero(es, stato, risposto) {
  const u = unitaTesto(es.unita);
  let val = stato.selezione != null ? String(stato.selezione) : risposto && stato.risposta != null ? String(stato.risposta) : '';
  val = val.replace('.', ',').replace(/[^\d,−-]/g, '').slice(0, 8);
  const mostra = val === '' ? '<span class="pc-num-vuoto">?</span>' : esc(val);
  let classeCampo = '';
  if (risposto) classeCampo = stato.esito && stato.esito.giusta ? ' giusta' : ' sbagliata';
  const campo = `<div class="pc-num-campo${classeCampo}" aria-live="polite"><b>${mostra}</b>${u ? `<span>${esc(u.trim())}</span>` : ''}</div>`;
  if (risposto) {
    const tol = finito(Number(es.tolleranza)) && Number(es.tolleranza) > 0 ? ` <small>(va bene ±${num(es.tolleranza)}${esc(u)})</small>` : '';
    const giusto = testoGiusto(es, stato.esito);
    return `${campo}${giusto ? `<p class="pc-num-giusto">Risposta: <b>${esc(giusto)}</b>${tol}</p>` : ''}`;
  }
  const tasti = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0'].map((c) => `<button class="pc-tasto" data-a="numero-cifra" data-v="${c}">${c}</button>`).join('');
  return `${campo}<div class="pc-tastierino">${tasti}<button class="pc-tasto pc-canc" data-a="numero-cancella" aria-label="Cancella">⌫</button></div>
    <button class="pc-bottone" ${val && /\d/.test(val) ? `data-a="rispondi" data-v="${esc(val.replace(',', '.'))}"` : 'disabled'}>Controlla</button>`;
}

function corpoDecisione(es, stato, risposto) {
  const az = azioniDecisione(es, stato.esito);
  const scelta = stato.risposta != null ? String(stato.risposta) : null;
  if (!risposto) {
    return `${visualeDecisione(es)}<div class="azioni pc-azioni">${az.map((a) => `<button class="azione az-${esc(a.id)}" data-a="rispondi" data-v="${esc(a.id)}">${esc(a.etichetta)}</button>`).join('')}</div>`;
  }
  const d = stato.esito.dettagli || {};
  const freq = d.freq || d.freqGTO || es.freq || null;
  const voto = d.voto || d.esito;
  const barre = freq && typeof freq === 'object'
    ? `<div class="pc-gto"><div class="pc-gto-testa"><small>Cosa fa il GTO</small>${voto && VOTI[voto] ? `<span class="pc-voto v-${esc(voto)}">${VOTI[voto]}</span>` : ''}</div>${barreFreq(az.map((a) => ({ id: a.id, etichetta: esc(a.etichetta) })), freq, scelta)}</div>`
    : '';
  return `${visualeDecisione(es)}<div class="azioni pc-azioni">${az.map((a) => `<button class="azione az-${esc(a.id)}${a.id === scelta ? ' pc-scelta' : ''}" disabled>${esc(a.etichetta)}</button>`).join('')}</div>${barre}`;
}

function testoDomanda(es) {
  switch (es.tipo) {
    case 'vero-falso': return md(es.affermazione || es.domanda || '');
    case 'vincitore': return md(es.domanda || 'Chi vince la mano? Guarda bene il board.');
    case 'combinazione': return md(es.domanda || 'Con queste 7 carte, qual è la tua combinazione migliore?');
    case 'decisione': return md(es.domanda || 'Tocca a te. Cosa fai?');
    default: return md(es.domanda || '');
  }
}

// pannello di esito dal basso
function pannelloEsito(es, stato) {
  const e = stato.esito || {};
  const giusta = !!e.giusta;
  const i = intero(stato.i, 0);
  const chi = es.personaggio || stato.personaggio || 'regina';
  const titolo = giusta ? BRAVO[i % BRAVO.length] : NO[i % NO.length];
  const giusto = giusta || es.tipo === 'ordina' ? '' : testoGiusto(es, e); // ordina: l'ordine giusto è già nella pagina
  const spieg = e.spiegazione || es.spiegazione || '';
  const xp = finito(stato.xp) && stato.xp > 0 ? `<span class="pc-esito-xp">+${intero(stato.xp)} XP</span>` : '';
  return `<div class="pc-esito ${giusta ? 'ok' : 'ko'}" data-esito="${giusta ? 'giusta' : 'sbagliata'}" role="status">
    <div class="pc-esito-testa">
      ${pers(chi, giusta ? 'felice' : 'triste', 56)}
      <div class="pc-esito-titolo"><b>${giusta ? '✓ ' : '✗ '}${titolo}</b>${xp}${giusto ? `<span>Risposta giusta: <b>${esc(giusto)}</b></span>` : ''}</div>
    </div>
    ${spieg ? `<p class="pc-esito-spiega">${md(spieg)}</p>` : ''}
    <button class="pc-bottone ${giusta ? 'verde' : 'rosso'}" data-a="continua">Continua</button>
  </div>`;
}

// situazione di gioco di una decisione: separata, sopra la domanda
function situazioneHtml(es) {
  if (es.tipo !== 'decisione') return '';
  const t = es.situazione || es.descrizione;
  return t ? `<div class="situazione pc-sit"><small>La situazione</small><p>${md(t)}</p></div>` : '';
}

// esercizio: concreto (già generato dal motore)
// stato: { i, n, risposta, esito (da correggi), selezione (ordina: indici; numero: testo),
//          serie (giuste di fila), personaggio, test (true nel test iniziale), xp }
export function esercizioHtml(esercizio, stato = {}) {
  const es = esercizio && typeof esercizio === 'object' ? esercizio : { tipo: 'scelta', domanda: '', opzioni: [] };
  const st = stato && typeof stato === 'object' ? stato : {};
  const risposto = !!st.esito;
  const n = Math.max(1, intero(st.n, 1));
  const i = limita(intero(st.i, 0), 0, n - 1);
  const p = (i + (risposto ? 1 : 0)) / n;
  const chi = es.personaggio || st.personaggio || 'regina';
  const etichetta = st.test
    ? `<span class="pc-test-tag">Test iniziale</span> Domanda ${i + 1} di ${n}`
    : esc(ETICHETTA_TIPO[es.tipo] || 'Esercizio');
  let corpo;
  switch (es.tipo) {
    case 'vero-falso': corpo = visualeHtml(es.visuale) + corpoVeroFalso(es, st, risposto); break;
    case 'vincitore': corpo = corpoVincitore(es, st, risposto); break;
    case 'combinazione': corpo = corpoCombinazione(es, st, risposto); break;
    case 'ordina': corpo = corpoOrdina(es, st, risposto); break;
    case 'numero': corpo = visualeHtml(es.visuale) + corpoNumero(es, st, risposto); break;
    case 'decisione': corpo = corpoDecisione(es, st, risposto); break;
    default: corpo = visualeHtml(es.visuale) + corpoScelta(es, st, risposto);
  }
  const espr = risposto ? (st.esito.giusta ? 'felice' : 'triste') : es.tipo === 'decisione' || es.tipo === 'numero' ? 'pensa' : 'normale';
  return `<div class="pc-lezione pc-es tipo-${esc(es.tipo || 'scelta')}${risposto ? ' risposto' : ''}">
    ${testaLezione(p, { serie: intero(st.serie, 0), etichetta })}
    <div class="pc-es-corpo${risposto ? '' : ' pc-entra'}">
      ${situazioneHtml(es)}
      ${parla(chi, espr, testoDomanda(es), 60)}
      ${corpo}
    </div>
    ${risposto ? pannelloEsito(es, st) : ''}
  </div>`;
}

// --- Fine lezione ------------------------------------------------------------------
// esito: { stelle, xp, adesivi: [id|{…}], unitaFinita, sbloccate: [...], giuste?, totale?, id?, titolo? }
export function fineLezione(esito) {
  const e = esito && typeof esito === 'object' ? esito : {};
  const stelle = limita(intero(e.stelle, 0), 0, 3);
  const xp = Math.max(0, intero(e.xp, 0));
  const adesivi = lista(e.adesivi);
  const sbloccate = lista(e.sbloccate);
  const tot = intero(e.totale, 0), giuste = intero(e.giuste, 0);
  const titolo = stelle === 3 ? 'Lezione perfetta!' : stelle > 0 ? 'Lezione completata!' : 'Quasi! Riprova';
  const sotto = stelle === 3 ? 'Neanche un errore. Da professionista.' : stelle === 2 ? 'Ottimo lavoro, continua così.' : stelle === 1 ? 'Ce l\'hai fatta. Rifalla per più stelle.' : 'Ripassa e riprova: la prossima va meglio.';
  const grandi = [0, 1, 2].map((k) => `<span class="pc-stella-grande${k < stelle ? ' on' : ''}" style="--k:${k}">★</span>`).join('');
  const unitaFinita = e.unitaFinita
    ? `<div class="pc-banner-unita">🎉 <b>Unità completata!</b>${typeof e.unitaFinita === 'object' && e.unitaFinita.titolo ? `<small>${esc(e.unitaFinita.titolo)}</small>` : ''}</div>` : '';
  const nuovi = adesivi.length
    ? `<div class="pc-nuovi"><small>${adesivi.length === 1 ? 'Nuovo adesivo!' : `${adesivi.length} nuovi adesivi!`}</small><div class="pc-nuovi-lista">${adesivi.map((a, k) => `<div class="pc-nuovo" style="--k:${k}">${adesivoHtml(a, 76)}<b>${esc(nomeAdesivo(a))}</b></div>`).join('')}</div></div>` : '';
  const sblocco = sbloccate.length && !e.unitaFinita
    ? `<p class="pc-sblocco">🔓 ${sbloccate.length === 1 ? 'Sbloccata la prossima lezione' : `Sbloccate ${sbloccate.length} lezioni`}</p>`
    : sbloccate.length ? '<p class="pc-sblocco">🔓 Si apre l\'unità successiva</p>' : '';
  const tessere = [
    `<div class="pc-tessera t-xp"><small>XP</small><b>+${xp}</b></div>`,
    tot > 0 ? `<div class="pc-tessera t-prec"><small>Precisione</small><b>${Math.round((limita(giuste, 0, tot) / tot) * 100)}%</b></div>` : '',
    `<div class="pc-tessera t-stelle"><small>Stelle</small><b>${stelle}/3</b></div>`,
  ].join('');
  return `<div class="pc-fine${stelle === 3 ? ' perfetta' : ''}">
    ${stelle > 0 ? `<div class="pc-coriandoli" aria-hidden="true">${Array.from({ length: 16 }, (_, k) => `<i style="--i:${k}"></i>`).join('')}</div>` : ''}
    <div class="pc-fine-pers">${pers(stelle === 0 ? 'regina' : 'asso', stelle === 0 ? 'triste' : 'festa', 128)}</div>
    <div class="pc-stelle-grandi" aria-label="${stelle} stelle su 3">${grandi}</div>
    <h2 class="pc-fine-titolo">${titolo}</h2>
    <p class="pc-fine-sotto">${e.titolo ? `${esc(e.titolo)} · ` : ''}${sotto}</p>
    <div class="pc-tessere">${tessere}</div>
    ${unitaFinita}${nuovi}${sblocco}
    <div class="pc-piede">
      <button class="pc-bottone" data-a="torna-mappa">Continua</button>
      ${stelle < 3 && e.id ? `<button class="pc-sec largo" data-a="apri-lezione" data-v="${esc(e.id)}">Rifalla per 3 stelle</button>` : ''}
    </div>
  </div>`;
}

// --- Benvenuto e test iniziale --------------------------------------------------------
export const ESPERIENZE = [
  { id: 'mai', emoji: '🐣', testo: 'Non ho mai giocato', sotto: 'Partiamo proprio dalle regole' },
  { id: 'regole', emoji: '📖', testo: 'Conosco le regole', sotto: 'So cosa batte cosa' },
  { id: 'amici', emoji: '🍕', testo: 'Gioco con gli amici', sotto: 'Partite in casa, ogni tanto' },
  { id: 'online', emoji: '💻', testo: 'Gioco spesso o online', sotto: 'Tornei, cash game, app' },
  { id: 'teoria', emoji: '🧠', testo: 'Studio la teoria', sotto: 'Range, GTO, solver' },
];

// benvenutoPercorso() → domanda; benvenutoPercorso('amici') o ({ esperienza }) → proposta del test
export function benvenutoPercorso(arg) {
  const esp = typeof arg === 'string' ? arg : arg && typeof arg === 'object' ? arg.esperienza : null;
  const scelta = ESPERIENZE.find((x) => x.id === esp);
  if (!scelta) {
    return `<div class="pc-benvenuto">
      <div class="pc-ben-testa pc-entra">${pers('regina', 'felice', 120)}
        <div class="pc-fumetto pc-fumetto-gr">Ciao! Sono la <b>Regina di Picche</b>. Ti accompagno nel mondo del poker, dalle regole al GTO. Quanto lo conosci già?</div>
      </div>
      <div class="pc-esperienze">${ESPERIENZE.map((x) => `<button class="pc-esp" data-a="esperienza" data-v="${x.id}">
        <span class="pc-esp-emoji" aria-hidden="true">${x.emoji}</span><span class="pc-esp-testo"><b>${x.testo}</b><small>${x.sotto}</small></span>
      </button>`).join('')}</div>
    </div>`;
  }
  if (scelta.id === 'mai') {
    return `<div class="pc-benvenuto">
      <div class="pc-ben-testa pc-entra">${pers('asso', 'felice', 120)}
        <div class="pc-fumetto pc-fumetto-gr">Perfetto, si parte dalle basi! Prima le carte e le combinazioni, poi come si gioca una mano. Un passo alla volta.</div>
      </div>
      <div class="pc-piede">
        <button class="pc-bottone" data-a="salta-test">Iniziamo!</button>
        <button class="pc-sec largo" data-a="cambia-esperienza">Cambia risposta</button>
      </div>
    </div>`;
  }
  return `<div class="pc-benvenuto">
    <div class="pc-ben-testa pc-entra">${pers('re', 'pensa', 120)}
      <div class="pc-fumetto pc-fumetto-gr">${scelta.emoji} ${esc(scelta.testo)}: bene! Facciamo un <b>test di 10 domande</b> per capire da dove partire. Ci vogliono circa 3 minuti, e non si perde niente.</div>
    </div>
    <ul class="pc-test-info">
      <li><span>🎯</span>Domande dalla più facile alla più difficile</li>
      <li><span>🚀</span>Salti le unità che conosci già</li>
      <li><span>🔁</span>Le lezioni saltate restano aperte per un ripasso</li>
    </ul>
    <div class="pc-piede">
      <button class="pc-bottone" data-a="inizia-test">Fai il test</button>
      <button class="pc-sec largo" data-a="salta-test">Parto dall'inizio</button>
      <button class="pc-link" data-a="cambia-esperienza">Cambia risposta</button>
    </div>
  </div>`;
}

const LIVELLI = {
  principiante: { emoji: '🐣', nome: 'Principiante' },
  base: { emoji: '🃏', nome: 'Base' },
  intermedio: { emoji: '♠️', nome: 'Intermedio' },
  avanzato: { emoji: '🎯', nome: 'Avanzato' },
  esperto: { emoji: '🧠', nome: 'Esperto' },
};

// esito: { unitaPartenza, livello, spiegazione, giuste?, totale? }, unita: UNITA (facoltative, per il titolo)
export function risultatoTest(esito, unita = []) {
  const e = esito && typeof esito === 'object' ? esito : {};
  const liv = LIVELLI[e.livello] || { emoji: '♣️', nome: e.livello ? String(e.livello).charAt(0).toUpperCase() + String(e.livello).slice(1) : 'Da scoprire' };
  const arr = lista(unita);
  const up = e.unitaPartenza;
  const u = (up && typeof up === 'object' ? up : null) || arr.find((x) => x && (x.id === up || x.numero === up)) || null;
  const numero = u && finito(u.numero) ? u.numero : finito(Number(up)) ? Number(up) : typeof up === 'string' && /^u\d+$/.test(up) ? Number(up.slice(1)) : 1;
  const tot = intero(e.totale, 0), giuste = intero(e.giuste, 0);
  const punteggio = tot > 0 ? `<div class="pc-test-punti"><b>${limita(giuste, 0, tot)}/${tot}</b><small>risposte giuste</small></div>` : '';
  const col = coloreSicuro(u && u.colore, 'var(--oro)');
  return `<div class="pc-risultato-test">
    <div class="pc-ben-testa pc-entra">${pers('regina', 'felice', 120)}
      <div class="pc-fumetto pc-fumetto-gr">${e.spiegazione ? md(e.spiegazione) : 'Fatto! Ecco da dove ti conviene partire.'}</div>
    </div>
    <div class="pc-livello"><span class="pc-livello-emoji" aria-hidden="true">${liv.emoji}</span><small>Il tuo livello</small><b>${esc(liv.nome)}</b></div>
    ${punteggio}
    <div class="pc-partenza" style="--u:${col}"><small>Parti dall'unità ${esc(numero)}</small><b>${esc(u && u.titolo ? u.titolo : `Unità ${numero}`)}</b>${numero > 1 ? `<span>Le unità prima sono segnate come superate.</span>` : ''}</div>
    <div class="pc-piede"><button class="pc-bottone" data-a="inizia-percorso">Vai al percorso</button></div>
  </div>`;
}

// --- Album ----------------------------------------------------------------------------
const RARITA = [['comune', 'Comuni'], ['raro', 'Rari'], ['epico', 'Epici']];
export function albumAdesivi(adesivi, posseduti) {
  const tutti = lista(adesivi).filter((a) => a && a.id != null);
  const miei = new Set(lista(posseduti).map((x) => (x && typeof x === 'object' ? x.id : x)));
  const presi = tutti.filter((a) => miei.has(a.id)).length;
  const pct = tutti.length ? Math.round((presi / tutti.length) * 100) : 0;
  const gruppi = RARITA.map(([r, nome]) => {
    const g = tutti.filter((a) => (a.rarita || 'comune') === r);
    if (!g.length) return '';
    return `<h3 class="pc-album-gruppo r-${r}">${nome} <small>${g.filter((a) => miei.has(a.id)).length}/${g.length}</small></h3>
      <div class="pc-album-griglia">${g.map((a) => (miei.has(a.id)
        ? `<div class="pc-album-voce preso rar-${r}">${adesivoHtml(a, 64, tutti)}<b>${esc(a.nome || '')}</b></div>`
        : `<div class="pc-album-voce rar-${r}"><span class="pc-ades-buio" aria-hidden="true">?</span><b>???</b>${a.come ? `<small class="pc-ades-come">${esc(a.come)}</small>` : ''}</div>`)).join('')}</div>`;
  }).join('');
  return `<div class="pc-album">
    <header class="barra-su"><button class="indietro" data-a="mappa" aria-label="Indietro">‹</button><h2>Album degli adesivi</h2></header>
    <div class="pc-album-corpo">
      <div class="pc-album-testa">${pers('fiche', 'felice', 64)}<div><b>${presi} di ${tutti.length}</b><small>adesivi raccolti</small>
        <div class="pc-album-barra"><i style="width:${pct}%"></i></div></div></div>
      ${tutti.length ? gruppi : '<p class="pc-aiuto">Nessun adesivo ancora: finisci le unità per sbloccarli.</p>'}
      <p class="pc-aiuto pc-centro">Sotto ogni adesivo che manca c'è scritto come vincerlo.</p>
    </div>
  </div>`;
}

// --- Energia finita, pubblicità di prova, Premium ------------------------------------
// e: { valore, max, prossimaTra, costoLezione?, premioPubblicita? }
export function popupEnergiaFinita(e) {
  const x = e && typeof e === 'object' ? e : {};
  const costo = Math.max(1, intero(x.costoLezione, 5));
  const premio = Math.max(1, intero(x.premioPubblicita, 5));
  const val = Math.max(0, intero(x.valore, 0));
  const attesa = finito(x.prossimaTra) && x.prossimaTra > 0 ? durata(x.prossimaTra) : null;
  return `<div class="velo pc-velo" data-a="chiudi-popup">
    <div class="popup pc-popup-energia" role="dialog" aria-label="Energia finita">
      <button class="pc-popup-x" data-a="chiudi-popup" aria-label="Chiudi">✕</button>
      ${pers('fiche', 'triste', 96)}
      <h3>Fiche finite!</h3>
      <p>Ogni lezione costa <b>${costo} fiche</b>, e te ne restano <b>${val}</b>.${attesa ? ` La prossima arriva tra <b>${attesa}</b>.` : ''}</p>
      <button class="pc-bottone" data-a="guarda-pubblicita">▶ Guarda una pubblicità <small>+${premio} fiche</small></button>
      <button class="pc-bottone oro" data-a="vai-premium">👑 Fiche infinite con Premium</button>
      <button class="pc-link" data-a="chiudi-popup">Aspetto, torno più tardi</button>
      <p class="pc-anteprima">Anteprima: le pubblicità e il Premium non sono ancora attivi.</p>
    </div>
  </div>`;
}

// secondi: quanti ne mancano (l'app ridisegna ogni secondo); opz: { totale, premio }
export function pubblicitaProva(secondi = 10, opz = {}) {
  const o = opz && typeof opz === 'object' ? opz : {};
  const totale = Math.max(1, intero(o.totale, 10));
  const s = limita(intero(secondi, totale), 0, totale);
  const premio = Math.max(1, intero(o.premio, 5));
  const p = ((totale - s) / totale) * 100;
  const fine = s === 0;
  return `<div class="pc-pubblicita" role="dialog" aria-label="Pubblicità di prova">
    <div class="pc-pub-su"><span class="pc-pub-tag">ANTEPRIMA</span><span>Pubblicità di prova</span>
      ${fine ? '' : '<button class="pc-pub-chiudi" data-a="chiudi-popup" aria-label="Chiudi senza premio">✕</button>'}</div>
    <div class="pc-pub-schermo">
      ${pers('jack', fine ? 'felice' : 'pensa', 120)}
      <b>Qui ci sarà una pubblicità</b>
      <p>Durerà 10-15 secondi. Per ora è solo una prova: nessuna pubblicità vera, nessun dato inviato a nessuno.</p>
    </div>
    <div class="pc-pub-giu">
      <div class="pc-pub-anello" style="--p:${p.toFixed(1)}%"><span>${s}</span></div>
      ${fine
        ? `<button class="pc-bottone verde" data-a="fine-pubblicita">Prendi +${premio} fiche</button>`
        : `<button class="pc-bottone" disabled>Ancora ${s} s…</button>`}
    </div>
  </div>`;
}

export function paginaPremium() {
  const voci = [
    ['⚡', 'Fiche infinite', 'Fai tutte le lezioni che vuoi, quando vuoi.'],
    ['🚫', 'Niente pubblicità', 'Neanche nell\'allenamento libero.'],
    ['🎴', 'Adesivi esclusivi', 'Una piccola collezione solo per chi sostiene l\'app.'],
    ['💚', 'Sostieni lo sviluppo', 'Più lezioni, più spot risolti, più solver.'],
  ];
  return `<div class="pc-premium">
    <header class="barra-su"><button class="indietro" data-a="mappa" aria-label="Indietro">‹</button><h2>Premium</h2></header>
    <div class="pc-prem-eroe">
      <div class="pc-prem-pers">${pers('fiche', 'festa', 88)}${pers('regina', 'felice', 88)}</div>
      <h2>GTO Trainer <span>Premium</span></h2>
      <p>Tutto il percorso senza attese, tutto l'allenamento senza interruzioni.</p>
    </div>
    <ul class="pc-prem-voci">${voci.map(([ic, t, s]) => `<li><span class="pc-prem-ic">${ic}</span><div><b>${t}</b><small>${s}</small></div></li>`).join('')}</ul>
    <div class="pc-prem-prezzo"><b>2-3 €</b><small>al mese · prezzo da decidere</small></div>
    <div class="pc-piede">
      <button class="pc-bottone oro" disabled>Presto disponibile</button>
      <p class="pc-anteprima">Anteprima: nessun pagamento, niente da attivare. Quando arriverà, lo troverai qui.</p>
      <button class="pc-link" data-a="mappa">Torna al percorso</button>
    </div>
  </div>`;
}
