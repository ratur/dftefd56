// Personaggi del Percorso e adesivi (premi), disegnati da noi in SVG inline.
// Nessuna immagine esterna: ogni funzione restituisce una stringa <svg>.
//
//   personaggio(id, espressione = 'normale', { dimensione = 96, animato = false })
//   adesivo(id, { dimensione = 72 })
//   PERSONAGGI, ESPRESSIONI, ADESIVI
//
// Ogni chiamata usa id interni nuovi (gradienti, clipPath), così più disegni nella
// stessa pagina non si pestano i piedi. Un id o un'espressione sconosciuti non
// lanciano: si ripiega su regina/normale e su un adesivo generico.
// Formati in docs/percorso-contratto.md.

// --- Aiuti -------------------------------------------------------------------
const INCHIOSTRO = '#2b2233';
const CARTA_CHIARA = '#fffbf3';
const CARTA_SCURA = '#f0e2c8';
const SEMI = { s: '#2b2233', h: '#e0393f', d: '#2f74e0', c: '#22994a' };

const BASE = Math.random().toString(36).slice(2, 6);
let contatore = 0;
const nuovoId = () => `pg${BASE}${(++contatore).toString(36)}`;

function esc(x) {
  return String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
// numeri corti e mai NaN nell'SVG
const n = (x) => (Number.isFinite(x) ? Math.round(x * 100) / 100 : 0);

function misura(v, ripiego) {
  const x = Number(v);
  return Number.isFinite(x) && x > 0 ? Math.min(1024, Math.max(8, Math.round(x))) : ripiego;
}

function hexRgb(h) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(h || ''));
  const v = m ? parseInt(m[1], 16) : 0x888888;
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}
function mescola(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  return '#' + A.map((x, i) => Math.round(x + (B[i] - x) * t).toString(16).padStart(2, '0')).join('');
}
const chiaro = (c, t) => mescola(c, '#ffffff', t);
const scuro = (c, t) => mescola(c, '#000000', t);

// --- Semi (centrati in 0,0, alti circa 20) -------------------------------------
const PATH_CUORE = 'M0 8.5C-9.5 2-11 -4 -6.6 -7.6C-3.6 -9.8 -0.8 -8 0 -5.2C0.8 -8 3.6 -9.8 6.6 -7.6C11 -4 9.5 2 0 8.5Z';
const PATH_PICCHE = 'M0 -9.5C-3 -5.2-10 -2.2-9.2 3C-8.5 6.6-4.2 7.2-1.3 4.6L-3.2 9.5H3.2L1.3 4.6C4.2 7.2 8.5 6.6 9.2 3C10 -2.2 3 -5.2 0 -9.5Z';
const PATH_QUADRI = 'M0 -10.5Q3.6 -4.8 7.6 0Q3.6 4.8 0 10.5Q-3.6 4.8 -7.6 0Q-3.6 -4.8 0 -10.5Z';
const FIORI_INTERNO = '<circle cy="-4.6" r="4.5"/><circle cx="-4.9" cy="1.5" r="4.5"/><circle cx="4.9" cy="1.5" r="4.5"/><path d="M-1.3 1L-3.2 9.5H3.2L1.3 1Z"/>';

function seme(s, x, y, k = 1, colore = SEMI[s], tratto = '') {
  const t = `transform="translate(${n(x)} ${n(y)}) scale(${n(k)})"`;
  const st = tratto ? ` stroke="${tratto}" stroke-width="${n(2 / k)}" stroke-linejoin="round"` : '';
  if (s === 'c') return `<g ${t} fill="${colore}"${st}>${FIORI_INTERNO}</g>`;
  const d = s === 'h' ? PATH_CUORE : s === 'd' ? PATH_QUADRI : PATH_PICCHE;
  return `<path ${t} d="${d}" fill="${colore}"${st}/>`;
}

function stella(x, y, r, colore, punte = 5, tratto = INCHIOSTRO, spessore = 2) {
  const p = [];
  for (let i = 0; i < punte * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / punte;
    const rr = i % 2 ? r * 0.48 : r;
    p.push(`${n(x + rr * Math.cos(a))} ${n(y + rr * Math.sin(a))}`);
  }
  const st = tratto ? ` stroke="${tratto}" stroke-width="${spessore}" stroke-linejoin="round"` : '';
  return `<path d="M${p.join('L')}Z" fill="${colore}"${st}/>`;
}
// scintilla a quattro punte
function scintilla(x, y, r, colore = '#ffe27a') {
  const q = r * 0.28;
  return `<path d="M${n(x)} ${n(y - r)}Q${n(x + q)} ${n(y - q)} ${n(x + r)} ${n(y)}Q${n(x + q)} ${n(y + q)} ${n(x)} ${n(y + r)}Q${n(x - q)} ${n(y + q)} ${n(x - r)} ${n(y)}Q${n(x - q)} ${n(y - q)} ${n(x)} ${n(y - r)}Z" fill="${colore}"/>`;
}

// --- Elenchi pubblici ----------------------------------------------------------
export const ESPRESSIONI = ['normale', 'felice', 'pensa', 'sorpresa', 'triste', 'festa'];

export const PERSONAGGI = [
  { id: 'regina', nome: 'Regina di Picche', colore: '#8b6cf0', seme: 's', carattere: 'La guida: calma, chiara, un po\' ironica' },
  { id: 'asso', nome: 'Asso di Cuori', colore: '#e5534b', seme: 'h', carattere: 'Entusiasta: festeggia e incoraggia' },
  { id: 'jack', nome: 'Jack di Fiori', colore: '#3fa66b', seme: 'c', carattere: 'Furbo: bluff, fold equity e trappole' },
  { id: 're', nome: 'Re di Quadri', colore: '#4a8ff0', seme: 'd', carattere: 'Saggio: outs, pot odds, EV' },
  { id: 'fiche', nome: 'Fiche', colore: '#e6b84f', seme: '', carattere: 'La mascotte: energia e premi' },
];
const PER_ID = Object.fromEntries(PERSONAGGI.map((p) => [p.id, p]));

// --- Faccia --------------------------------------------------------------------
// f = { x, y (occhi), dx (mezza distanza fra gli occhi), by (bocca), stile }
function sopracciglio(cx, cy, rot, curva = 1.6) {
  return `<path d="M${n(cx - 4.2)} ${n(cy + 0.8)}Q${n(cx)} ${n(cy - curva)} ${n(cx + 4.2)} ${n(cy + 0.8)}" transform="rotate(${rot} ${n(cx)} ${n(cy)})" fill="none" stroke="${INCHIOSTRO}" stroke-width="2.2" stroke-linecap="round"/>`;
}

function sopracciglia(e, f) {
  const L = f.x - f.dx, R = f.x + f.dx, y = f.y - 8.6;
  const st = f.stile;
  if (e === 'felice') return sopracciglio(L, y - 1.4, 0) + sopracciglio(R, y - 1.4, 0);
  if (e === 'festa') return sopracciglio(L, y - 2.4, -6, 2.2) + sopracciglio(R, y - 2.4, 6, 2.2);
  if (e === 'sorpresa') return sopracciglio(L, y - 3.4, 0, 2.6) + sopracciglio(R, y - 3.4, 0, 2.6);
  if (e === 'triste') return sopracciglio(L, y - 0.6, -16) + sopracciglio(R, y - 0.6, 16);
  if (e === 'pensa') return sopracciglio(L, y - 2.6, -4) + sopracciglio(R, y + 0.6, -12, 0.6);
  // normale
  if (st === 'regina') return sopracciglio(L, y, 0) + sopracciglio(R, y - 1.6, -8);
  if (st === 'jack') return sopracciglio(L, y + 0.6, 12, 0.8) + sopracciglio(R, y - 1.8, -6);
  return sopracciglio(L, y, 0) + sopracciglio(R, y, 0);
}

function occhioAperto(x, y, st, dxs = 0, dys = 0) {
  const grandi = st === 'asso';
  const rx = grandi ? 4 : 3.4, ry = grandi ? 5.2 : 4.4;
  let s = `<g class="pg-occhio"><ellipse cx="${n(x + dxs)}" cy="${n(y + dys)}" rx="${rx}" ry="${ry}" fill="${INCHIOSTRO}"/>`
    + `<circle cx="${n(x + dxs + 1.2)}" cy="${n(y + dys - 1.7)}" r="${grandi ? 1.6 : 1.3}" fill="#fff"/>`;
  if (grandi) s += `<circle cx="${n(x + dxs - 1.3)}" cy="${n(y + dys + 2)}" r=".8" fill="#fff"/>`;
  return s + '</g>';
}
function occhioChiuso(x, y) {
  return `<path d="M${n(x - 4.2)} ${n(y + 1.4)}Q${n(x)} ${n(y - 4)} ${n(x + 4.2)} ${n(y + 1.4)}" fill="none" stroke="${INCHIOSTRO}" stroke-width="2.6" stroke-linecap="round"/>`;
}
function occhioSorpreso(x, y) {
  return `<g class="pg-occhio"><circle cx="${n(x)}" cy="${n(y)}" r="5" fill="#fff" stroke="${INCHIOSTRO}" stroke-width="1.8"/>`
    + `<circle cx="${n(x)}" cy="${n(y + 0.4)}" r="2.4" fill="${INCHIOSTRO}"/><circle cx="${n(x + 0.9)}" cy="${n(y - 0.6)}" r=".8" fill="#fff"/></g>`;
}
// palpebra della regina: occhi un po' socchiusi, calmi
function palpebra(x, y, lato) {
  const c = mescola(CARTA_CHIARA, CARTA_SCURA, 0.42);
  return `<path d="M${n(x - 4.6)} ${n(y - 0.4)}Q${n(x)} ${n(y - 2.8)} ${n(x + 4.6)} ${n(y - 0.4)}L${n(x + 4.6)} ${n(y - 6)}L${n(x - 4.6)} ${n(y - 6)}Z" fill="${c}"/>`
    + `<path d="M${n(x - 4.4)} ${n(y - 0.4)}Q${n(x)} ${n(y - 2.8)} ${n(x + 4.4)} ${n(y - 0.4)}" fill="none" stroke="${INCHIOSTRO}" stroke-width="1.9" stroke-linecap="round"/>`
    + ciglia(x, y, lato);
}
function ciglia(x, y, lato) {
  const sx = x + lato * 4, s2 = lato * 2.6;
  return `<path d="M${n(sx)} ${n(y - 1.6)}l${n(s2)} -1.8M${n(sx - lato * 0.6)} ${n(y - 3)}l${n(s2 * 0.8)} -2.4" stroke="${INCHIOSTRO}" stroke-width="1.5" stroke-linecap="round"/>`;
}

