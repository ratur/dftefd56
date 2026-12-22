// Ogni azione che l'app può proporre deve avere una barra colorata nel riquadro delle frequenze.
import { readFileSync } from 'node:fs';
import { barreFreq } from '../src/ui/vista.js';

const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
const AZIONI = ['fold', 'check', 'call', 'raise', 'bet33', 'bet50', 'bet75', 'bet125', 'allin'];
let falliti = 0;
for (const id of [...AZIONI, 'misura-futura']) {
  const html = barreFreq([{ id, etichetta: id }], { [id]: 0.5 }, id);
  const classe = (html.match(/barra-pieno ([\w-]*)"/) || [])[1];
  const ok = !!classe && css.includes(`.${classe} { background:`) && html.includes('width:50.0%');
  if (!ok) { falliti++; console.log(`NO  ${id}: classe "${classe}" senza colore`); }
}
console.log(falliti ? `${falliti} falliti` : `barre: ${AZIONI.length + 1} ok`);
process.exit(falliti ? 1 : 0);
