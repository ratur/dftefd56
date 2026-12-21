// Ricompense che si sbloccano salendo di livello: tavoli, dorsi delle carte, avatar, cornici.
// Modulo puro. Le classi CSS stanno in temi.css (tavolo-<id>, dorso-<id>, cornice-<id>).
// Il default di ogni tipo si chiama `classico` (livello 1) e non aggiunge nessuna classe.

export const TIPI = ['tavolo', 'dorso', 'avatar', 'cornice'];

export const SBLOCCHI = [
  { livello: 1, tipo: 'tavolo', id: 'classico', nome: 'Feltro verde classico', anteprima: '#1f5e3b' },
  { livello: 1, tipo: 'dorso', id: 'classico', nome: 'Dorso rosso classico', anteprima: '#8b2330' },
  { livello: 1, tipo: 'cornice', id: 'classico', nome: 'Nessuna cornice', anteprima: '#2a3b32' },

  { livello: 2, tipo: 'tavolo', id: 'blu', nome: 'Feltro blu', anteprima: '#1f4f8a' },
  { livello: 4, tipo: 'dorso', id: 'blu', nome: 'Dorso blu', anteprima: '#1f4f9a' },
  { livello: 6, tipo: 'avatar', id: 'polpo', nome: 'Polpo', anteprima: '🐙' },
  { livello: 8, tipo: 'cornice', id: 'argento', nome: 'Cornice d\u2019argento', anteprima: '#c9d3da' },
  { livello: 10, tipo: 'tavolo', id: 'rosso', nome: 'Feltro rosso scuro', anteprima: '#7a1f2b' },
  { livello: 12, tipo: 'dorso', id: 'nero', nome: 'Dorso nero', anteprima: '#1b1b1f' },
  { livello: 14, tipo: 'avatar', id: 'leone', nome: 'Leone', anteprima: '🦁' },
  { livello: 16, tipo: 'tavolo', id: 'viola', nome: 'Feltro viola', anteprima: '#55307a' },
  { livello: 18, tipo: 'cornice', id: 'oro', nome: 'Cornice d\u2019oro', anteprima: '#e6b84f' },
  { livello: 20, tipo: 'dorso', id: 'smeraldo', nome: 'Dorso smeraldo', anteprima: '#16794b' },
  { livello: 22, tipo: 'avatar', id: 'aquila', nome: 'Aquila', anteprima: '🦅' },
  { livello: 24, tipo: 'tavolo', id: 'legno', nome: 'Tavolo di legno', anteprima: '#8a5a2e' },
  { livello: 26, tipo: 'dorso', id: 'oro', nome: 'Dorso oro', anteprima: '#d4a53a' },
  { livello: 28, tipo: 'cornice', id: 'fiamma', nome: 'Cornice di fiamme', anteprima: '#ff7a1a' },
  { livello: 30, tipo: 'avatar', id: 'corona', nome: 'Corona', anteprima: '👑' },
  { livello: 32, tipo: 'tavolo', id: 'nero-oro', nome: 'Nero e oro', anteprima: '#151515' },
  { livello: 35, tipo: 'dorso', id: 'galassia', nome: 'Dorso galassia', anteprima: '#2b1f5c' },
  { livello: 38, tipo: 'avatar', id: 'diamante', nome: 'Diamante', anteprima: '💎' },
  { livello: 40, tipo: 'cornice', id: 'ghiaccio', nome: 'Cornice di ghiaccio', anteprima: '#8fd8ff' },
  { livello: 42, tipo: 'tavolo', id: 'notte', nome: 'Notte stellata', anteprima: '#101a3a' },
  { livello: 45, tipo: 'avatar', id: 'cervello', nome: 'Cervellone', anteprima: '🧠' },
  { livello: 47, tipo: 'dorso', id: 'arcobaleno', nome: 'Dorso arcobaleno', anteprima: '#e84a8a' },
  { livello: 50, tipo: 'cornice', id: 'arcobaleno', nome: 'Cornice arcobaleno', anteprima: '#7a5cff' },
];

// tutto quello che si ha a quel livello (compresi i `classico`)
export function sbloccatiFino(livello) {
  return SBLOCCHI.filter((s) => s.livello <= livello);
}

// quello che si sblocca passando da livPrima a livDopo (livPrima escluso, livDopo compreso)
export function nuoviSblocchi(livPrima, livDopo) {
  return SBLOCCHI.filter((s) => s.livello > livPrima && s.livello <= livDopo);
}

// il prossimo sblocco dopo il livello attuale (per "al livello 14: Leone")
export function prossimoSblocco(livello) {
  return SBLOCCHI.find((s) => s.livello > livello) || null;
}

// emoji degli avatar extra sbloccati (da aggiungere a AVATAR di progressi.js)
export function avatarSbloccati(livello) {
  return sbloccatiFino(livello).filter((s) => s.tipo === 'avatar').map((s) => s.anteprima);
}

function esiste(tipo, id) {
  return SBLOCCHI.some((s) => s.tipo === tipo && s.id === id);
}

// scelte = { tavolo, dorso, cornice } → 'tavolo-blu dorso-nero cornice-oro'
// Vanno sul <body>. La cornice sul body colora solo l'avatar del giocatore attivo
// (home e profilo); per metterla su un avatar qualsiasi usa classeCornice(id).
// Id `classico`, vuoti o sconosciuti non aggiungono niente.
export function classiTema(scelte = {}) {
  const out = [];
  for (const tipo of ['tavolo', 'dorso', 'cornice']) {
    const id = scelte?.[tipo];
    if (id && id !== 'classico' && esiste(tipo, id)) out.push(`${tipo}-${id}`);
  }
  return out.join(' ');
}

export function classeCornice(id) {
  return id && id !== 'classico' && esiste('cornice', id) ? `cornice-${id}` : '';
}
