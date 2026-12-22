// Tutte le unità del Percorso, in ordine di numero (docs/percorso-contratto.md).
// Modulo a parte: l'interfaccia può lavorare senza dipendere dai contenuti in lavorazione.
import { UNITA as BASE } from './contenuti/base.js';
import { UNITA as INTERMEDIO } from './contenuti/intermedio.js';
import { UNITA as AVANZATO } from './contenuti/avanzato.js';

const lista = (x) => (Array.isArray(x) ? x : []);

export const UNITA = [...lista(BASE), ...lista(INTERMEDIO), ...lista(AVANZATO)]
  .filter((u) => u && typeof u === 'object' && Array.isArray(u.lezioni))
  .sort((a, b) => (Number(a.numero) || 0) - (Number(b.numero) || 0));
