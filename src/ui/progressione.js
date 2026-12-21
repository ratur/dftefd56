// Schermate della progressione: fasce ELO, grafico, mappa delle situazioni,
// promozioni, missioni, riepilogo di sessione, sblocchi.
// Tutte le funzioni restituiscono stringhe HTML (niente DOM): i bottoni portano
// data-a (e data-v / data-t) che l'app gestisce nel suo click unico.
// Formati in docs/progressione-contratto.md.

// --- Aiuti -------------------------------------------------------------------
const ROMANI = ['', 'I', 'II', 'III'];
const NOMI_TIPO = { tavolo: 'Tavoli', dorso: 'Dorsi', avatar: 'Avatar', cornice: 'Cornici' };
const ORDINE_TIPI = ['tavolo', 'dorso', 'avatar', 'cornice'];
const GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

// Fasce di ripiego per i colori e per le bande del grafico, se l'app non passa le sue.
// Limiti indicativi: quelli veri arrivano da progressi.js (opzione `fasce`).
export const FASCE_GRAFICO = [
  { id: 'bronzo', nome: 'Bronzo', colore: '#c08350', min: -Infinity, max: 900 },
  { id: 'argento', nome: 'Argento', colore: '#b9c4cc', min: 900, max: 1050 },
  { id: 'oro', nome: 'Oro', colore: '#e8b931', min: 1050, max: 1200 },
  { id: 'platino', nome: 'Platino', colore: '#5fd3c6', min: 1200, max: 1350 },
  { id: 'diamante', nome: 'Diamante', colore: '#6aa8ff', min: 1350, max: 1500 },
  { id: 'maestro', nome: 'Maestro', colore: '#c77dff', min: 1500, max: 1650 },
  { id: 'solver', nome: 'Solver', colore: '#ff6b81', min: 1650, max: Infinity },
];
const COLORE_DI = Object.fromEntries(FASCE_GRAFICO.map((f) => [f.id, f.colore]));

function esc(x) {
  return String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const finito = (x) => typeof x === 'number' && Number.isFinite(x);
const limita = (x, a, b) => Math.min(b, Math.max(a, x));

// numero con la virgola italiana
function num(x, dec = 1) {
  if (!finito(x)) return '';
  return x.toFixed(dec).replace('.', ',').replace('-', '−');
}
function pct(x) {
  return finito(x) ? `${Math.round(limita(x, 0, 1) * 100)}%` : '—';
}
// colore sicuro da mettere in un attributo style
function coloreSicuro(c, ripiego = 'var(--oro)') {
  return typeof c === 'string' && /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|hsla?\([\d\s.,%deg]+\)|var\(--[\w-]+\))$/i.test(c.trim()) ? c.trim() : ripiego;
}
function coloreFascia(f) {
  return coloreSicuro(f?.colore, COLORE_DI[f?.id] || 'var(--oro)');
}

// 'YYYY-MM-DD' → giorni dal 1970 (UTC, niente fusi orari)
function giornoNum(g) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(g ?? ''));
  if (!m) return null;
  return Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5);
}
function oggiStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function dataBreve(g) {
  const n = giornoNum(g);
  if (n == null) return '';
  const d = new Date(n * 864e5);
  return `${d.getUTCDate()} ${MESI[d.getUTCMonth()]}`;
}

// --- Fascia --------------------------------------------------------------------
// Stemma a scudo: colore della fascia, gradino romano dentro (★ per Solver).
function scudo(fascia, dim) {
  const col = coloreFascia(fascia);
  const solver = fascia?.id === 'solver';
  const segno = solver ? '★' : ROMANI[fascia?.gradino] || '';
  return `<svg class="pg-scudo" viewBox="0 0 40 46" width="${dim}" height="${Math.round(dim * 1.15)}" aria-hidden="true">
    <path d="M20 2 L37 8 V22 C37 33 29.5 40.5 20 44 C10.5 40.5 3 33 3 22 V8 Z" fill="${col}" stroke="rgba(0,0,0,.45)" stroke-width="2"/>
    <path d="M20 5 L34 10 V22 C34 31 28 37.5 20 41 Z" fill="rgba(0,0,0,.16)"/>
    <path d="M20 5 L6 10 V16 C12 13 16 12.5 20 12.5 Z" fill="rgba(255,255,255,.28)"/>
    <text x="20" y="${segno.length > 2 ? 28.5 : 29}" text-anchor="middle" font-size="${segno.length > 2 ? 13 : 16}" font-weight="800" fill="#17120a">${segno}</text>
  </svg>`;
}