function occhi(e, f) {
  const L = f.x - f.dx, R = f.x + f.dx, y = f.y, st = f.stile;
  if (e === 'felice' || e === 'festa') return occhioChiuso(L, y) + occhioChiuso(R, y) + (st === 'regina' ? ciglia(L, y, -1) + ciglia(R, y, 1) : '');
  if (e === 'sorpresa') return occhioSorpreso(L, y) + occhioSorpreso(R, y);
  if (e === 'pensa') return occhioAperto(L, y, st, 1.2, -1.2) + occhioAperto(R, y, st, 1.2, -1.2) + (st === 'regina' ? ciglia(L, y, -1) + ciglia(R, y, 1) : '');
  if (e === 'triste') return occhioAperto(L, y, st, 0, 0.8) + occhioAperto(R, y, st, 0, 0.8) + (st === 'regina' ? ciglia(L, y, -1) + ciglia(R, y, 1) : '');
  // normale
  if (st === 'jack') return occhioAperto(L, y, st) + occhioChiuso(R, y + 0.4);
  if (st === 'regina') return occhioAperto(L, y, st) + occhioAperto(R, y, st) + palpebra(L, y, -1) + palpebra(R, y, 1);
  return occhioAperto(L, y, st) + occhioAperto(R, y, st);
}

function guance(f) {
  const L = f.x - f.dx, R = f.x + f.dx, y = f.y + 7;
  return `<ellipse cx="${n(L - 3.6)}" cy="${n(y)}" rx="4.3" ry="2.5" fill="#ff8aa0" opacity=".55"/><ellipse cx="${n(R + 3.6)}" cy="${n(y)}" rx="4.3" ry="2.5" fill="#ff8aa0" opacity=".55"/>`;
}

function bocca(e, f) {
  const x = f.x, y = f.by, st = f.stile;
  const tratto = `fill="none" stroke="${INCHIOSTRO}" stroke-width="2.4" stroke-linecap="round"`;
  const aperta = (l, p) => `<path d="M${n(x - l)} ${n(y - 1)}Q${n(x)} ${n(y + p)} ${n(x + l)} ${n(y - 1)}Z" fill="#5a1f2e" stroke="${INCHIOSTRO}" stroke-width="1.8" stroke-linejoin="round"/>`
    + `<path d="M${n(x - l * 0.5)} ${n(y + p * 0.33)}Q${n(x)} ${n(y + p * 0.12)} ${n(x + l * 0.5)} ${n(y + p * 0.33)}Q${n(x)} ${n(y + p * 0.5)} ${n(x - l * 0.5)} ${n(y + p * 0.33)}Z" fill="#ff7b8f"/>`;
  if (e === 'felice') return aperta(7, 9);
  if (e === 'festa') return aperta(8.5, 12);
  if (e === 'sorpresa') return `<ellipse cx="${n(x)}" cy="${n(y + 2)}" rx="3.2" ry="4" fill="#5a1f2e" stroke="${INCHIOSTRO}" stroke-width="1.8"/>`;
  if (e === 'triste') return `<path d="M${n(x - 5.5)} ${n(y + 3.6)}Q${n(x)} ${n(y - 1.6)} ${n(x + 5.5)} ${n(y + 3.6)}" ${tratto}/>`;
  if (e === 'pensa') return `<path d="M${n(x - 2.5)} ${n(y + 1.8)}Q${n(x + 1)} ${n(y - 0.2)} ${n(x + 5.5)} ${n(y + 1.2)}" ${tratto}/>`;
  if (st === 'regina' || st === 'jack') return `<path d="M${n(x - 5)} ${n(y + 0.4)}Q${n(x + 1)} ${n(y + 4.4)} ${n(x + 6)} ${n(y - 1.8)}" ${tratto}/>`;
  return `<path d="M${n(x - 5.5)} ${n(y)}Q${n(x)} ${n(y + 4.8)} ${n(x + 5.5)} ${n(y)}" ${tratto}/>`;
}

// --- Braccia e piedi ------------------------------------------------------------
// pose relative alla spalla sinistra: [controllo dx, dy, fine dx, dy]; la destra è specchiata
const POSE = {
  giu: [-9, 9, -7, 20],
  fianco: [-11, 3, -5, 13],
  su: [-11, -9, -12, -22],
  alto: [-13, -15, -15, -33],
  lato: [-12, -6, -9, -23],
  molle: [-7, 12, -5, 24],
  // solo per gli adesivi: braccio teso in avanti e "batti il cinque" verso il centro
  spinge: [-14, -4, -22, 5],
  cinque: [-14, -16, -19.5, -38],
};
const POSE_ESPR = {
  normale: ['giu', 'giu'], felice: ['giu', 'su'], pensa: ['fianco', 'mento'],
  sorpresa: ['lato', 'lato'], triste: ['molle', 'molle'], festa: ['alto', 'alto'],
};
function mano(x, y) {
  return `<circle cx="${n(x)}" cy="${n(y)}" r="4.4" fill="#fff" stroke="${INCHIOSTRO}" stroke-width="2.2"/>`;
}
// braccino: tubo colorato col bordo scuro (si vede anche sul fondo scuro dell'app)
function tubo(d, colore) {
  return `<path d="${d}" fill="none" stroke="${INCHIOSTRO}" stroke-width="6" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${colore}" stroke-width="2.8" stroke-linecap="round"/>`;
}
function piedi(x1, x2, y, colore) {
  return [x1, x2].map((x) => `<ellipse cx="${x}" cy="${y}" rx="6.6" ry="3.7" fill="${colore}" stroke="${INCHIOSTRO}" stroke-width="2.2"/>`).join('');
}
function braccio(sx, sy, posa, lato, colore) {
  const p = POSE[posa] || POSE.giu;
  const X = (dx) => (lato < 0 ? sx + dx : 120 - (sx + dx));
  const cx = X(p[0]), cy = sy + p[1], ex = X(p[2]), ey = sy + p[3];
  const xs = lato < 0 ? sx : 120 - sx;
  return tubo(`M${n(xs)} ${n(sy)}Q${n(cx)} ${n(cy)} ${n(ex)} ${n(ey)}`, colore) + mano(ex, ey);
}
function braccioMento(sx, sy, f, colore) {
  const xs = 120 - sx, ex = f.x + 9, ey = f.by + 8;
  return tubo(`M${n(xs)} ${n(sy)}Q${n(xs - 2)} ${n(ey + 16)} ${n(ex + 2)} ${n(ey + 1.5)}`, colore) + mano(ex, ey);
}

// --- Decorazioni per espressione --------------------------------------------------
function extra(e, f, cima) {
  if (e === 'pensa') {
    return `<circle cx="92" cy="${n(cima + 18)}" r="1.9" fill="#fff" stroke="${INCHIOSTRO}" stroke-width="1.2"/>`
      + `<circle cx="97" cy="${n(cima + 11)}" r="2.8" fill="#fff" stroke="${INCHIOSTRO}" stroke-width="1.3"/>`
      + `<circle cx="106" cy="${n(cima)}" r="8.5" fill="#fff" stroke="${INCHIOSTRO}" stroke-width="1.6"/>`
      + `<text x="106" y="${n(cima + 4.2)}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="12" font-weight="800" fill="${INCHIOSTRO}">?</text>`;
  }
  if (e === 'sorpresa') {
    const y = cima + 8;
    return `<path d="M95 ${n(y)}l6 -6M99 ${n(y + 8)}l8 -2M90 ${n(y - 5)}l2 -8M25 ${n(y)}l-6 -6M21 ${n(y + 8)}l-8 -2M30 ${n(y - 5)}l-2 -8" stroke="#ffd34d" stroke-width="2.6" stroke-linecap="round"/>`;
  }
  if (e === 'felice') return scintilla(102, cima + 10, 6) + scintilla(17, cima + 22, 4.5) + scintilla(108, cima + 26, 3);
  if (e === 'triste') {
    const x = f.x - f.dx - 1, y = f.y + 5;
    return `<path d="M${n(x)} ${n(y)}C${n(x - 3)} ${n(y + 4)} ${n(x - 3)} ${n(y + 7)} ${n(x)} ${n(y + 7)}C${n(x + 3)} ${n(y + 7)} ${n(x + 3)} ${n(y + 4)} ${n(x)} ${n(y)}Z" fill="#7cc8ff" stroke="${INCHIOSTRO}" stroke-width="1"/>`;
  }
  return '';
}

const CORIANDOLI = [
  [10, 16, '#ff6b81', 'r', 20], [24, 6, '#ffd34d', 'c', 0], [7, 36, '#4ad3a0', 'r', -30], [22, 26, '#6aa8ff', 'c', 0],
  [98, 6, '#4ad3a0', 'r', 35], [110, 20, '#ff6b81', 'c', 0], [97, 28, '#ffd34d', 'r', -15], [113, 42, '#c77dff', 'r', 50],
  [34, 12, '#c77dff', 'r', 60], [88, 14, '#6aa8ff', 'r', -45], [6, 60, '#ffd34d', 'c', 0], [114, 64, '#4ad3a0', 'c', 0],
  [16, 50, '#ff9f43', 'r', 10], [104, 52, '#ff9f43', 'r', -60],
];
function coriandoli() {
  return '<g class="pg-coriandoli">' + CORIANDOLI.map(([x, y, c, f, r]) => (f === 'c'
    ? `<circle cx="${x}" cy="${y}" r="2.3" fill="${c}"/>`
    : `<rect x="${x - 1.6}" y="${y - 3.2}" width="3.2" height="6.4" rx="1" fill="${c}" transform="rotate(${r} ${x} ${y})"/>`)).join('') + '</g>';
}

