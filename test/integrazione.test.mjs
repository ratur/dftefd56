// Collegamento di progressi.js con missioni, sessioni e sblocchi: node test/integrazione.test.mjs
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
};
let ok = 0, ko = 0;
function verifica(c, nome) { if (c) ok++; else { ko++; console.log('  FALLITO: ' + nome); } }
const sezione = (t) => console.log('\n== ' + t);

const P = await import('../src/progressi.js');

sezione('Avvio: missioni pronte, tema di base');
{
  const m = P.missioni();
  verifica(m.giornaliere.length === 3 && m.settimanale, 'tre giornaliere e una settimanale');
  verifica(JSON.stringify(P.tema()) === JSON.stringify({ tavolo: 'classico', dorso: 'classico', cornice: 'classico' }), 'tema classico');
  verifica(P.statoSessione().n === 0 && P.statoSessione().su === 20, 'sessione vuota 0/20');
}

sezione('Blocco da 20, missioni e sblocchi');
{
  P.azzera();
  let riepilogo = null, sblocchi = [], missioni = [], xpDichiarati = 0;
  for (let i = 0; i < 20; i++) {
    const xpPrima = P.stato().xp;
    const r = P.registra({ modo: 'preflop', categoria: 'pre:rfi:UTG', freq: { fold: 0.3, raise: 0.7 }, scelta: 'raise', pot: 1.5 });
    if (r.sessione) riepilogo = r.sessione;
    sblocchi.push(...r.sblocchi);
    missioni.push(...r.missioni);
    const xpMissioni = r.missioni.reduce((a, m) => a + m.xp, 0);
    const xpSessione = r.sessione?.bonusXp || 0;
    verifica(P.stato().xp - xpPrima >= r.xp + xpMissioni + xpSessione, `XP aggiunti alla decisione ${i + 1}`);
    if (i < 19) verifica(r.sessione === null, 'sessione null prima della 20a');
    xpDichiarati += r.xp;
    if (r.salitoDiLivello) verifica(r.salitoDiLivello === P.livello().n, 'salitoDiLivello = livello attuale');
  }
  verifica(riepilogo && riepilogo.n === 20 && 'SABCD'.includes(riepilogo.voto) && riepilogo.bonusXp > 0, 'riepilogo alla 20a: ' + riepilogo?.voto);
  verifica(riepilogo.migliore?.nome === 'Aperture', 'nome del gruppo nel migliore');
  verifica(P.statoSessione().n === 0, 'blocco ripartito');
  verifica(sblocchi.some((s) => s.livello === 2 && s.tipo === 'tavolo'), 'sblocco del livello 2 (feltro blu)');
  verifica(P.livello().n >= 2, 'livello almeno 2');
  const elenco = P.missioni();
  const fatte = [...elenco.giornaliere, elenco.settimanale].filter((m) => m.completata).map((m) => m.id);
  verifica(fatte.every((id) => missioni.some((m) => m.id === id)), 'missioni completate restituite da registra');
}

sezione('Temi');
{
  verifica(P.scegliTema('tavolo', 'blu') === true && P.tema().tavolo === 'blu', 'feltro blu (livello 2)');
  verifica(P.scegliTema('dorso', 'arcobaleno') === false && P.tema().dorso === 'classico', 'dorso del livello 47 rifiutato');
  verifica(P.scegliTema('cose', 'x') === false, 'tipo sconosciuto');
  const salvato = P.esportaProfilo();
  verifica(JSON.parse(salvato).dati.tema.tavolo === 'blu', 'tema nel backup');
  verifica(P.avatarDisponibili().length === P.AVATAR.length, 'nessun avatar extra al livello basso');
}

sezione('Fine mano: missioni e sblocchi');
{
  const f = P.registraManoFinita(10, 0.9);
  verifica(Array.isArray(f.missioni) && Array.isArray(f.sblocchi) && f.bonus === 14, 'registraManoFinita');
}

sezione('Cambio profilo: sessione nuova');
{
  P.registra({ modo: 'preflop', categoria: 'pre:rfi:UTG', freq: { fold: 0.3, raise: 0.7 }, scelta: 'raise' });
  verifica(P.statoSessione().n === 1, 'una decisione nel blocco');
  const id = P.creaProfilo('Secondo');
  verifica(P.statoSessione().n === 0 && P.missioni().giornaliere.length === 3, 'nuovo profilo: blocco vuoto, missioni pronte');
  verifica(P.tema().tavolo === 'classico', 'tema del nuovo profilo classico');
  P.cambiaProfilo(P.elencoProfili()[0].id);
  verifica(P.tema().tavolo === 'blu', 'tornando al primo il tema resta blu');
  P.eliminaProfilo(id);
}

sezione('Migrazione di un profilo vecchio');
{
  const vecchio = {
    xp: 4200, elo: { preflop: 1210, postflop: 1050, mano: 990 }, partite: { preflop: 200, postflop: 80, mano: 20 },
    serie: 3, serieMigliore: 14, giorni: { '2026-12-01': { decisioni: 40, punti: 30 } }, ultimoGiorno: '2026-12-01', giorniDiFila: 1,
    categorie: { 'pre:vsOpen:BB': { n: 60, punti: 45, errori: 4, modo: 'preflop' } }, errori: [], storico: [],
    mani: { giocate: 5, bb: 12, aderenzaTot: 4 }, impostazioni: { suoni: false, vibrazione: true },
    traguardi: { 'decisioni-1': 1, 'elo-preflop-1200': 2 },
  };
  P.importaProfilo(JSON.stringify({ app: 'gto-trainer', profilo: { nome: 'Vecchio' }, dati: vecchio }));
  const d = P.stato();
  verifica(d.xp >= 4200, 'XP non persi: ' + d.xp);
  verifica(d.traguardi['elo-preflop-oro'] === 2 && !d.traguardi['elo-preflop-1200'], 'traguardo ELO migrato');
  verifica(d.tema.tavolo === 'classico' && d.missioni?.giornaliere?.length === 3, 'tema e missioni aggiunti');
  verifica(d.impostazioni.suoni === false, 'impostazioni conservate');
}

console.log(`\nRisultato: ${ok} ok, ${ko} falliti`);
if (ko) process.exitCode = 1;