export function badgeFascia(fascia, { piccolo = false, provvisorio = false } = {}) {
  if (!fascia) return piccolo ? '<span class="pg-fascia-mini pg-vuota">—</span>' : '<div class="pg-fascia pg-vuota"><span>Nessuna fascia ancora</span></div>';
  const col = coloreFascia(fascia);
  const etichetta = esc(fascia.etichetta || fascia.nome || '');
  const prov = provvisorio ? '<span class="pg-provv">provvisorio</span>' : '';
  if (piccolo) {
    return `<span class="pg-fascia-mini${provvisorio ? ' provv' : ''}" style="--pg-col:${col}">${scudo(fascia, 16)}<span>${etichetta}</span>${provvisorio ? '<i title="provvisorio">?</i>' : ''}</span>`;
  }
  const p = finito(fascia.progresso) ? limita(fascia.progresso, 0, 1) : 0;
  let sotto;
  if (!fascia.prossima) {
    sotto = '<small>In cima alla scala</small>';
  } else {
    const mancano = finito(fascia.min) && finito(fascia.max) ? Math.max(1, Math.ceil((fascia.max - fascia.min) * (1 - p))) : null;
    sotto = `<small>${mancano != null ? `ancora ${mancano} punti per ` : 'prossima: '}<b>${esc(fascia.prossima)}</b></small>`;
  }
  return `<div class="pg-fascia${fascia.id === 'solver' ? ' pg-solver' : ''}" style="--pg-col:${col}">
    ${scudo(fascia, 44)}
    <div class="pg-fascia-testo">
      <div class="pg-fascia-nome"><b>${etichetta}</b>${prov}</div>
      <div class="pg-barretta" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(p * 100)}"><i style="width:${(p * 100).toFixed(1)}%"></i></div>
      ${sotto}
    </div>
  </div>`;
}

// --- Grafico ELO -----------------------------------------------------------------
// Unisce le fasce per id (se arrivano i gradini, prende il min più basso e il max più alto).
function fasceIntere(fasce) {
  const lista = Array.isArray(fasce) && fasce.length ? fasce : FASCE_GRAFICO;
  const per = new Map();
  for (const f of lista) {
    if (!f || f.id == null) continue;
    const min = finito(f.min) ? f.min : -Infinity;
    const max = finito(f.max) ? f.max : Infinity;
    const c = per.get(f.id);
    if (c) { c.min = Math.min(c.min, min); c.max = Math.max(c.max, max); } else per.set(f.id, { id: f.id, nome: f.nome || f.id, colore: coloreFascia(f), min, max });
  }
  return [...per.values()].sort((a, b) => a.min - b.min);
}