// --- Cappelli e dettagli dei personaggi -------------------------------------------
function coronaRegina(u) {
  return `<path d="M45 32L42.5 15.5L51.5 23L60 10L68.5 23L77.5 15.5L75 32Z" fill="url(#${u}-oro)" stroke="${INCHIOSTRO}" stroke-width="2.4" stroke-linejoin="round"/>`
    + `<circle cx="42.5" cy="14.5" r="2.7" fill="#ffe38a" stroke="${INCHIOSTRO}" stroke-width="1.8"/>`
    + `<circle cx="77.5" cy="14.5" r="2.7" fill="#ffe38a" stroke="${INCHIOSTRO}" stroke-width="1.8"/>`
    + `<circle cx="60" cy="9" r="3" fill="#ffe38a" stroke="${INCHIOSTRO}" stroke-width="1.8"/>`
    + seme('s', 60, 25.5, 0.36, '#6a4fd8');
}
function frangiaRegina() {
  return `<path d="M44.5 31.5C46 39 52.5 41 60 36.5C67.5 41 74 39 75.5 31.5Z" fill="#7b5ce6" stroke="${INCHIOSTRO}" stroke-width="2" stroke-linejoin="round"/>`;
}
function coronaRe(u) {
  return `<path d="M43 32V22Q60 12 77 22V32Z" fill="#2f63c9" stroke="${INCHIOSTRO}" stroke-width="2.2"/>`
    + `<path d="M40 33L37.5 13L47 22L53.5 8L60 19L66.5 8L73 22L82.5 13L80 33Z" fill="url(#${u}-oro)" stroke="${INCHIOSTRO}" stroke-width="2.4" stroke-linejoin="round"/>`
    + `<rect x="39.5" y="27" width="41" height="6.5" rx="2" fill="#f5c542" stroke="${INCHIOSTRO}" stroke-width="2"/>`
    + seme('d', 60, 30.2, 0.3, '#2f74e0') + `<circle cx="48" cy="30.2" r="1.6" fill="#e0393f"/><circle cx="72" cy="30.2" r="1.6" fill="#e0393f"/>`;
}
function barbaRe() {
  return `<path d="M42.5 62C42 76 49 89 60 91C71 89 78 76 77.5 62C72 69 48 69 42.5 62Z" fill="#eef1f6" stroke="${INCHIOSTRO}" stroke-width="2.2" stroke-linejoin="round"/>`
    + `<path d="M50 79Q53 83 55 80M65 80Q67 83 70 79M57 86Q60 89 63 86" fill="none" stroke="#b8c2d2" stroke-width="1.5" stroke-linecap="round"/>`;
}
function baffiRe(f) {
  const x = f.x, y = f.by - 4.2;
  return `<path d="M${x} ${n(y)}C${x - 4} ${n(y - 4.5)} ${x - 11} ${n(y - 3.5)} ${x - 13} ${n(y + 1.5)}C${x - 9} ${n(y - 0.5)} ${x - 5} ${n(y + 2)} ${x} ${n(y + 1)}C${x + 5} ${n(y + 2)} ${x + 9} ${n(y - 0.5)} ${x + 13} ${n(y + 1.5)}C${x + 11} ${n(y - 3.5)} ${x + 4} ${n(y - 4.5)} ${x} ${n(y)}Z" fill="#f7f8fb" stroke="${INCHIOSTRO}" stroke-width="1.9" stroke-linejoin="round"/>`;
}
function occhialiRe(f) {
  const L = f.x - f.dx, R = f.x + f.dx, y = f.y;
  return `<circle cx="${L}" cy="${y}" r="6.6" fill="#bfe3ff" fill-opacity=".22" stroke="${INCHIOSTRO}" stroke-width="2"/>`
    + `<circle cx="${R}" cy="${y}" r="6.6" fill="#bfe3ff" fill-opacity=".22" stroke="${INCHIOSTRO}" stroke-width="2"/>`
    + `<path d="M${n(L + 6.6)} ${y}Q${f.x} ${n(y - 2.6)} ${n(R - 6.6)} ${y}" fill="none" stroke="${INCHIOSTRO}" stroke-width="2"/>`
    + `<path d="M${n(L - 3.5)} ${n(y - 3.5)}l2.5 -1.4M${n(R - 3.5)} ${n(y - 3.5)}l2.5 -1.4" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".9"/>`;
}
function cappelloJack() {
  return `<path d="M45 22C38 16 31 9 28.5 3C37 6.5 45 12 49.5 19Z" fill="#ffd34d" stroke="${INCHIOSTRO}" stroke-width="2" stroke-linejoin="round"/>`
    + `<path d="M36 22.5L40 13M33 17L38 11" stroke="#d9a520" stroke-width="1.3" stroke-linecap="round"/>`;
}
function cappelloJackDavanti() {
  return `<path d="M42 29C40 18 53 10 69 12C82 14 89 20 86 28C72 25 55 25.5 42 29Z" fill="#3fa66b" stroke="${INCHIOSTRO}" stroke-width="2.4" stroke-linejoin="round"/>`
    + `<path d="M41 29.5C55 25.5 72 25 86.5 28.5L87 33C72 30 56 30 42 34Z" fill="#2a7a4b" stroke="${INCHIOSTRO}" stroke-width="2.2" stroke-linejoin="round"/>`
    + `<path d="M51 18C57 14.5 64 14 70 14.5" fill="none" stroke="#7fd3a1" stroke-width="2" stroke-linecap="round" opacity=".8"/>`
    + seme('c', 75, 20, 0.34, '#ffffff');
}
function antennaAsso() {
  return `<path d="M60 29C57 24 63 20 60 15" fill="none" stroke="${INCHIOSTRO}" stroke-width="2.6" stroke-linecap="round"/>` + seme('h', 60, 10.5, 0.52, '#ff5a61', INCHIOSTRO);
}

// indice d'angolo della carta (in alto a sinistra e, capovolto, in basso a destra)
function indice(lettera, s) {
  const col = SEMI[s];
  const uno = `<text x="38.6" y="44.5" text-anchor="middle" font-family="Georgia,'Times New Roman',serif" font-size="11.5" font-weight="700" fill="${col}">${lettera}</text>` + seme(s, 38.6, 51.5, 0.33);
  return uno + `<g transform="rotate(180 60 69)">${uno}</g>`;
}

// --- Disegno dei personaggi -------------------------------------------------------
const CARTE = {
  regina: { lettera: 'Q', seme: 's', stile: 'regina', viso: { x: 60, y: 56, dx: 9.5, by: 66 } },
  asso: { lettera: 'A', seme: 'h', stile: 'asso', viso: { x: 60, y: 53, dx: 9.5, by: 63.5 } },
  jack: { lettera: 'J', seme: 'c', stile: 'jack', viso: { x: 60, y: 56, dx: 9.5, by: 66 } },
  re: { lettera: 'K', seme: 'd', stile: 're', viso: { x: 60, y: 53, dx: 9.5, by: 70.5 } },
};

function defsCarta(u) {
  return `<linearGradient id="${u}-c" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="${CARTA_CHIARA}"/><stop offset="1" stop-color="${CARTA_SCURA}"/></linearGradient>`
    + `<linearGradient id="${u}-oro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe38a"/><stop offset=".55" stop-color="#f2b73a"/><stop offset="1" stop-color="#d18b1f"/></linearGradient>`
    + `<clipPath id="${u}-k"><rect x="30" y="28" width="60" height="82" rx="10"/></clipPath>`;
}

// opz (solo per gli adesivi): pose = [sinistra, destra] al posto di quelle
// dell'espressione; cappello = false toglie corona, cappello o antenna
function disegnaCarta(id, e, u, opz = {}) {
  const c = CARTE[id];
  const f = { ...c.viso, stile: c.stile };
  const pose = opz.pose || POSE_ESPR[e];
  const cappello = opz.cappello !== false;
  const sx = 31.5, sy = 75;
  let dietro = '', davanti = '';
  // braccia dietro al corpo (tranne la mano sul mento)
  const col = PER_ID[id].colore;
  dietro += braccio(sx, sy, pose[0], -1, col);
  if (pose[1] !== 'mento') dietro += braccio(sx, sy, pose[1], 1, col);
  else davanti += braccioMento(sx, sy, f, col);

  let s = `<ellipse cx="60" cy="116" rx="24" ry="3.2" fill="#000" opacity=".28"/>`;
  s += '<g class="pg-corpo">' + dietro;
  s += piedi(49, 71, 111.5, scuro(col, 0.25));
  if (id === 'jack' && cappello) s += cappelloJack();
  // corpo-carta con un velo d'ombra a destra
  s += `<rect x="30" y="28" width="60" height="82" rx="10" fill="url(#${u}-c)"/>`
    + `<g clip-path="url(#${u}-k)"><path d="M82 28H92V112H78Q86 70 82 28Z" fill="#c9b08a" opacity=".22"/><path d="M34 31H52Q40 38 36 60V31Z" fill="#fff" opacity=".55"/></g>`
    + `<rect x="30" y="28" width="60" height="82" rx="10" fill="none" stroke="${INCHIOSTRO}" stroke-width="3"/>`;
  s += indice(c.lettera, c.seme);
  // seme sulla pancia
  if (id === 'asso') s += seme('h', 60, 89, 1.32, '#e8434a', INCHIOSTRO) + `<ellipse cx="54" cy="83.5" rx="3" ry="1.8" fill="#fff" opacity=".55" transform="rotate(-30 54 83.5)"/>`;
  else if (id === 'regina') s += seme('s', 60, 92, 0.95);
  else if (id === 'jack') s += seme('c', 60, 92, 0.95);
  else if (id === 're') s += seme('d', 60, 99, 0.75);
  if (id === 'regina') s += frangiaRegina();
  if (id === 're') s += barbaRe();
  if (id !== 're') s += guance(f);
  s += sopracciglia(e, f) + occhi(e, f);
  if (id === 're') s += bocca(e, f) + baffiRe(f) + occhialiRe(f);
  else s += bocca(e, f);
  if (cappello) {
    if (id === 'regina') s += coronaRegina(u);
    if (id === 're') s += coronaRe(u);
    if (id === 'jack') s += cappelloJackDavanti();
    if (id === 'asso') s += antennaAsso();
  }
  s += davanti + '</g>';
  s += extra(e, f, 14);
  if (e === 'festa') s += coriandoli();
  return s;
}

function defsFiche(u) {
  return `<radialGradient id="${u}-c" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#ffe08a"/><stop offset=".6" stop-color="#f2b33c"/><stop offset="1" stop-color="#d08a22"/></radialGradient>`
    + `<radialGradient id="${u}-i" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#f6e3bb"/></radialGradient>`;
}
function disegnaFiche(e, u) {
  const f = { x: 60, y: 69, dx: 8.5, by: 78.5, stile: 'fiche' };
  const pose = POSE_ESPR[e];
  const sx = 27.5, sy = 78;
  const col = '#e6a93a';
  let dietro = braccio(sx, sy, pose[0], -1, col), davanti = '';
  if (pose[1] !== 'mento') dietro += braccio(sx, sy, pose[1], 1, col);
  else davanti = braccioMento(sx, sy, f, col);
  let s = `<ellipse cx="60" cy="114" rx="22" ry="3" fill="#000" opacity=".28"/>`;
  s += '<g class="pg-corpo">' + dietro;
  s += piedi(50, 70, 108.5, '#c27a1c');
  s += `<circle cx="60" cy="72" r="34" fill="url(#${u}-c)" stroke="${INCHIOSTRO}" stroke-width="3"/>`;
  for (let i = 0; i < 8; i++) {
    s += `<rect x="-3.4" y="-32" width="6.8" height="9" rx="2" fill="#fff6e2" transform="translate(60 72) rotate(${i * 45 + 22.5})"/>`;
  }
  s += `<circle cx="60" cy="72" r="22.5" fill="url(#${u}-i)" stroke="#c98a24" stroke-width="2.2"/>`
    + `<circle cx="60" cy="72" r="19.5" fill="none" stroke="#e9b44c" stroke-width="1.2" stroke-dasharray="3 3"/>`
    + `<path d="M36 56Q44 44 58 41" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".45"/>`;
  s += guance(f) + sopracciglia(e, f) + occhi(e, f) + bocca(e, f);
  s += davanti + '</g>';
  s += extra(e, f, 22);
  if (e === 'festa') s += coriandoli();
  return s;
}

