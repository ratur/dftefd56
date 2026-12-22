// Test dei personaggi e degli adesivi: node test/personaggi.test.mjs
import { personaggio, adesivo, PERSONAGGI, ESPRESSIONI, ADESIVI } from '../src/ui/personaggi.js';

let ok = 0, ko = 0;
function verifica(cond, descr) {
  if (cond) ok++;
  else { ko++; console.log('  FALLITO: ' + descr); }
}
function sezione(t) { console.log('\n== ' + t); }

// tag bilanciati (con <style> trattato come testo), un solo <svg> radice
function bilanciato(svg) {
  const pila = [];
  const senzaStile = svg.replace(/<style>[\s\S]*?<\/style>/g, '<style></style>');
  const re = /<(\/?)([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g;
  let m, radici = 0;
  while ((m = re.exec(senzaStile))) {
    const [, chiude, nome, , auto] = m;
    if (auto) { if (!pila.length) radici++; continue; }
    if (chiude) {
      if (pila.pop() !== nome) return `chiusura inattesa </${nome}>`;
    } else {
      if (!pila.length) radici++;
      pila.push(nome);
    }
  }
  if (pila.length) return `aperti senza chiusura: ${pila.join(', ')}`;
  if (radici !== 1) return `radici: ${radici}`;
  return '';
}
const ids = (svg) => [...svg.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
const riferimenti = (svg) => [...svg.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]);

function valido(svg, descr) {
  verifica(typeof svg === 'string', `${descr}: stringa`);
  if (typeof svg !== 'string') return;
  verifica(svg.startsWith('<svg ') && svg.endsWith('</svg>'), `${descr}: comincia con <svg e finisce con </svg>`);
  verifica(/viewBox="0 0 \d+ \d+"/.test(svg), `${descr}: viewBox`);
  verifica(svg.includes('xmlns="http://www.w3.org/2000/svg"'), `${descr}: xmlns`);
  for (const brutto of ['undefined', 'NaN', 'null', '[object', 'Infinity', '§']) {
    verifica(!svg.includes(brutto), `${descr}: contiene "${brutto}"`);
  }
  verifica(!/(href|src)=/.test(svg), `${descr}: niente risorse esterne`);
  const b = bilanciato(svg);
  verifica(!b, `${descr}: tag non bilanciati (${b})`);
  const tutti = ids(svg);
  verifica(new Set(tutti).size === tutti.length, `${descr}: id ripetuti nello stesso SVG`);
  for (const r of riferimenti(svg)) verifica(tutti.includes(r), `${descr}: url(#${r}) senza definizione`);
  verifica(/role="img"/.test(svg) && /aria-label="[^"]+"/.test(svg), `${descr}: role e aria-label`);
}

sezione('Elenco dei personaggi');
const attesi = ['regina', 'asso', 'jack', 're', 'fiche'];
verifica(PERSONAGGI.length === 5 && attesi.every((id) => PERSONAGGI.some((p) => p.id === id)), 'i cinque personaggi');
for (const p of PERSONAGGI) {
  verifica(typeof p.nome === 'string' && p.nome.length > 2, `${p.id}: nome`);
  verifica(/^#[0-9a-f]{6}$/i.test(p.colore), `${p.id}: colore esadecimale`);
}
verifica(ESPRESSIONI.join() === 'normale,felice,pensa,sorpresa,triste,festa', 'le sei espressioni');

sezione('Ogni personaggio in ogni espressione');
const visti = new Set();
for (const p of PERSONAGGI) {
  for (const e of ESPRESSIONI) {
    for (const animato of [false, true]) {
      const svg = personaggio(p.id, e, { dimensione: 96, animato });
      valido(svg, `${p.id}/${e}${animato ? '/animato' : ''}`);
      verifica(svg.includes(`pg-${p.id} pg-${e}`), `${p.id}/${e}: classi`);
      if (!animato) visti.add(svg.replace(/pg[a-z0-9]+-/g, 'X-'));
    }
  }
}
verifica(visti.size === PERSONAGGI.length * ESPRESSIONI.length, `tutti i disegni sono diversi fra loro (${visti.size})`);
verifica(personaggio('fiche', 'festa').includes('pg-coriandoli'), 'festa con i coriandoli');
verifica(!personaggio('fiche', 'normale').includes('pg-coriandoli'), 'normale senza coriandoli');

sezione('Animazione');
const anim = personaggio('asso', 'felice', { animato: true });
verifica(anim.includes('pg-anim') && anim.includes('@keyframes'), 'animato: classe e keyframes');
verifica(anim.includes('prefers-reduced-motion'), 'animato: rispetta prefers-reduced-motion');
verifica(!personaggio('asso', 'felice').includes('<style>'), 'non animato: niente <style>');

sezione('Dimensione');
verifica(/width="96" height="96"/.test(personaggio('re')), 'personaggio: 96 di default');
verifica(/width="48" height="48"/.test(personaggio('re', 'normale', { dimensione: 48 })), 'personaggio: 48');
verifica(/width="160" height="160"/.test(personaggio('re', 'normale', { dimensione: 160 })), 'personaggio: 160');
verifica(/width="96"/.test(personaggio('re', 'normale', { dimensione: 'boh' })), 'dimensione non valida: ripiego');
verifica(/width="72" height="72"/.test(adesivo('adesivo-carte')), 'adesivo: 72 di default');
verifica(/width="40"/.test(adesivo('adesivo-carte', { dimensione: 40 })), 'adesivo: 40');

sezione('Id interni unici fra istanze');
function nessunoInComune(a, b, descr) {
  const ia = ids(a), ib = new Set(ids(b));
  verifica(ia.length > 0, `${descr}: ha id interni`);
  verifica(ia.every((x) => !ib.has(x)), `${descr}: id in comune fra due istanze`);
}
nessunoInComune(personaggio('regina'), personaggio('regina'), 'regina×2');
nessunoInComune(personaggio('fiche', 'festa'), personaggio('fiche', 'festa'), 'fiche×2');
nessunoInComune(adesivo('adesivo-trofeo'), adesivo('adesivo-trofeo'), 'trofeo×2');
nessunoInComune(adesivo('adesivo-regina'), adesivo('adesivo-regina'), 'adesivo-regina×2');
nessunoInComune(adesivo('adesivo-fiche'), personaggio('fiche'), 'adesivo-fiche e fiche');
{
  const pagina = [...PERSONAGGI.map((p) => personaggio(p.id, 'festa')), ...ADESIVI.map((a) => adesivo(a.id))].join('');
  const tutti = ids(pagina);
  verifica(new Set(tutti).size === tutti.length, 'una pagina con tutto: nessun id ripetuto');
}

sezione('Ripieghi');
const boh = personaggio('boh', 'boh');
valido(boh, 'personaggio sconosciuto');
verifica(boh.includes('pg-regina pg-normale') && boh.includes('Regina di Picche'), 'id sconosciuto → regina/normale');
verifica(personaggio('jack', 'boh').includes('pg-jack pg-normale'), 'espressione sconosciuta → normale');
valido(personaggio(), 'personaggio()');
valido(personaggio(undefined, undefined, null), 'opzioni null');
valido(personaggio(null, 42, 'x'), 'argomenti strani');
valido(personaggio('__proto__', 'constructor'), '__proto__');
const ag = adesivo('adesivo-che-non-esiste');
valido(ag, 'adesivo sconosciuto');
verifica(ag.includes('data-id="adesivo"'), 'adesivo sconosciuto → generico');
valido(adesivo(), 'adesivo()');
valido(adesivo(null, null), 'adesivo(null, null)');
valido(adesivo('toString'), 'adesivo toString');

sezione('Adesivi');
verifica(ADESIVI.length >= 40 && ADESIVI.length <= 70, `fra 40 e 70 adesivi (${ADESIVI.length})`);
verifica(new Set(ADESIVI.map((a) => a.id)).size === ADESIVI.length, 'id unici');
verifica(ADESIVI.filter((a) => a.tipo === 'unita').length >= 15, 'almeno 15 adesivi per le unità');
for (const id of ['adesivo-scala-reale', 'adesivo-calcolatrice', 'adesivo-occhiali-bluff', 'adesivo-trofeo', 'adesivo-corona', 'adesivo-fiches',
  'adesivo-serie-3', 'adesivo-serie-7', 'adesivo-serie-30', 'adesivo-lezione-perfetta', 'adesivo-test-iniziale', 'adesivo-prima-mano']) {
  verifica(ADESIVI.some((a) => a.id === id), `c'è ${id}`);
}
const firme = new Set();
for (const a of ADESIVI) {
  verifica(/^[a-z0-9]+(-[a-z0-9]+)+$/.test(a.id), `${a.id}: id descrittivo`);
  verifica(['comune', 'raro', 'epico'].includes(a.rarita), `${a.id}: rarità`);
  verifica(typeof a.nome === 'string' && a.nome.length > 2, `${a.id}: nome`);
  verifica(typeof a.emoji === 'string' && a.emoji.length > 0, `${a.id}: emoji`);
  const svg = adesivo(a.id);
  valido(svg, a.id);
  verifica(svg.includes(`data-id="${a.id}"`), `${a.id}: data-id`);
  verifica(svg.includes(`adesivo-${a.rarita}`), `${a.id}: classe della rarità`);
  firme.add(svg.replace(/pg[a-z0-9]+-/g, 'X-').replace(/data-id="[^"]+"|aria-label="[^"]+"/g, ''));
}
verifica(firme.size === ADESIVI.length, `ogni adesivo ha un disegno suo (${firme.size}/${ADESIVI.length})`);
for (const r of ['comune', 'raro', 'epico']) verifica(ADESIVI.some((a) => a.rarita === r), `almeno un adesivo ${r}`);

sezione('Adesivi del Percorso: ognuno col disegno suo');
// solo il disegno dentro il tondo, con gli id interni normalizzati
const soloDisegno = (svg) => {
  const m = /stroke-width="3"\/>([\s\S]*)<path d="M8 8H92V26Q50 44 8 34Z"/.exec(svg);
  return m ? m[1].replace(/pg[a-z0-9]+-/g, 'X-') : '';
};
const disegnoGenerico = soloDisegno(adesivo('adesivo-che-non-esiste'));
verifica(disegnoGenerico.length > 0, 'si legge il disegno generico');
const delPercorso = [
  'adesivo-primo-mazzo', 'adesivo-scala-reale', 'adesivo-ruota', 'adesivo-bottone-dealer', 'adesivo-all-in', 'adesivo-in-posizione',
  'adesivo-coppia-d-assi', 'adesivo-conta-outs', 'adesivo-calcolatrice', 'adesivo-tre-bet', 'adesivo-flop',
  'jack-occhiolino', 're-bilancia', 'regina-tre-barili', 're-torre-fiches', 'regina-tavolo-pieno', 'asso-corona-gto',
];
const disegniVisti = new Set();
for (const id of delPercorso) {
  const a = ADESIVI.find((x) => x.id === id);
  verifica(!!a, `${id}: c'è in ADESIVI`);
  const svg = adesivo(id);
  valido(svg, `percorso/${id}`);
  verifica(svg.includes(`data-id="${id}"`), `${id}: non ricade sul generico`);
  const d = soloDisegno(svg);
  verifica(d.length > 0 && d !== disegnoGenerico, `${id}: disegno diverso dal generico`);
  verifica(!disegniVisti.has(d), `${id}: disegno diverso dagli altri del Percorso`);
  disegniVisti.add(d);
}
for (const id of ['regina-tre-barili', 're-torre-fiches', 'regina-tavolo-pieno', 'asso-corona-gto']) {
  verifica(ADESIVI.find((x) => x.id === id)?.rarita === 'epico', `${id}: epico (ultime unità avanzate)`);
}
nessunoInComune(adesivo('adesivo-coppia-d-assi'), adesivo('adesivo-coppia-d-assi'), 'coppia-d-assi×2');

console.log(`\n${ok} ok, ${ko} falliti`);
if (ko) process.exit(1);