export function graficoElo(punti, { altezza = 170, fasce = null, larghezza = 340 } = {}) {
  const validi = (Array.isArray(punti) ? punti : []).filter((p) => p && finito(p.elo) && giornoNum(p.g) != null)
    .sort((a, b) => giornoNum(a.g) - giornoNum(b.g));
  if (!validi.length) {
    return '<div class="pg-grafico pg-grafico-vuoto"><p>Ancora nessun dato.</p><small>Gioca qualche decisione: qui vedrai come cambia il tuo ELO giorno per giorno.</small></div>';
  }
  if (validi.length === 1) {
    const p = validi[0];
    return `<div class="pg-grafico pg-grafico-vuoto"><p><b>${Math.round(p.elo)}</b> <small>il ${esc(dataBreve(p.g))}</small></p><small>Per disegnare la curva serve almeno un altro giorno di gioco.</small></div>`;
  }
  const W = larghezza, H = altezza;
  const sx = 36, dx = 46, su = 10, giu = 22; // margini: a destra c'è il valore finale
  const elos = validi.map((p) => p.elo);
  let lo = Math.min(...elos), hi = Math.max(...elos);
  const pad = Math.max(15, (hi - lo) * 0.12);
  lo = Math.floor((lo - pad) / 25) * 25;
  hi = Math.ceil((hi + pad) / 25) * 25;
  if (hi - lo < 100) { const m = (hi + lo) / 2; lo = Math.floor((m - 50) / 25) * 25; hi = lo + 100; }
  const g0 = giornoNum(validi[0].g), g1 = giornoNum(validi[validi.length - 1].g);
  const X = (g) => sx + ((giornoNum(g) - g0) / Math.max(1, g1 - g0)) * (W - sx - dx);
  const Y = (e) => su + (1 - (e - lo) / (hi - lo)) * (H - su - giu);
  const base = H - giu;

  // bande delle fasce attraversate
  const bande = fasceIntere(fasce).filter((f) => f.max > lo && f.min < hi);
  const bandeHtml = bande.map((f) => {
    const y1 = Y(Math.min(f.max, hi)), y2 = Y(Math.max(f.min, lo));
    const alto = y2 - y1;
    const nome = alto >= 13 ? `<text class="pg-g-banda" x="${sx + 4}" y="${(y1 + 11).toFixed(1)}">${esc(f.nome)}</text>` : '';
    return `<rect x="${sx}" y="${y1.toFixed(1)}" width="${W - sx - dx}" height="${alto.toFixed(1)}" fill="${f.colore}" fill-opacity=".09"/>${nome}`;
  }).join('');
  // tacche: i confini delle fasce, se non troppo vicini; altrimenti gli estremi
  let tacche = bande.map((f) => f.min).filter((v) => v > lo && v < hi);
  tacche = [lo, ...tacche, hi].filter((v, i, a) => i === 0 || Y(a[i - 1]) - Y(v) >= 14 || v === hi);
  if (tacche.length >= 2 && Y(tacche[tacche.length - 2]) - Y(hi) < 14) tacche.splice(tacche.length - 2, 1);
  const taccheHtml = tacche.map((v) => `<line class="pg-g-griglia" x1="${sx}" x2="${W - dx}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text class="pg-g-asse" x="${sx - 5}" y="${(Y(v) + 3.5).toFixed(1)}" text-anchor="end">${Math.round(v)}</text>`).join('');

  const pts = validi.map((p) => [X(p.g), Y(p.elo)]);
  const linea = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const area = `${linea} L${pts[pts.length - 1][0].toFixed(1)} ${base} L${pts[0][0].toFixed(1)} ${base} Z`;
  const [ux, uy] = pts[pts.length - 1];
  const ultimo = validi[validi.length - 1];
  const primo = validi[0];
  const delta = Math.round(ultimo.elo - primo.elo);

  // punti toccabili: colonna invisibile larga, al tocco compare il valore
  const colonna = (W - sx - dx) / Math.max(1, validi.length - 1);
  const tocchi = validi.map((p, i) => {
    const [x, y] = pts[i];
    const largo = Math.max(14, Math.min(40, colonna));
    const tx = limita(x, sx + 38, W - 40);
    const sopra = y - 30 < su ? y + 12 : y - 30;
    return `<g class="pg-g-punto" tabindex="0">
      <rect x="${(x - largo / 2).toFixed(1)}" y="${su}" width="${largo.toFixed(1)}" height="${base - su}" fill="transparent"/>
      <line class="pg-g-mirino" x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${su}" y2="${base}"/>
      <circle class="pg-g-tondo" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4"/>
      <g class="pg-g-tip"><rect x="${(tx - 38).toFixed(1)}" y="${sopra.toFixed(1)}" width="76" height="20" rx="6"/><text x="${tx.toFixed(1)}" y="${(sopra + 14).toFixed(1)}" text-anchor="middle">${Math.round(p.elo)} · ${esc(dataBreve(p.g))}</text></g>
      <title>${esc(dataBreve(p.g))}: ${Math.round(p.elo)}</title>
    </g>`;
  }).join('');

  const descr = `ELO dal ${dataBreve(primo.g)} al ${dataBreve(ultimo.g)}: da ${Math.round(primo.elo)} a ${Math.round(ultimo.elo)} (${delta >= 0 ? '+' : '−'}${Math.abs(delta)}), ${validi.length} giorni giocati.`;
  return `<figure class="pg-grafico">
    <svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(descr)}">
      ${bandeHtml}
      ${taccheHtml}
      <path class="pg-g-area" d="${area}"/>
      <path class="pg-g-linea" d="${linea}"/>
      <text class="pg-g-asse" x="${sx}" y="${H - 6}">${esc(dataBreve(primo.g))}</text>
      <text class="pg-g-asse" x="${W - dx}" y="${H - 6}" text-anchor="end">${esc(dataBreve(ultimo.g))}</text>
      <circle class="pg-g-fine" cx="${ux.toFixed(1)}" cy="${uy.toFixed(1)}" r="4.5"/>
      <text class="pg-g-valore" x="${(ux + 8).toFixed(1)}" y="${(uy + 4.5).toFixed(1)}">${Math.round(ultimo.elo)}</text>
      ${tocchi}
    </svg>
    <figcaption><span class="${delta > 0 ? 'pg-su' : delta < 0 ? 'pg-giu' : ''}">${delta > 0 ? '▲ +' : delta < 0 ? '▼ −' : '= '}${Math.abs(delta)}</span> in ${validi.length} giorni giocati</figcaption>
  </figure>`;
}