const CSS_ANIMAZIONE = '<style>'
  + '@keyframes pg-respiro{0%,100%{transform:translateY(0) scale(1,1)}50%{transform:translateY(-1px) scale(1.015,1.03)}}'
  + '@keyframes pg-saltello{0%,100%{transform:translateY(0) scale(1,1)}30%{transform:translateY(-7px) scale(.98,1.03)}55%{transform:translateY(0) scale(1.04,.96)}70%{transform:translateY(0) scale(1,1)}}'
  + '@keyframes pg-batti{0%,93%,100%{transform:scaleY(1)}96%{transform:scaleY(.12)}}'
  + '@keyframes pg-brilla{0%,100%{opacity:1}50%{opacity:.35}}'
  + '.pg-anim .pg-corpo{transform-box:view-box;transform-origin:60px 116px;animation:pg-respiro 2.8s ease-in-out infinite}'
  + '.pg-anim.pg-festa .pg-corpo{animation:pg-saltello 1.1s ease-in-out infinite}'
  + '.pg-anim .pg-occhio{transform-box:fill-box;transform-origin:center;animation:pg-batti 4.6s infinite}'
  + '.pg-anim .pg-coriandoli>*{animation:pg-brilla 1.3s ease-in-out infinite}'
  + '.pg-anim .pg-coriandoli>*:nth-child(2n){animation-delay:-.65s}'
  + '@media (prefers-reduced-motion:reduce){.pg-anim,.pg-anim *{animation:none!important}}'
  + '</style>';

export function personaggio(id, espressione = 'normale', opzioni = {}) {
  const o = opzioni && typeof opzioni === 'object' ? opzioni : {};
  const pid = typeof id === 'string' && Object.hasOwn(PER_ID, id) ? id : 'regina';
  const e = ESPRESSIONI.includes(espressione) ? espressione : 'normale';
  const dim = misura(o.dimensione, 96);
  const u = nuovoId();
  const p = PER_ID[pid];
  const defs = pid === 'fiche' ? defsFiche(u) : defsCarta(u);
  const corpo = pid === 'fiche' ? disegnaFiche(e, u) : disegnaCarta(pid, e, u);
  const classi = `personaggio pg-${pid} pg-${e}${o.animato ? ' pg-anim' : ''}`;
  return `<svg class="${classi}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${dim}" height="${dim}" role="img" aria-label="${esc(p.nome)}">`
    + (o.animato ? CSS_ANIMAZIONE : '')
    + `<defs>${defs}</defs>${corpo}</svg>`;
}

// --- Adesivi -----------------------------------------------------------------------
// Ogni adesivo: un tondo con il bordo bianco da adesivo, fondo colorato e un disegno.
// Bordo bianco = comune, argento = raro, oro con scintille = epico.

function cartina(x, y, w, h, rot, rango, s, opz = {}) {
  const col = SEMI[s] || INCHIOSTRO;
  const r = Math.max(2, w * 0.16);
  let c = `<rect x="${n(-w / 2)}" y="${n(-h / 2)}" width="${n(w)}" height="${n(h)}" rx="${n(r)}" fill="${opz.fondo || '#fffdf7'}" stroke="${INCHIOSTRO}" stroke-width="${opz.tratto || 2}"/>`;
  if (rango) c += `<text x="${n(-w / 2 + w * 0.24)}" y="${n(-h / 2 + h * 0.3)}" text-anchor="middle" font-family="Georgia,'Times New Roman',serif" font-weight="700" font-size="${n(h * 0.27)}" fill="${col}">${rango}</text>`;
  if (s) c += seme(s, rango ? w * 0.08 : 0, rango ? h * 0.12 : 0, (opz.semeK || 0.55) * w / 22, col);
  return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(rot)})">${c}</g>`;
}
function ficheTonda(x, y, r, colore) {
  let s = `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${colore}" stroke="${INCHIOSTRO}" stroke-width="2"/>`;
  for (let i = 0; i < 6; i++) {
    s += `<rect x="${n(-r * 0.14)}" y="${n(-r * 0.95)}" width="${n(r * 0.28)}" height="${n(r * 0.3)}" rx="1" fill="#fff" transform="translate(${n(x)} ${n(y)}) rotate(${i * 60})"/>`;
  }
  return s + `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 0.55)}" fill="${chiaro(colore, 0.25)}" stroke="#fff" stroke-width="1.2" stroke-dasharray="2 2"/>`;
}
// pila di fiches viste di lato: dal basso verso l'alto
function pila(x, yBase, colori, rx = 15, ry = 5, alto = 5.5) {
  let s = '';
  colori.forEach((c, i) => {
    const y = yBase - i * alto;
    s += `<path d="M${n(x - rx)} ${n(y - alto)}V${n(y)}A${rx} ${ry} 0 0 0 ${n(x + rx)} ${n(y)}V${n(y - alto)}Z" fill="${scuro(c, 0.18)}" stroke="${INCHIOSTRO}" stroke-width="1.8"/>`;
    for (const dx of [-0.62, 0, 0.62]) s += `<rect x="${n(x + dx * rx - 1.6)}" y="${n(y - alto + ry * 0.9)}" width="3.2" height="${n(alto - 1)}" fill="#fff" opacity=".9"/>`;
    s += `<ellipse cx="${n(x)}" cy="${n(y - alto)}" rx="${rx}" ry="${ry}" fill="${c}" stroke="${INCHIOSTRO}" stroke-width="1.8"/>`;
  });
  const yc = yBase - colori.length * alto;
  return s + `<ellipse cx="${n(x)}" cy="${n(yc)}" rx="${n(rx * 0.55)}" ry="${n(ry * 0.55)}" fill="none" stroke="#fff" stroke-width="1.2" stroke-dasharray="2 2" opacity=".9"/>`;
}
const testo = (x, y, t, size, colore = '#fff', extra = '') => `<text x="${n(x)}" y="${n(y)}" text-anchor="middle" font-family="system-ui,-apple-system,'Segoe UI',sans-serif" font-weight="900" font-size="${size}" fill="${colore}"${extra}>${esc(t)}</text>`;
const tratto = `stroke="${INCHIOSTRO}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"`;

// un personaggio-carta dentro un adesivo, nel riquadro (x, y, dim); '§' diventa il suo id
function figura(id, e, x, y, dim, opz) {
  return `<svg x="${n(x)}" y="${n(y)}" width="${n(dim)}" height="${n(dim)}" viewBox="0 0 120 120">${disegnaCarta(id, e, '§', opz)}</svg>`;
}
// botte di legno vista di lato, col numero sopra
function botte(x, y, w, h, numero) {
  const l = x - w / 2, r = x + w / 2, t = y - h / 2, b = y + h / 2, g = w * 0.14;
  return `<path d="M${n(l)} ${n(t)}Q${n(l - g)} ${n(y)} ${n(l)} ${n(b)}H${n(r)}Q${n(r + g)} ${n(y)} ${n(r)} ${n(t)}Z" fill="#b8763a" ${tratto}/>`
    + `<path d="M${n(x - w * 0.22)} ${n(t + 1)}V${n(b - 1)}M${n(x + w * 0.22)} ${n(t + 1)}V${n(b - 1)}" stroke="#8a5226" stroke-width="1.2"/>`
    + `<path d="M${n(l - g * 0.55)} ${n(t + h * 0.27)}H${n(r + g * 0.55)}M${n(l - g * 0.55)} ${n(b - h * 0.27)}H${n(r + g * 0.55)}" stroke="#4a4458" stroke-width="2.2"/>`
    + `<ellipse cx="${n(x)}" cy="${n(t)}" rx="${n(w / 2)}" ry="${n(h * 0.13)}" fill="#d9995a" stroke="${INCHIOSTRO}" stroke-width="1.8"/>`
    + testo(x, y + h * 0.17, numero, n(h * 0.42), '#fff', ` stroke="${INCHIOSTRO}" stroke-width="1.6" paint-order="stroke"`);
}
// dorso di carta (rosso con la cornice bianca)
function dorso(x, y, w, h, rot = 0) {
  return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(rot)})"><rect x="${n(-w / 2)}" y="${n(-h / 2)}" width="${n(w)}" height="${n(h)}" rx="${n(w * 0.16)}" fill="#e0393f" stroke="${INCHIOSTRO}" stroke-width="1.8"/>`
    + `<rect x="${n(-w / 2 + 2)}" y="${n(-h / 2 + 2)}" width="${n(w - 4)}" height="${n(h - 4)}" rx="${n(w * 0.1)}" fill="none" stroke="#fff" stroke-width="1.1"/>`
    + `<path d="M0 ${n(-h * 0.22)}L${n(w * 0.2)} 0L0 ${n(h * 0.22)}L${n(-w * 0.2)} 0Z" fill="#fff" opacity=".8"/></g>`;
}
// giocatore seduto visto da dietro: testa tonda e schienale col seme
function giocatore(x, y, colore, s) {
  return `<rect x="${n(x - 7)}" y="${n(y - 2)}" width="14" height="13" rx="3.5" fill="#8a5a33" ${tratto}/>`
    + `<circle cx="${n(x)}" cy="${n(y - 6.5)}" r="5.6" fill="${colore}" stroke="${INCHIOSTRO}" stroke-width="2"/>`
    + `<path d="M${n(x - 3)} ${n(y - 9)}Q${n(x - 1)} ${n(y - 11)} ${n(x + 1.5)} ${n(y - 10.5)}" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".7"/>`
    + seme(s, x, y + 4.5, 0.36, '#fff');
}
// fulmine giallo
const FULMINE = (d) => `<path d="${d}" fill="#ffd34d" ${tratto}/>`;

function fiamma(numero, c1, c2) {
  return `<path d="M50 20C53 31 67 36 67 54C67 66 59 74 50 74C41 74 33 66 33 54C33 45 38 40 41 34C42 41 45 44 47 44C45 35 46 27 50 20Z" fill="${c1}" ${tratto}/>`
    + `<path d="M50 42C52 49 59 52 59 60C59 66 55 70 50 70C45 70 41 66 41 60C41 55 45 52 46 49C47 52 49 53 50 53Z" fill="${c2}"/>`
    + testo(50, 67, numero, numero.length > 1 ? 15 : 17, INCHIOSTRO);
}

