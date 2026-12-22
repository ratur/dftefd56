// Energia, "pubblicità" e premium del Percorso: PREPARATI MA SPENTI (docs/percorso-contratto.md).
//
// Niente pubblicità vere né pagamenti: tutto dipende da dati.percorso.monetizzazione (default false).
// Spenta (o premium attivo) = energia infinita e nessuna pubblicità. Accesa = anteprima di come
// funzionerà: l'energia scende di costoLezione a ogni lezione e risale di 1 ogni ricaricaMinuti;
// una "pubblicità di prova" (10 secondi, chiaramente segnata come anteprima) ridà premioPubblicita.
//
// Stato in dati.percorso.energia = { valore, aggiornata } (valore null = piena; aggiornata = ms
// dell'ultimo punto contato). Modulo puro: chi chiama salva il profilo dopo consuma/ricarica.

export const ENERGIA = { max: 25, costoLezione: 5, ricaricaMinuti: 30, premioPubblicita: 5 };
export const ALLENAMENTO_PUBBLICITA_OGNI = 10;
export const PUBBLICITA_SECONDI = 10;
export const PREZZO_PREMIUM = '2,99 € al mese';

const PERIODO = ENERGIA.ricaricaMinuti * 60 * 1000;

function percorsoDi(dati) {
  if (!dati || typeof dati !== 'object') return null;
  if (!dati.percorso || typeof dati.percorso !== 'object') dati.percorso = {};
  const p = dati.percorso;
  if (!p.energia || typeof p.energia !== 'object') p.energia = { valore: null, aggiornata: null };
  return p;
}

// la monetizzazione conta? (accesa e senza premium)
export function monetizzazioneAttiva(dati) {
  const p = dati?.percorso;
  return !!(p && p.monetizzazione === true && p.premium !== true);
}

// valore ricaricato fino a `ora`, senza toccare i dati
function calcola(p, ora) {
  const e = p.energia || {};
  const v0 = Number.isFinite(e.valore) ? Math.max(0, Math.min(ENERGIA.max, e.valore)) : ENERGIA.max;
  if (v0 >= ENERGIA.max) return { valore: ENERGIA.max, aggiornata: ora, prossimaTra: 0 };
  const da = Number.isFinite(e.aggiornata) && e.aggiornata <= ora ? e.aggiornata : ora;
  const passati = ora - da;
  const punti = Math.floor(passati / PERIODO);
  const valore = Math.min(ENERGIA.max, v0 + punti);
  if (valore >= ENERGIA.max) return { valore, aggiornata: ora, prossimaTra: 0 };
  const aggiornata = da + punti * PERIODO;
  return { valore, aggiornata, prossimaTra: PERIODO - (ora - aggiornata) };
}

// → { valore, max, prossimaTra (ms al prossimo punto, 0 se piena), infinita, premium, costo }
export function energia(dati, ora = Date.now()) {
  const p = dati?.percorso || {};
  const base = { max: ENERGIA.max, costo: ENERGIA.costoLezione, premium: p.premium === true, anteprima: p.monetizzazione === true };
  if (!monetizzazioneAttiva(dati)) return { ...base, valore: ENERGIA.max, prossimaTra: 0, infinita: true };
  const c = calcola(p, ora);
  return { ...base, valore: c.valore, prossimaTra: c.prossimaTra, infinita: false };
}

// scrive nei dati la ricarica maturata fino a `ora`
export function aggiornaEnergia(dati, ora = Date.now()) {
  const p = percorsoDi(dati);
  if (!p) return null;
  const c = calcola(p, ora);
  p.energia = { valore: c.valore >= ENERGIA.max ? null : c.valore, aggiornata: c.valore >= ENERGIA.max ? null : c.aggiornata };
  return energia(dati, ora);
}

export function puoGiocare(dati, ora = Date.now()) {
  if (!monetizzazioneAttiva(dati)) return true;
  return energia(dati, ora).valore >= ENERGIA.costoLezione;
}

// All'inizio di una lezione: toglie costoLezione. → true se si può giocare (e l'ha tolta).
export function consuma(dati, ora = Date.now()) {
  if (!monetizzazioneAttiva(dati)) return true;
  const p = percorsoDi(dati);
  const c = calcola(p, ora);
  if (c.valore < ENERGIA.costoLezione) {
    p.energia = { valore: c.valore, aggiornata: c.aggiornata };
    return false;
  }
  // da piena, la ricarica parte adesso
  p.energia = { valore: c.valore - ENERGIA.costoLezione, aggiornata: c.valore >= ENERGIA.max ? ora : c.aggiornata };
  return true;
}

// Dopo la "pubblicità" di prova: +premioPubblicita (fino al massimo). → energia(dati)
export function ricaricaConPubblicita(dati, ora = Date.now()) {
  const p = percorsoDi(dati);
  if (!p) return null;
  if (!monetizzazioneAttiva(dati)) return energia(dati, ora);
  const c = calcola(p, ora);
  const valore = Math.min(ENERGIA.max, c.valore + ENERGIA.premioPubblicita);
  p.energia = valore >= ENERGIA.max ? { valore: null, aggiornata: null } : { valore, aggiornata: c.aggiornata };
  p.pubblicitaViste = (Number(p.pubblicitaViste) || 0) + 1;
  return energia(dati, ora);
}

// Allenamento libero: da chiamare a ogni esercizio fatto. → true quando tocca la pubblicità
// (ogni ALLENAMENTO_PUBBLICITA_OGNI esercizi, solo con la monetizzazione accesa e senza premium).
export function contaAllenamento(dati) {
  if (!monetizzazioneAttiva(dati)) return false;
  const p = percorsoDi(dati);
  p.contatoreAllenamento = (Number(p.contatoreAllenamento) || 0) + 1;
  if (p.contatoreAllenamento >= ALLENAMENTO_PUBBLICITA_OGNI) {
    p.contatoreAllenamento = 0;
    return true;
  }
  return false;
}

// Interruttore "Prova energia e pubblicità (anteprima)": riparte con l'energia piena.
export function impostaMonetizzazione(dati, accesa) {
  const p = percorsoDi(dati);
  p.monetizzazione = !!accesa;
  p.energia = { valore: null, aggiornata: null };
  p.contatoreAllenamento = 0;
  return energia(dati);
}

// Premium: solo anteprima (nessun pagamento). Energia infinita e niente pubblicità.
export function impostaPremium(dati, attivo) {
  const p = percorsoDi(dati);
  p.premium = !!attivo;
  return energia(dati);
}

// "12:34" per l'attesa del prossimo punto
export function testoAttesa(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}