export function selettoreGrafico(modoAttivo = 'medio') {
  const modi = [['preflop', 'Preflop'], ['postflop', 'Postflop'], ['mano', 'Mano'], ['medio', 'Media']];
  return `<div class="chips pg-selettore">${modi.map(([id, nome]) => `<button class="chip${id === modoAttivo ? ' on' : ''}" data-a="grafico-modo" data-v="${id}">${nome}</button>`).join('')}</div>`;
}

// --- Perdita in bb -----------------------------------------------------------------
export function rigaPerdita(perditaBb, stimata = false) {
  if (!finito(perditaBb)) return '';
  const v = Math.abs(perditaBb);
  if (v < 0.005) return '<span class="pg-perdita pg-p-zero">nessuna perdita</span>';
  const gravita = v < 0.3 ? 'lieve' : v < 1 ? 'media' : 'grave';
  const testo = `−${num(v, v < 0.1 ? 2 : 1)}bb`;
  return `<span class="pg-perdita pg-p-${gravita}"${stimata ? ' title="stima"' : ''}>${stimata ? '≈' : ''}${testo}</span>`;
}

// --- Mappa delle situazioni ----------------------------------------------------------
const POCHI_DATI = 10;
const ELO_BARRA = [700, 1800];

export function mappaSituazioni(lista) {
  const righe = (Array.isArray(lista) ? lista : []).filter((r) => r && r.id != null);
  if (!righe.length) {
    return '<div class="pg-mappa pg-vuota"><p>Nessuna situazione ancora.</p><small>Dopo qualche decisione qui vedi dove giochi meglio e dove perdi di più.</small></div>';
  }
  const ordinate = [...righe].sort((a, b) => (finito(b.elo) ? b.elo : -1e9) - (finito(a.elo) ? a.elo : -1e9));
  const affidabili = ordinate.filter((r) => (r.n || 0) >= POCHI_DATI && finito(r.elo));
  const forti = new Set(affidabili.slice(0, 3).map((r) => r.id));
  const deboli = new Set(affidabili.filter((r) => !forti.has(r.id)).slice(-3).map((r) => r.id));
  const voci = ordinate.map((r) => {
    const pochi = (r.n || 0) < POCHI_DATI || !finito(r.elo);
    const classe = pochi ? 'pg-pochi' : forti.has(r.id) ? 'pg-forte' : deboli.has(r.id) ? 'pg-debole' : '';
    const largo = finito(r.elo) ? limita((r.elo - ELO_BARRA[0]) / (ELO_BARRA[1] - ELO_BARRA[0]), 0.02, 1) : 0;
    const segno = pochi ? '<em class="pg-segno">pochi dati</em>' : forti.has(r.id) ? '<em class="pg-segno">punto forte</em>' : deboli.has(r.id) ? '<em class="pg-segno">da allenare</em>' : '';
    const n = r.n || 0;
    return `<li class="${classe}" style="--pg-col:${coloreFascia(r.fascia)}">
      <div class="pg-m-testa"><b class="pg-m-nome">${esc(r.nome || r.id)}</b>${segno}<button class="chip pg-allena" data-a="allena-gruppo" data-v="${esc(r.id)}">Allena</button></div>
      <div class="pg-m-riga">
        <div class="pg-m-barra"><i style="width:${(largo * 100).toFixed(1)}%"></i></div>
        <span class="pg-m-elo">${finito(r.elo) ? Math.round(r.elo) : '—'}</span>
      </div>
      <div class="pg-m-piede">
        ${badgeFascia(r.fascia, { piccolo: true })}
        <small>${n} ${n === 1 ? 'decisione' : 'decisioni'}</small>
        ${finito(r.perditaMedia) ? `<small class="pg-m-perdita" title="perdita media a decisione">${rigaPerdita(r.perditaMedia, true)}</small>` : ''}
      </div>
    </li>`;
  }).join('');
  return `<div class="pg-mappa-box"><p class="pg-m-legenda">Dal più forte al più debole · perdita media a decisione</p><ul class="pg-mappa">${voci}</ul></div>`;
}