// disegni (centrati in 50,50, dentro un cerchio di raggio ~34)
const DISEGNI = {
  carte: () => cartina(37, 54, 22, 32, -18, 'A', 's') + cartina(63, 54, 22, 32, 18, 'Q', 'd') + cartina(50, 50, 22, 32, 0, 'K', 'h'),
  'scala-reale': () => ['T', 'J', 'Q', 'K', 'A'].map((r, i) => cartina(50 + (i - 2) * 9, 56 - Math.abs(i - 2) * 2, 17, 25, (i - 2) * 13, r === 'T' ? '10' : r, 'h', { tratto: 1.7 })).join('')
    + scintilla(26, 26, 5) + scintilla(76, 24, 4),
  fiches: () => pila(42, 74, ['#e0393f', '#2f74e0', '#22994a', '#e0393f']) + pila(62, 76, ['#2b2233', '#ffd34d', '#2f74e0']),
  mazziere: () => `<ellipse cx="50" cy="56" rx="24" ry="22" fill="#cfc6b4" stroke="${INCHIOSTRO}" stroke-width="2.2"/><circle cx="50" cy="50" r="23" fill="#fffdf6" stroke="${INCHIOSTRO}" stroke-width="2.4"/><circle cx="50" cy="50" r="18" fill="none" stroke="#e0393f" stroke-width="1.6" stroke-dasharray="3 2.5"/>` + testo(50, 59, 'D', 25, INCHIOSTRO),
  tavolo: () => `<ellipse cx="50" cy="52" rx="32" ry="21" fill="#8a5a33" ${tratto}/><ellipse cx="50" cy="51" rx="26" ry="15.5" fill="#2b7a4e" stroke="#174a2e" stroke-width="1.5"/>`
    + [[50, 26], [80, 36], [80, 66], [50, 77], [20, 66], [20, 36]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.2" fill="#ffd34d" stroke="${INCHIOSTRO}" stroke-width="1.8"/>`).join('')
    + ficheTonda(45, 52, 5, '#e0393f') + ficheTonda(56, 50, 5, '#2f74e0'),
  'coppia-assi': () => cartina(41, 52, 25, 36, -12, 'A', 's') + cartina(59, 52, 25, 36, 12, 'A', 'h'),
  outs: () => [0, 1, 2, 3].map((i) => cartina(26 + i * 12, 52, 14, 21, 0, '', 'h', { semeK: 0.75, tratto: 1.6 })).join('')
    + `<rect x="68" y="41.5" width="14" height="21" rx="2.6" fill="#ffffff" fill-opacity=".3" stroke="#fff" stroke-width="1.8" stroke-dasharray="3 2"/>` + testo(75, 57, '?', 13, '#fff')
    + testo(50, 80, '9 OUTS', 9.5, '#fff'),
  calcolatrice: () => `<rect x="31" y="20" width="38" height="58" rx="7" fill="#3a3550" ${tratto}/><rect x="36" y="26" width="28" height="13" rx="2.5" fill="#bff2c8" stroke="${INCHIOSTRO}" stroke-width="1.6"/>`
    + testo(50, 36.5, '3:1', 10, '#1d5a2e')
    + [0, 1, 2].map((r) => [0, 1, 2].map((c) => `<rect x="${36 + c * 10}" y="${44 + r * 10}" width="8" height="7.5" rx="2" fill="${r === 2 && c === 2 ? '#ff9f43' : '#e8e4f4'}"/>`).join('')).join(''),
  equity: () => `<circle cx="50" cy="50" r="25" fill="#fffdf7" ${tratto}/><path d="M50 50V25A25 25 0 1 1 26.2 57.7Z" fill="#3fbf74" ${tratto}/>`
    + testo(57, 58, '%', 18, '#fff', ` stroke="${INCHIOSTRO}" stroke-width="1" paint-order="stroke"`),
  'occhiali-bluff': () => `<path d="M22 44H78" stroke="${INCHIOSTRO}" stroke-width="3" stroke-linecap="round"/>`
    + `<path d="M24 43H47Q48 60 36 61Q24 61 24 43Z" fill="#1d1a26" ${tratto}/><path d="M53 43H76Q76 61 64 61Q52 60 53 43Z" fill="#1d1a26" ${tratto}/>`
    + `<path d="M29 47L35 47M58 47L64 47" stroke="#8fd3ff" stroke-width="2.5" stroke-linecap="round"/><path d="M40 70Q50 76 60 68" fill="none" stroke="${INCHIOSTRO}" stroke-width="2.6" stroke-linecap="round"/>` + scintilla(72, 30, 5),
  maschera: () => `<path d="M20 44C26 36 40 37 50 43C60 37 74 36 80 44C80 58 70 64 60 60C56 58 53 55 50 55C47 55 44 58 40 60C30 64 20 58 20 44Z" fill="#9b5de5" ${tratto}/>`
    + `<ellipse cx="36" cy="48" rx="6.5" ry="4" fill="#2b2233"/><ellipse cx="64" cy="48" rx="6.5" ry="4" fill="#2b2233"/>`
    + `<path d="M50 43C48 34 52 26 58 22" fill="none" stroke="#ffd34d" stroke-width="2.6" stroke-linecap="round"/>` + scintilla(60, 21, 4),
  mappa: () => `<path d="M18 32L39 25L61 32L82 25V69L61 76L39 69L18 76Z" fill="#fff3d6" ${tratto}/><path d="M39 25V69M61 32V76" stroke="${INCHIOSTRO}" stroke-width="1.6" stroke-opacity=".45"/>`
    + `<ellipse cx="50" cy="54" rx="22" ry="12.5" fill="#2f9e5f" stroke="${INCHIOSTRO}" stroke-width="2"/>`
    + [[33, 47], [28, 57], [42, 65], [59, 64], [72, 54]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="#e8e4f4" stroke="${INCHIOSTRO}" stroke-width="1.5"/>`).join('')
    + `<path d="M60 47C52 36 49 32 49 26A11 11 0 0 1 71 26C71 32 68 36 60 47Z" fill="#e0393f" ${tratto}/><circle cx="60" cy="26" r="6.4" fill="#fffdf7" stroke="${INCHIOSTRO}" stroke-width="1.6"/>` + testo(60, 29.6, 'D', 9.5, INCHIOSTRO),
  griglia: () => {
    let s = `<rect x="24" y="24" width="52" height="52" rx="5" fill="#1d1a26" ${tratto}/>`;
    const C = ['#e0393f', '#e0393f', '#ff9f43', '#3fbf74', '#2f74e0'];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
      const v = Math.max(0, Math.min(4, Math.abs(r - c) + Math.floor((r + c) / 3)));
      s += `<rect x="${27.5 + c * 9.5}" y="${27.5 + r * 9.5}" width="8" height="8" rx="1.6" fill="${C[v]}"/>`;
    }
    return s;
  },
  scudo: () => `<path d="M50 20L74 28V48C74 63 63 74 50 80C37 74 26 63 26 48V28Z" fill="#dfe6ee" ${tratto}/><path d="M50 26L68 32V48C68 60 60 68 50 73Z" fill="#b9c6d6"/>`
    + seme('s', 50, 49, 1.2, INCHIOSTRO),
  bilancia: () => `<path d="M50 24V72M38 74H62M24 34H76" fill="none" stroke="${INCHIOSTRO}" stroke-width="3" stroke-linecap="round"/>`
    + `<path d="M24 34L16 52H32Z M76 34L68 52H84Z" fill="none" stroke="${INCHIOSTRO}" stroke-width="1.6" stroke-linejoin="round"/>`
    + `<path d="M14 52Q24 62 34 52Z" fill="#ffd34d" ${tratto}/><path d="M66 52Q76 62 86 52Z" fill="#ffd34d" ${tratto}/>`
    + ficheTonda(24, 47, 5.5, '#e0393f') + cartina(76, 45, 10, 14, 0, '', 's', { semeK: 0.8, tratto: 1.5 }) + `<circle cx="50" cy="23" r="3.6" fill="#ffd34d" stroke="${INCHIOSTRO}" stroke-width="2"/>`,
  solver: () => {
    let s = '';
    for (let i = 0; i < 4; i++) {
      const t = 33 + i * 11.3;
      s += `<path d="M${t} 22V28M${t} 72V78M22 ${t}H28M72 ${t}H78" stroke="#d8dde6" stroke-width="3" stroke-linecap="round"/>`;
    }
    return s + `<rect x="27" y="27" width="46" height="46" rx="6" fill="#2b2233" stroke="#d8dde6" stroke-width="2.2"/><rect x="32" y="32" width="36" height="36" rx="3" fill="none" stroke="#ffd34d" stroke-width="1.2" stroke-dasharray="3 2"/>`
      + testo(50, 55.5, 'GTO', 14, '#ffd34d');
  },
  lente: () => cartina(30, 62, 15, 21, -6, '', 'h', { semeK: 0.7, tratto: 1.6 }) + cartina(46, 64, 15, 21, 0, '', 's', { semeK: 0.7, tratto: 1.6 }) + cartina(62, 62, 15, 21, 6, '', 'd', { semeK: 0.7, tratto: 1.6 })
    + `<circle cx="50" cy="40" r="15" fill="#bfe3ff" fill-opacity=".45" stroke="${INCHIOSTRO}" stroke-width="3.4"/><path d="M61 51L74 64" stroke="${INCHIOSTRO}" stroke-width="6" stroke-linecap="round"/><path d="M61 51L74 64" stroke="#c98a24" stroke-width="3" stroke-linecap="round"/>`
    + `<path d="M42 33Q46 29 51 29" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`,
  razzo: () => `<path d="M38 64L30 74L44 70Z M62 64L70 74L56 70Z" fill="#e0393f" ${tratto}/><path d="M50 18C62 28 64 48 58 68H42C36 48 38 28 50 18Z" fill="#f4f1ea" ${tratto}/>`
    + `<circle cx="50" cy="42" r="6" fill="#6aa8ff" stroke="${INCHIOSTRO}" stroke-width="2"/><path d="M44 68Q50 84 56 68Z" fill="#ffb347" ${tratto}/><path d="M47 69Q50 77 53 69Z" fill="#ffe27a"/>`,
  river: () => cartina(50, 40, 22, 31, 8, 'A', 'd')
    + `<path d="M18 62Q26 56 34 62T50 62T66 62T82 62V72Q74 66 66 72T50 72T34 72T18 72Z" fill="#2f74e0" ${tratto}/><path d="M24 76Q32 72 40 76T56 76T72 76" fill="none" stroke="#bfe3ff" stroke-width="2.2" stroke-linecap="round"/>`,
  'all-in': () => pila(36, 66, ['#e0393f', '#2f74e0', '#22994a', '#ffd34d'], 12, 4, 5) + pila(62, 70, ['#2b2233', '#e0393f', '#2f74e0', '#22994a', '#ffd34d'], 12, 4, 5)
    + `<rect x="22" y="72" width="56" height="13" rx="4" fill="#2b2233" stroke="#fff" stroke-width="1.5"/>` + testo(50, 82, 'ALL IN', 9.5, '#ffd34d'),
  'serie-3': () => fiamma('3', '#ff9f43', '#ffe27a'),
  'serie-7': () => fiamma('7', '#ff5a3c', '#ffc04d'),
  'serie-30': () => fiamma('30', '#a66bff', '#7fe3ff'),
  'lezione-perfetta': () => stella(29, 56, 11, '#ffd34d') + stella(71, 56, 11, '#ffd34d') + stella(50, 44, 16, '#ffd34d') + `<path d="M44 46Q50 51 56 46" fill="none" stroke="${INCHIOSTRO}" stroke-width="2" stroke-linecap="round"/><circle cx="45" cy="41" r="1.6" fill="${INCHIOSTRO}"/><circle cx="55" cy="41" r="1.6" fill="${INCHIOSTRO}"/>`,
  'perfette-10': () => `<path d="M38 18L46 44L34 46L26 20Z" fill="#e0393f" ${tratto}/><path d="M62 18L54 44L66 46L74 20Z" fill="#2f74e0" ${tratto}/>`
    + `<circle cx="50" cy="58" r="19" fill="#ffd34d" ${tratto}/><circle cx="50" cy="58" r="14" fill="none" stroke="#c98a24" stroke-width="1.6"/>` + testo(50, 64.5, '10', 16, INCHIOSTRO),
  'test-iniziale': () => `<rect x="30" y="22" width="40" height="54" rx="5" fill="#fffdf7" ${tratto}/><rect x="41" y="18" width="18" height="8" rx="3" fill="#b9c6d6" stroke="${INCHIOSTRO}" stroke-width="2"/>`
    + [0, 1, 2].map((i) => `<path d="M36 ${38 + i * 12}l3 3 5 -6" fill="none" stroke="#3fbf74" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M49 ${37 + i * 12}H64" stroke="#c8c0b0" stroke-width="2.6" stroke-linecap="round"/>`).join(''),
  'prima-mano': () => stella(50, 50, 30, '#ffd34d', 8, '', 0) + cartina(42, 53, 21, 30, -12, 'A', 's') + cartina(58, 53, 21, 30, 12, 'K', 's'),
  trofeo: () => `<path d="M34 28H66V40C66 52 59 59 50 59C41 59 34 52 34 40Z" fill="#ffd34d" ${tratto}/>`
    + `<path d="M34 32H26C26 42 30 47 36 48M66 32H74C74 42 70 47 64 48" fill="none" stroke="${INCHIOSTRO}" stroke-width="2.6" stroke-linecap="round"/>`
    + `<path d="M46 59H54V66H46Z" fill="#e6a93a" ${tratto}/><rect x="37" y="66" width="26" height="9" rx="2.5" fill="#8a5a33" ${tratto}/>` + seme('s', 50, 41, 0.75, INCHIOSTRO) + `<path d="M39 33V42" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>`,
  corona: () => `<path d="M24 66L20 32L35 46L50 24L65 46L80 32L76 66Z" fill="#ffd34d" ${tratto}/><rect x="23" y="64" width="54" height="9" rx="3" fill="#e6a93a" ${tratto}/>`
    + `<circle cx="20" cy="31" r="3.4" fill="#fff" stroke="${INCHIOSTRO}" stroke-width="1.8"/><circle cx="50" cy="23" r="3.6" fill="#fff" stroke="${INCHIOSTRO}" stroke-width="1.8"/><circle cx="80" cy="31" r="3.4" fill="#fff" stroke="${INCHIOSTRO}" stroke-width="1.8"/>`
    + seme('h', 50, 55, 0.6, '#e0393f') + seme('d', 36, 57, 0.4, '#2f74e0') + seme('d', 64, 57, 0.4, '#2f74e0'),
  'prima-lezione': () => cartina(50, 50, 32, 46, -6, 'A', 's', { semeK: 0.62 }) + scintilla(74, 26, 5) + scintilla(26, 72, 4),
  energia: () => ficheTonda(50, 50, 24, '#2f74e0') + `<path d="M54 30L40 53H50L46 70L61 46H51Z" fill="#ffd34d" ${tratto}/>`,
  diamante: () => `<path d="M32 40L40 28H60L68 40L50 74Z" fill="#7fe3ff" ${tratto}/><path d="M32 40H68M40 28L46 40L50 74L54 40L60 28M46 40L50 28L54 40" fill="none" stroke="${INCHIOSTRO}" stroke-width="1.6" stroke-linejoin="round"/><path d="M36 40L50 70L46 40Z" fill="#fff" opacity=".45"/>` + scintilla(70, 26, 5),
  quadrifoglio: () => [0, 90, 180, 270].map((a) => `<path d="M50 50C44 44 38 36 44 31C48 28 50 32 50 34C50 32 52 28 56 31C62 36 56 44 50 50Z" fill="#3fbf74" ${tratto} transform="rotate(${a} 50 50)"/>`).join('')
    + `<path d="M50 52Q54 66 62 74" fill="none" stroke="${INCHIOSTRO}" stroke-width="3" stroke-linecap="round"/>`,
  fiche: () => `<svg x="16" y="14" width="68" height="68" viewBox="0 0 120 120">${disegnaFiche('felice', '§')}</svg>`,
  regina: () => `<svg x="14" y="12" width="72" height="72" viewBox="0 0 120 120">${disegnaCarta('regina', 'felice', '§')}</svg>`,
  // --- adesivi delle unità del Percorso ---
  'primo-mazzo': () => {
    const semi = ['s', 'h', 'c', 'd'];
    return [-36, -12, 12, 36].map((a, i) => {
      const r = (a * Math.PI) / 180;
      return cartina(50 + 30 * Math.sin(r), 84 - 30 * Math.cos(r), 20, 28, a, '', semi[i], { semeK: 0.78 });
    }).join('') + stella(72, 27, 9, '#ffd34d') + scintilla(27, 31, 5) + scintilla(81, 45, 3);
  },
  ruota: () => {
    const ang = [-90, -18, 54, 126, 198], rot = [0, 40, -30, 30, -40];
    const pos = ang.map((a) => [50 + 22 * Math.cos((a * Math.PI) / 180), 52 + 22 * Math.sin((a * Math.PI) / 180)]);
    let s = `<circle cx="50" cy="52" r="22" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="4 3" opacity=".75"/>`
      + pos.map(([x, y]) => `<path d="M50 52L${n(x)} ${n(y)}" stroke="${INCHIOSTRO}" stroke-width="2" opacity=".45"/>`).join('')
      + ficheTonda(50, 52, 6.5, '#2f74e0');
    [['2', 'd'], ['3', 'c'], ['4', 'h'], ['5', 's']].forEach(([r, sm], i) => { s += cartina(pos[i + 1][0], pos[i + 1][1], 15, 21, rot[i + 1], r, sm, { tratto: 1.6 }); });
    // l'Asso in cima, col cuore che strizza l'occhio
    const [ax, ay] = pos[0], w = 19, h = 26, k = (0.72 * w) / 22;
    s += cartina(ax, ay, w, h, 0, 'A', 'h', { semeK: 0.72 });
    s += `<g transform="translate(${n(ax + w * 0.08)} ${n(ay + h * 0.12)}) scale(${n(k)})"><circle cx="-3.4" cy="-2.4" r="1.8" fill="#fff"/>`
      + `<path d="M1.5 -2Q3.4 -4.4 5.3 -2M-3.6 1.6Q0 5 3.6 1.6" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/></g>`;
    return s + scintilla(64, 19, 4) + scintilla(80, 70, 3);
  },
  'bottone-dealer': () => `<ellipse cx="50" cy="56" rx="26" ry="23" fill="#cfc6b4" stroke="${INCHIOSTRO}" stroke-width="2.2"/><circle cx="50" cy="50" r="25" fill="#fffdf6" stroke="${INCHIOSTRO}" stroke-width="2.4"/><circle cx="50" cy="50" r="20.5" fill="none" stroke="#e0393f" stroke-width="1.6" stroke-dasharray="3 2.5"/>`
    + testo(50, 68, 'D', 22, INCHIOSTRO)
    + `<ellipse cx="33" cy="56" rx="3.6" ry="2.2" fill="#ff8aa0" opacity=".7"/><ellipse cx="67" cy="56" rx="3.6" ry="2.2" fill="#ff8aa0" opacity=".7"/>`
    + `<path d="M28 38L23.5 35M72 38L76.5 35" stroke="${INCHIOSTRO}" stroke-width="2.4" stroke-linecap="round"/>`
    + `<path d="M28 37H47.5Q48 49 38 49Q28 49 28 37Z M52.5 37H72Q72 49 62 49Q52 49 52.5 37Z" fill="#1d1a26" ${tratto}/><path d="M47.5 39Q50 37 52.5 39" fill="none" stroke="${INCHIOSTRO}" stroke-width="2.4"/>`
    + `<path d="M32 41L37 41M56.5 41L61.5 41" stroke="#8fd3ff" stroke-width="2.2" stroke-linecap="round"/>` + scintilla(74, 28, 5, '#fff'),
  // gli altri giocatori, grigi, dall'altra parte del tavolo; la tua sedia (con la stella) accanto al bottone
  'in-posizione': () => [[28, 23], [50, 18], [72, 23]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.5" fill="#9aa5b8" stroke="${INCHIOSTRO}" stroke-width="1.8"/>`).join('')
    + '<g transform="translate(0 4)">'
    + `<ellipse cx="50" cy="32" rx="34" ry="14" fill="#8a5a33" ${tratto}/><ellipse cx="50" cy="31" rx="28" ry="9.5" fill="#2b7a4e" stroke="#174a2e" stroke-width="1.5"/>`
    + `<circle cx="61" cy="33" r="5.6" fill="#fffdf6" stroke="${INCHIOSTRO}" stroke-width="1.8"/>` + testo(61, 36.2, 'D', 8, INCHIOSTRO)
    + `<path d="M41 62V80M59 62V80" stroke="${INCHIOSTRO}" stroke-width="5" stroke-linecap="round"/><path d="M41 62V80M59 62V80" stroke="#b8763a" stroke-width="2.2" stroke-linecap="round"/>`
    + `<rect x="37" y="43" width="26" height="24" rx="7" fill="#8a5a33" ${tratto}/><rect x="41" y="47" width="18" height="16" rx="4" fill="#e5534b" stroke="${INCHIOSTRO}" stroke-width="1.6"/>`
    + stella(50, 55.5, 5.8, '#ffd34d', 5, INCHIOSTRO, 1.4)
    + `<path d="M22 44Q12 62 30 74" fill="none" stroke="#fff" stroke-width="2.8" stroke-dasharray="4 3.5" stroke-linecap="round"/><path d="M23.8 75L31 75L28.2 68.4" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`
    + `<path d="M68 48H82Q85 48 85 51V57Q85 60 82 60H72L65 66L68 60Q65 60 65 57V51Q65 48 68 48Z" fill="#fff" stroke="${INCHIOSTRO}" stroke-width="1.8" stroke-linejoin="round"/>`
    + [70, 75, 80].map((x) => `<circle cx="${x}" cy="54" r="1.5" fill="${INCHIOSTRO}"/>`).join('') + '</g>',
  'cinque-assi': () => figura('asso', 'felice', 6, 28, 52, { pose: ['giu', 'cinque'] }) + figura('asso', 'felice', 42, 28, 52, { pose: ['cinque', 'giu'] })
    + `<path d="M50 36V29M44 38L40 33.5M56 38L60 33.5" stroke="#ffe27a" stroke-width="2.6" stroke-linecap="round"/>` + scintilla(50, 44, 3.2, '#fff'),
  'conta-outs': () => {
    let s = `<path d="M58 66V73M80 66V73" stroke="${INCHIOSTRO}" stroke-width="3" stroke-linecap="round"/>`
      + `<rect x="54" y="34" width="30" height="34" rx="3.5" fill="#8a5a33" ${tratto}/><rect x="57.5" y="37.5" width="23" height="27" rx="1.5" fill="#f6e7c8"/>`;
    [[3, '#e0393f'], [1, '#2f74e0'], [2, '#22994a'], [4, '#ffd34d']].forEach(([sx, c], r) => {
      const y = 41.5 + r * 6.4;
      s += `<path d="M57.5 ${n(y)}H80.5" stroke="#8a5a33" stroke-width="1.4"/>`;
      for (let j = 0; j < 4; j++) {
        const x = j < sx ? 60 + j * 4.6 : 78 - (3 - j) * 4.6;
        s += `<circle cx="${n(x)}" cy="${n(y)}" r="2.25" fill="${c}" stroke="${INCHIOSTRO}" stroke-width="1"/>`;
      }
    });
    return s + figura('re', 'normale', 2, 22, 58, { pose: ['fianco', 'lato'] });
  },
  'tre-bet': () => pila(67, 78, ['#e0393f', '#2f74e0', '#22994a', '#ffd34d', '#e0393f', '#2b2233'], 10.5, 3.6, 4.6)
    + figura('jack', 'felice', 2, 22, 58, { pose: ['fianco', 'spinge'] })
    + `<circle cx="73" cy="31" r="9" fill="#ffd34d" ${tratto}/>` + testo(73, 34.6, '3×', 10, INCHIOSTRO),
  flop: () => FULMINE('M57 14L40 35H50L43 50L64 27H53L60 14Z') + cartina(33, 61, 20, 29, -15, 'K', 's') + cartina(67, 61, 20, 29, 15, '2', 'd')
    + cartina(50, 58, 20, 29, 0, '7', 'h') + scintilla(26, 36, 5) + scintilla(76, 36, 4),
  'jack-occhiolino': () => pila(73, 71, ['#2f74e0', '#e0393f', '#ffd34d', '#22994a'], 8, 3, 4.2)
    + figura('jack', 'normale', 4, 16, 66, { pose: ['fianco', 'spinge'] })
    + scintilla(54, 36, 5.5, '#fff') + scintilla(59, 45, 3),
  're-bilancia': () => figura('re', 'normale', 22, 28.3, 56, { pose: ['su', 'su'] })
    + `<path d="M24 31L15 49M24 31L33 49M76 31L67 49M76 31L85 49" stroke="${INCHIOSTRO}" stroke-width="1.5"/>`
    + `<path d="M20 31H80" stroke="${INCHIOSTRO}" stroke-width="5.4" stroke-linecap="round"/><path d="M20 31H80" stroke="#ffd34d" stroke-width="2.4" stroke-linecap="round"/>`
    + `<circle cx="50" cy="29.5" r="3.3" fill="#ffd34d" stroke="${INCHIOSTRO}" stroke-width="1.8"/>`
    + cartina(24, 41, 11, 15, -8, 'A', 's', { tratto: 1.5 }) + dorso(76, 41, 11, 15, 8)
    + `<path d="M13 49Q24 60 35 49Z M65 49Q76 60 87 49Z" fill="#ffd34d" ${tratto}/>`,
  'regina-tre-barili': () => botte(32, 68, 16, 17, '1') + botte(68, 68, 16, 17, '3') + botte(50, 64, 17, 17, '2')
    + figura('regina', 'normale', 25, 12.2, 50, { pose: ['fianco', 'fianco'] }),
  're-torre-fiches': () => {
    let s = `<rect x="74" y="34" width="7" height="38" rx="1.5" fill="#ffd34d" ${tratto}/>`;
    for (let i = 0; i <= 8; i++) s += `<path d="M74 ${38 + i * 4}H${i % 2 ? 77 : 79}" stroke="${INCHIOSTRO}" stroke-width="1.3"/>`;
    return s + pila(62, 76, ['#e0393f', '#2f74e0', '#22994a', '#ffd34d', '#2b2233', '#e0393f', '#2f74e0', '#22994a'], 9, 3, 4.3)
      + figura('re', 'normale', 4, 26, 54, { pose: ['fianco', 'lato'] });
  },
  'regina-tavolo-pieno': () => giocatore(22, 58, '#3fa66b', 'c') + giocatore(78, 58, '#4a8ff0', 'd')
    + figura('regina', 'felice', 27, 26, 46)
    + `<ellipse cx="50" cy="66" rx="28" ry="11" fill="#8a5a33" ${tratto}/><ellipse cx="50" cy="65" rx="22.5" ry="7.5" fill="#2b7a4e" stroke="#174a2e" stroke-width="1.5"/>`
    + ficheTonda(42, 65, 3.4, '#e0393f') + cartina(53, 65, 6, 8.5, -10, '', 'h', { semeK: 0.9, tratto: 1.1 }) + cartina(59, 64.5, 6, 8.5, 8, '', 's', { semeK: 0.9, tratto: 1.1 })
    + giocatore(50, 84, '#e5534b', 'h'),
  'asso-corona-gto': () => figura('asso', 'festa', 17, 22, 66, { cappello: false })
    + `<path d="M32 39L29 20L40 29L50 15L60 29L71 20L68 39Z" fill="#ffd34d" ${tratto}/>`
    + `<rect x="30" y="31" width="40" height="10" rx="3" fill="#e6a93a" ${tratto}/>` + testo(50, 39.4, 'GTO', 8.5, INCHIOSTRO)
    + [[29, 19], [50, 14], [71, 19]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.8" fill="#ff5a61" stroke="${INCHIOSTRO}" stroke-width="1.6"/>`).join(''),
  generico: () => stella(50, 50, 24, '#fffdf7') + testo(50, 57.5, '?', 20, INCHIOSTRO),
};
// disegni che contengono un personaggio: servono anche i suoi defs
const DEFS_DISEGNO = { fiche: defsFiche, regina: defsCarta };
for (const d of ['cinque-assi', 'conta-outs', 'tre-bet', 'jack-occhiolino', 're-bilancia', 'regina-tre-barili', 're-torre-fiches', 'regina-tavolo-pieno', 'asso-corona-gto']) DEFS_DISEGNO[d] = defsCarta;

export const ADESIVI = [
  // unità del corso (in ordine di difficoltà)
  { id: 'adesivo-carte', nome: 'Le prime carte', soggetto: 'Ventaglio di carte', disegno: 'carte', colore: '#3fa36b', emoji: '🂡', rarita: 'comune', tipo: 'unita' },
  { id: 'adesivo-scala-reale', nome: 'Scala reale', soggetto: 'Dieci, J, Q, K, A di cuori', disegno: 'scala-reale', colore: '#e5534b', emoji: '👑', rarita: 'comune', tipo: 'unita' },
  { id: 'adesivo-fiches', nome: 'Pile di fiches', soggetto: 'Due pile di fiches colorate', disegno: 'fiches', colore: '#4a8ff0', emoji: '🪙', rarita: 'comune', tipo: 'unita' },
  { id: 'adesivo-mazziere', nome: 'Il bottone', soggetto: 'Bottone del mazziere', disegno: 'mazziere', colore: '#c77dff', emoji: '🔘', rarita: 'comune', tipo: 'unita' },
  { id: 'adesivo-tavolo', nome: 'Al tavolo', soggetto: 'Tavolo verde con sei posti', disegno: 'tavolo', colore: '#ff9f43', emoji: '🟢', rarita: 'comune', tipo: 'unita' },
  { id: 'adesivo-coppia-assi', nome: 'Coppia d\'assi', soggetto: 'Asso di picche e asso di cuori', disegno: 'coppia-assi', colore: '#e5534b', emoji: '🅰️', rarita: 'comune', tipo: 'unita' },
  { id: 'adesivo-outs', nome: 'Caccia agli outs', soggetto: 'Progetto colore: quattro cuori e una carta che manca', disegno: 'outs', colore: '#2fb3a8', emoji: '🎯', rarita: 'comune', tipo: 'unita' },
  { id: 'adesivo-calcolatrice', nome: 'Calcolatrice', soggetto: 'Calcolatrice delle pot odds', disegno: 'calcolatrice', colore: '#5fa8d3', emoji: '🧮', rarita: 'raro', tipo: 'unita' },
  { id: 'adesivo-equity', nome: 'Equity', soggetto: 'Torta della percentuale', disegno: 'equity', colore: '#6c63ff', emoji: '📊', rarita: 'raro', tipo: 'unita' },
  { id: 'adesivo-occhiali-bluff', nome: 'Occhiali del bluff', soggetto: 'Occhiali da sole e sorrisetto', disegno: 'occhiali-bluff', colore: '#3fa66b', emoji: '🕶️', rarita: 'raro', tipo: 'unita' },
  { id: 'adesivo-lente', nome: 'Lente sul board', soggetto: 'Lente d\'ingrandimento sulle carte comuni', disegno: 'lente', colore: '#e6b84f', emoji: '🔍', rarita: 'raro', tipo: 'unita' },
  { id: 'adesivo-razzo', nome: 'Continuation bet', soggetto: 'Razzo: l\'aggressore che continua', disegno: 'razzo', colore: '#4a5bd6', emoji: '🚀', rarita: 'raro', tipo: 'unita' },
  { id: 'adesivo-griglia', nome: 'Range', soggetto: 'Griglia colorata delle mani', disegno: 'griglia', colore: '#9aa5b8', emoji: '🔢', rarita: 'raro', tipo: 'unita' },
  { id: 'adesivo-mappa', nome: 'Il posto giusto', soggetto: 'Mappa del tavolo col segnaposto sul bottone', disegno: 'mappa', colore: '#b5533c', emoji: '🗺️', rarita: 'raro', tipo: 'unita' },
  { id: 'adesivo-scudo', nome: 'Difesa', soggetto: 'Scudo con la picca', disegno: 'scudo', colore: '#2f74e0', emoji: '🛡️', rarita: 'epico', tipo: 'unita' },
  { id: 'adesivo-bilancia', nome: 'Equilibrio', soggetto: 'Bilancia fra una fiche e una carta', disegno: 'bilancia', colore: '#8b6cf0', emoji: '⚖️', rarita: 'epico', tipo: 'unita' },
  { id: 'adesivo-solver', nome: 'Pensa come un solver', soggetto: 'Chip con scritto GTO', disegno: 'solver', colore: '#ff6b81', emoji: '🤖', rarita: 'epico', tipo: 'unita' },
  { id: 'adesivo-maschera', nome: 'Trappola', soggetto: 'Maschera: la mano forte che si nasconde', disegno: 'maschera', colore: '#e5534b', emoji: '🎭', rarita: 'raro', tipo: 'unita' },
  { id: 'adesivo-river', nome: 'Il river', soggetto: 'Una carta sulle onde del fiume', disegno: 'river', colore: '#2fb3a8', emoji: '🌊', rarita: 'raro', tipo: 'unita' },
  { id: 'adesivo-all-in', nome: 'All-in', soggetto: 'Tutte le fiches nel piatto', disegno: 'all-in', colore: '#d9534f', emoji: '💥', rarita: 'epico', tipo: 'unita' },
  // unità del Percorso (u1…u15, gli id usati in src/percorso/contenuti)
  { id: 'adesivo-primo-mazzo', nome: 'Il primo mazzo', soggetto: 'Mazzo a ventaglio coi quattro semi e una stellina', disegno: 'primo-mazzo', colore: '#2f9e8f', emoji: '🃏', rarita: 'comune', tipo: 'unita' },
  { id: 'adesivo-bottone-dealer', nome: 'Il dealer', soggetto: 'Il bottone D con gli occhiali da sole', disegno: 'bottone-dealer', colore: '#ff6b81', emoji: '😎', rarita: 'comune', tipo: 'unita' },
  { id: 'adesivo-in-posizione', nome: 'In posizione', soggetto: 'La tua sedia accanto al bottone: parli per ultimo', disegno: 'in-posizione', colore: '#4a8ff0', emoji: '🪑', rarita: 'comune', tipo: 'unita' },
  { id: 'adesivo-coppia-d-assi', nome: 'Batti cinque, Asso!', soggetto: 'Due assi che si danno il cinque', disegno: 'cinque-assi', colore: '#8b6cf0', emoji: '🙌', rarita: 'comune', tipo: 'unita' },
  { id: 'adesivo-conta-outs', nome: 'Conta gli outs', soggetto: 'Il Re di Quadri col pallottoliere', disegno: 'conta-outs', colore: '#e6b84f', emoji: '🧮', rarita: 'comune', tipo: 'unita' },
  { id: 'adesivo-tre-bet', nome: '3-bet', soggetto: 'Il Jack spinge una pila di fiches', disegno: 'tre-bet', colore: '#4a5bd6', emoji: '📈', rarita: 'raro', tipo: 'unita' },
  { id: 'adesivo-flop', nome: 'Il flop', soggetto: 'Tre carte a ventaglio con un fulmine', disegno: 'flop', colore: '#2a7a4b', emoji: '🎴', rarita: 'raro', tipo: 'unita' },
  { id: 'jack-occhiolino', nome: 'L\'occhiolino del Jack', soggetto: 'Il Jack fa l\'occhiolino e spinge le fiches', disegno: 'jack-occhiolino', colore: '#e5534b', emoji: '😉', rarita: 'raro', tipo: 'unita' },
  { id: 're-bilancia', nome: 'Valore e bluff', soggetto: 'Il Re regge la bilancia fra un asso e una carta coperta', disegno: 're-bilancia', colore: '#9b5de5', emoji: '⚖️', rarita: 'raro', tipo: 'unita' },
  { id: 'regina-tre-barili', nome: 'Tre barili', soggetto: 'La Regina seduta su tre barili', disegno: 'regina-tre-barili', colore: '#2fb3a8', emoji: '🛢️', rarita: 'epico', tipo: 'unita' },
  { id: 're-torre-fiches', nome: 'Stack e SPR', soggetto: 'Il Re accanto a una torre di fiches col righello', disegno: 're-torre-fiches', colore: '#3fa36b', emoji: '📏', rarita: 'epico', tipo: 'unita' },
  { id: 'regina-tavolo-pieno', nome: 'Tavolo pieno', soggetto: 'La Regina al tavolo con tre sedie occupate', disegno: 'regina-tavolo-pieno', colore: '#2b2a5e', emoji: '👥', rarita: 'epico', tipo: 'unita' },
  { id: 'asso-corona-gto', nome: 'Corona GTO', soggetto: 'L\'Asso in festa con la corona GTO', disegno: 'asso-corona-gto', colore: '#6c63ff', emoji: '👑', rarita: 'epico', tipo: 'unita' },
  // premi
  { id: 'adesivo-ruota', nome: 'La ruota', soggetto: 'A-2-3-4-5 in cerchio, l\'Asso strizza l\'occhio', disegno: 'ruota', colore: '#ff9f43', emoji: '🎡', rarita: 'raro', tipo: 'premio' },
  { id: 'adesivo-prima-lezione', nome: 'Prima lezione', soggetto: 'Un asso di picche nuovo di zecca', disegno: 'prima-lezione', colore: '#8b6cf0', emoji: '🌱', rarita: 'comune', tipo: 'premio' },
  { id: 'adesivo-test-iniziale', nome: 'Test fatto', soggetto: 'Cartellina con tre spunte', disegno: 'test-iniziale', colore: '#4a8ff0', emoji: '📋', rarita: 'comune', tipo: 'premio' },
  { id: 'adesivo-prima-mano', nome: 'La prima mano', soggetto: 'Asso e re di picche su una stella', disegno: 'prima-mano', colore: '#e5534b', emoji: '🏅', rarita: 'comune', tipo: 'premio' },
  { id: 'adesivo-lezione-perfetta', nome: 'Lezione perfetta', soggetto: 'Tre stelle, quella in mezzo sorride', disegno: 'lezione-perfetta', colore: '#ff9f43', emoji: '⭐', rarita: 'comune', tipo: 'premio' },
  { id: 'adesivo-perfette-10', nome: '10 lezioni perfette', soggetto: 'Medaglia d\'oro col 10', disegno: 'perfette-10', colore: '#6c63ff', emoji: '🎖️', rarita: 'raro', tipo: 'premio' },
  { id: 'adesivo-serie-3', nome: '3 giorni di fila', soggetto: 'Fiammella col 3', disegno: 'serie-3', colore: '#e5534b', emoji: '🔥', rarita: 'comune', tipo: 'serie' },
  { id: 'adesivo-serie-7', nome: '7 giorni di fila', soggetto: 'Fiamma col 7', disegno: 'serie-7', colore: '#8b2f6b', emoji: '🔥', rarita: 'raro', tipo: 'serie' },
  { id: 'adesivo-serie-30', nome: '30 giorni di fila', soggetto: 'Fiamma magica col 30', disegno: 'serie-30', colore: '#2b2a5e', emoji: '🔥', rarita: 'epico', tipo: 'serie' },
  { id: 'adesivo-energia', nome: 'Pieno di energia', soggetto: 'Fiche con un fulmine', disegno: 'energia', colore: '#e6b84f', emoji: '⚡', rarita: 'comune', tipo: 'premio' },
  { id: 'adesivo-quadrifoglio', nome: 'Fortuna', soggetto: 'Quadrifoglio', disegno: 'quadrifoglio', colore: '#2a7a4b', emoji: '🍀', rarita: 'comune', tipo: 'premio' },
  { id: 'adesivo-diamante', nome: 'Diamante', soggetto: 'Diamante scintillante', disegno: 'diamante', colore: '#4a5bd6', emoji: '💎', rarita: 'raro', tipo: 'premio' },
  { id: 'adesivo-fiche', nome: 'Amica Fiche', soggetto: 'La mascotte Fiche che sorride', disegno: 'fiche', colore: '#ff6b81', emoji: '🪙', rarita: 'raro', tipo: 'premio' },
  { id: 'adesivo-regina', nome: 'Allieva della Regina', soggetto: 'La Regina di Picche contenta', disegno: 'regina', colore: '#6c63ff', emoji: '♠️', rarita: 'epico', tipo: 'premio' },
  { id: 'adesivo-corona', nome: 'Corona', soggetto: 'Corona d\'oro con i semi', disegno: 'corona', colore: '#e5534b', emoji: '👑', rarita: 'epico', tipo: 'premio' },
  { id: 'adesivo-trofeo', nome: 'Percorso completato', soggetto: 'Trofeo d\'oro con la picca', disegno: 'trofeo', colore: '#2b2a5e', emoji: '🏆', rarita: 'epico', tipo: 'premio' },
];
const ADESIVO_ID = Object.fromEntries(ADESIVI.map((a) => [a.id, a]));
const GENERICO = { id: 'adesivo', nome: 'Adesivo', soggetto: 'Stella', disegno: 'generico', colore: '#6b7a8f', emoji: '⭐', rarita: 'comune' };

export function adesivo(id, opzioni = {}) {
  const o = opzioni && typeof opzioni === 'object' ? opzioni : {};
  const a = typeof id === 'string' && Object.hasOwn(ADESIVO_ID, id) ? ADESIVO_ID[id] : GENERICO;
  const dim = misura(o.dimensione, 72);
  const u = nuovoId();
  const c = a.colore;
  const bordo = a.rarita === 'epico' ? `url(#${u}-oro)` : a.rarita === 'raro' ? `url(#${u}-arg)` : '#fbf8f2';
  let defs = `<radialGradient id="${u}-f" cx=".35" cy=".28" r=".85"><stop offset="0" stop-color="${chiaro(c, 0.35)}"/><stop offset=".7" stop-color="${c}"/><stop offset="1" stop-color="${scuro(c, 0.22)}"/></radialGradient>`
    + `<clipPath id="${u}-k"><circle cx="50" cy="50" r="38.5"/></clipPath>`;
  if (a.rarita === 'epico') defs += `<linearGradient id="${u}-oro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3b8"/><stop offset=".35" stop-color="#f2c14e"/><stop offset=".65" stop-color="#c8902a"/><stop offset="1" stop-color="#ffe38a"/></linearGradient>`;
  if (a.rarita === 'raro') defs += `<linearGradient id="${u}-arg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#d3dbe6"/><stop offset=".7" stop-color="#a7b6c9"/><stop offset="1" stop-color="#eef3f8"/></linearGradient>`;
  let disegno = (DISEGNI[a.disegno] || DISEGNI.generico)();
  const defsP = DEFS_DISEGNO[a.disegno];
  if (defsP) {
    // un personaggio dentro l'adesivo: id suoi, sempre nuovi
    const up = nuovoId();
    defs += defsP(up);
    disegno = disegno.split('§').join(up);
  }
  let s = `<svg class="adesivo adesivo-${a.rarita}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${dim}" height="${dim}" role="img" aria-label="${esc(a.nome)}" data-id="${esc(a.id)}">`
    + `<defs>${defs}</defs>`
    + `<circle cx="50" cy="52.5" r="45" fill="#000" opacity=".32"/>`
    + `<circle cx="50" cy="50" r="45" fill="${bordo}"/>`
    + `<circle cx="50" cy="50" r="38.5" fill="url(#${u}-f)"/>`
    + `<g clip-path="url(#${u}-k)"><circle cx="50" cy="50" r="38.5" fill="none" stroke="#000" stroke-opacity=".14" stroke-width="3"/>${disegno}`
    + `<path d="M8 8H92V26Q50 44 8 34Z" fill="#fff" opacity=".1"/></g>`;
  if (a.rarita === 'epico') s += scintilla(88, 14, 6, '#fff3b8') + scintilla(12, 84, 4.5, '#fff3b8') + scintilla(93, 70, 3.5, '#fff');
  return s + '</svg>';
}