// --- Promozione / discesa di fascia ----------------------------------------------------
export function schermataPromozione({ fasciaPrima = null, fasciaDopo = null, direzione = 'su', piazzamento = false } = {}) {
  const su = direzione !== 'giu';
  const col = coloreFascia(fasciaDopo);
  const prima = esc(fasciaPrima?.etichetta || fasciaPrima?.nome || '');
  const dopo = esc(fasciaDopo?.etichetta || fasciaDopo?.nome || '');
  if (!su) {
    return `<div class="velo pg-velo" data-a="chiudi-popup"><div class="popup pg-discesa" style="--pg-col:${col}">
      <div class="pg-scudo-grande">${scudo(fasciaDopo, 64)}</div>
      <h3>Fascia persa</h3>
      <p>${prima ? `Da <b>${prima}</b> a <b>${dopo}</b>.` : `Ora sei in <b>${dopo}</b>.`}</p>
      <p class="aiuto">Capita a tutti dopo qualche errore di fila. Bastano poche decisioni buone per risalire.</p>
      <button class="grande" data-a="chiudi-popup">Continua</button>
    </div></div>`;
  }
  const coriandoli = Array.from({ length: 18 }, (_, i) => `<i style="--i:${i}"></i>`).join('');
  return `<div class="pg-promo${fasciaDopo?.id === 'solver' ? ' pg-solver' : ''}" style="--pg-col:${col}" role="dialog" aria-label="Nuova fascia">
    <div class="pg-coriandoli" aria-hidden="true">${coriandoli}</div>
    <div class="pg-promo-corpo">
      <small class="pg-promo-sopra">${piazzamento ? 'Piazzamento completato' : 'Nuova fascia'}</small>
      <div class="pg-scudo-grande pg-sale">${scudo(fasciaDopo, 120)}</div>
      <h2>${dopo || 'Promozione!'}</h2>
      ${piazzamento ? '<p>Dopo 30 decisioni ecco la tua fascia. Da qui si sale e si scende davvero.</p>' : prima ? `<p>Da <b>${prima}</b> a <b>${dopo}</b></p>` : ''}
      <p class="aiuto">${fasciaDopo?.id === 'solver' ? 'Sei in cima: giochi come il solver.' : fasciaDopo?.prossima ? `Prossimo obiettivo: <b>${esc(fasciaDopo.prossima)}</b>` : ''}</p>
      <button class="grande" data-a="chiudi-popup">Avanti</button>
    </div>
  </div>`;
}

// --- Missioni ------------------------------------------------------------------------
function testoScadenza(scade, oggi) {
  const a = giornoNum(oggi), b = giornoNum(scade);
  if (a == null || b == null) return '';
  const d = b - a;
  if (d < 0) return 'scaduta';
  if (d === 0) return 'scade stasera';
  if (d === 1) return 'scade domani';
  if (d < 7) return `scade ${GIORNI[new Date(b * 864e5).getUTCDay()]}`;
  return `scade il ${dataBreve(scade)}`;
}

export function cartaMissione(m, { oggi = oggiStr() } = {}) {
  if (!m) return '';
  const obiettivo = finito(m.obiettivo) && m.obiettivo > 0 ? m.obiettivo : 1;
  const fatto = finito(m.fatto) ? Math.max(0, m.fatto) : 0;
  const fatta = !!m.completata || fatto >= obiettivo;
  const p = limita(fatto / obiettivo, 0, 1);
  const cifra = (x) => (Number.isInteger(x) ? String(x) : num(x, 1));
  const scad = fatta ? 'completata' : testoScadenza(m.scade, oggi);
  return `<div class="pg-missione${fatta ? ' fatta' : ''}">
    <span class="pg-spunta" aria-hidden="true">${fatta ? '✓' : ''}</span>
    <div class="pg-mis-testo">
      <b>${esc(m.titolo || 'Missione')}</b>
      ${m.descrizione ? `<small>${esc(m.descrizione)}</small>` : ''}
      <div class="pg-barretta"><i style="width:${(p * 100).toFixed(1)}%"></i></div>
      <div class="pg-mis-piede"><small>${cifra(Math.min(fatto, obiettivo))}/${cifra(obiettivo)}</small><small class="${scad === 'scade stasera' ? 'pg-urgente' : ''}">${scad}</small></div>
    </div>
    <span class="pg-mis-xp">+${finito(m.xp) ? Math.round(m.xp) : 0}<small>XP</small></span>
  </div>`;
}

export function pannelloMissioni({ giornaliere = [], settimanale = null, oggi = oggiStr() } = {}) {
  const gior = (Array.isArray(giornaliere) ? giornaliere : []).filter(Boolean);
  const fatte = gior.filter((m) => m.completata || (finito(m.fatto) && finito(m.obiettivo) && m.fatto >= m.obiettivo)).length;
  return `<section class="pg-missioni">
    <h3>Missioni di oggi${gior.length ? ` <span class="pg-conto">${fatte}/${gior.length}</span>` : ''}</h3>
    ${gior.length ? gior.map((m) => cartaMissione(m, { oggi })).join('') : '<p class="aiuto">Le missioni di oggi arrivano alla prossima apertura.</p>'}
    ${settimanale ? `<h3>Missione della settimana</h3>${cartaMissione(settimanale, { oggi })}` : ''}
  </section>`;
}

// --- Riepilogo del blocco da 20 --------------------------------------------------------
function descriviDecisione(x) {
  if (!x) return '';
  if (typeof x === 'string') return esc(x);
  const nome = x.nome || x.titolo || x.descrizione || x.gruppo?.nome || (typeof x.gruppo === 'string' ? x.gruppo : '') || x.categoria || '';
  const extra = finito(x.perditaBb) ? ` ${rigaPerdita(x.perditaBb, x.perditaStimata ?? true)}` : '';
  return `${esc(nome)}${extra}`;
}

export function riepilogoSessione(s) {
  const voto = String(s?.voto || '—').slice(0, 2);
  const classe = /^[SABCD]$/.test(voto) ? `pg-voto-${voto.toLowerCase()}` : '';
  const frasi = { S: 'Da solver!', A: 'Ottimo blocco', B: 'Buon blocco', C: 'Si può fare meglio', D: 'Blocco difficile' };
  const migliore = descriviDecisione(s?.migliore);
  const peggiore = descriviDecisione(s?.peggiore);
  const n = finito(s?.n) ? s.n : 20;
  return `<div class="velo pg-velo" data-a="chiudi-popup"><div class="popup pg-riepilogo">
    <small>Fine blocco · ${n} decisioni</small>
    <div class="pg-voto ${classe}">${esc(voto)}</div>
    <h3>${frasi[voto] || 'Blocco finito'}</h3>
    <div class="pg-numeri">
      <div><b>${pct(s?.precisione)}</b><small>precisione</small></div>
      <div><b>${finito(s?.perditaMedia) ? rigaPerdita(s.perditaMedia, s.perditaStimata ?? false) : '—'}</b><small>perdita media</small></div>
      <div><b class="pg-oro">+${finito(s?.bonusXp) ? Math.round(s.bonusXp) : 0}</b><small>bonus XP</small></div>
    </div>
    ${migliore || peggiore ? `<ul class="pg-estremi">
      ${migliore ? `<li><span>👍 Migliore</span><span>${migliore}</span></li>` : ''}
      ${peggiore ? `<li><span>👎 Peggiore</span><span>${peggiore}</span></li>` : ''}
    </ul>` : ''}
    <button class="grande" data-a="chiudi-popup">Continua</button>
  </div></div>`;
}

// --- Sblocchi ----------------------------------------------------------------------------
// anteprima: un colore o un gradiente → campione; un'emoji o testo corto → mostrato così.
function stileAnteprima(a) {
  if (typeof a !== 'string') return '';
  const t = a.trim();
  if (/^(#[0-9a-f]{3,8}|rgba?\([^;{}"<>]*\)|(repeating-)?(linear|radial|conic)-gradient\([^;{}"<>]*\))$/i.test(t)) return t;
  return '';
}

export function anteprimaSblocco(s) {
  const tipo = ORDINE_TIPI.includes(s?.tipo) ? s.tipo : 'tavolo';
  const sfondo = stileAnteprima(s?.anteprima);
  const testo = !sfondo && typeof s?.anteprima === 'string' && s.anteprima.length <= 4 ? esc(s.anteprima) : '';
  const st = sfondo ? ` style="--pg-ant:${esc(sfondo)}"` : '';
  if (tipo === 'avatar') return `<span class="pg-ant pg-ant-avatar"${st}>${testo || esc(s?.id === 'classico' ? '🦈' : (s?.nome || '?').slice(0, 1))}</span>`;
  return `<span class="pg-ant pg-ant-${tipo}${sfondo ? ' colorata' : ''}"${st}>${testo}</span>`;
}

export function grigliaSblocchi(sblocchi, livello = 1, scelte = {}) {
  const lista = (Array.isArray(sblocchi) ? sblocchi : []).filter((s) => s && ORDINE_TIPI.includes(s.tipo));
  const liv = finito(livello) ? livello : 1;
  const sc = scelte || {};
  return `<div class="pg-sblocchi">${ORDINE_TIPI.map((tipo) => {
    const voci = lista.filter((s) => s.tipo === tipo);
    // il default "classico" c'è sempre, così si può tornare indietro
    if (tipo !== 'avatar' && !voci.some((s) => s.id === 'classico')) voci.unshift({ livello: 1, tipo, id: 'classico', nome: 'Classico', anteprima: '' });
    if (!voci.length) return '';
    voci.sort((a, b) => (a.livello || 0) - (b.livello || 0));
    const attivo = sc[tipo] ?? 'classico';
    return `<section><h3>${NOMI_TIPO[tipo]}</h3><div class="pg-sb-griglia">${voci.map((s) => {
      const lv = finito(s.livello) ? s.livello : 1;
      const nome = esc(s.nome || s.id);
      if (lv > liv) {
        return `<div class="pg-sb bloccato" aria-label="${nome}, si sblocca al livello ${lv}">${anteprimaSblocco(s)}<span class="pg-lucchetto" aria-hidden="true">🔒</span><b>${nome}</b><small>livello ${lv}</small></div>`;
      }
      const on = String(attivo) === String(s.id);
      return `<button class="pg-sb${on ? ' on' : ''}" data-a="scegli-tema" data-t="${tipo}" data-v="${esc(s.id)}" aria-pressed="${on}">${anteprimaSblocco(s)}<b>${nome}</b><small>${on ? 'in uso' : 'scegli'}</small></button>`;
    }).join('')}</div></section>`;
  }).join('')}</div>`;
}

export function avvisoSblocco(elenco) {
  const lista = (Array.isArray(elenco) ? elenco : []).filter(Boolean);
  if (!lista.length) return '';
  const singolare = { tavolo: 'tavolo', dorso: 'dorso', avatar: 'avatar', cornice: 'cornice' };
  return `<div class="velo pg-velo" data-a="chiudi-popup"><div class="popup pg-avviso">
    <h3>${lista.length > 1 ? 'Nuovi sblocchi!' : 'Nuovo sblocco!'}</h3>
    <ul class="pg-nuovi">${lista.map((s) => `<li>${anteprimaSblocco(s)}<div><b>${esc(s.nome || s.id)}</b><small>${singolare[s.tipo] || ''}${finito(s.livello) ? ` · livello ${s.livello}` : ''}</small></div></li>`).join('')}</ul>
    <button class="grande" data-a="vedi-sblocchi">Provali ora</button>
    <button class="sottile" data-a="chiudi-popup">Più tardi</button>
  </div></div>`;
}
