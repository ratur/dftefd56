# Solver preflop

Ricava i range preflop dell'app (6-max cash, 40/60/100/150bb) invece di scriverli a mano.

## File

| File | Cosa fa |
|---|---|
| `equity.mjs` | Tabella di equity all-in 169x169 (Monte Carlo, 100.000 board per coppia di mani, 8-10 thread, ~2 minuti). Salva `equity-169.json` (equity + numero di combo compatibili). Riprendibile (`equity-parziale/`). |
| `config.mjs` | Rake e modello di realizzazione dell'equity (le taglie stanno in `src/motore/taglie.js`, condivise con l'app). |
| `solver.mjs` | Albero 6-max e CFR scontato (DCFR). Salva lo stato ogni minuto in `stato/stack-S.bin` (riprende se interrotto) e i risultati in `risultati/stack-S.json`. |
| `esporta.mjs` | Dai risultati a `src/motore/range-S.js` (range testuali, frequenze a 2 decimali). |

```
node tools/preflop/equity.mjs                         # una volta sola
node tools/preflop/solver.mjs --stack 100 --iterazioni 2000
node tools/preflop/solver.mjs --stack 100 --rapporto  # percentuali principali
node tools/preflop/solver.mjs --stack 100 --ev "rfi|BTN||||" K9o,64s   # EV per mano in uno spot
node tools/preflop/esporta.mjs --tutti
```

Tempi sul PC dell'utente (16 thread): ~0.3 s per iterazione a 100bb da solo, ~0.4 s con
quattro stack in parallelo; 2000 iterazioni ≈ 13 minuti. Le strategie si stabilizzano già
dopo ~300 iterazioni (le percentuali si muovono di qualche decimo).

## Albero

Lo stesso modello della mano completa (`src/mano/simula.js`), con due aggiunte:

- apertura (raise o fold, niente limp nemmeno dallo SB) con le taglie dello stack;
- dopo l'apertura ognuno in ordine folda, chiama o rilancia (3bet se nessuno ha chiamato,
  squeeze se qualcuno ha chiamato); al massimo 4 al flop; **lo SB può chiamare** (allora il
  BB può fare squeeze contro apertura + SB: 12 spot nuovi);
- dopo una 3bet o uno squeeze chi deve ancora parlare **folda o va all-in** (cold 4bet
  semplificata). Senza questa possibilità le 3bet erano troppo convenienti (nessuno dietro
  poteva mai svegliarsi con AA) e i cold call quasi sparivano. Nella mano completa dell'app
  chi sta dietro folda sempre: la differenza è piccola (capita ~5% delle volte);
- poi rispondono apritore e caller (fold / call / 4bet); dopo una 4bet tutti gli altri
  foldano, chi aveva fatto 3bet folda / chiama / va all-in, e contro il 5bet chi aveva fatto
  la 4bet folda o chiama (nell'app chiama sempre);
- a 40bb la 4bet è all-in (dopo la 3bet resta solo fold o call); a 40 e 60bb anche la 4bet
  contro uno squeeze è all-in.

Mani: le 169 classi. L'effetto delle carte (blocker) fra il giocatore e ciascun avversario c'è
(matrice delle combo compatibili), fra due avversari no. Algoritmo: CFR in forma vettoriale con
aggiornamenti simultanei e sconto DCFR (α 1.5, β 0, γ 2) su tutto l'albero: le strategie sono
coerenti fra loro (chi apre sa come rispondono gli altri). Le mani al bordo escono miste da sole
(media delle strategie). Esportando, sotto il 3% si arrotonda a 0 e sopra il 97% a 1; negli spot
vs3bet, vs4bet e vsSqueeze dell'apritore le mani che non arrivano allo spot foldano sempre.

## Valore al flop: modello di realizzazione

Per due mani h (giocatore p) e j (giocatore q), con equity all-in e = E[h][j]:

```
R_p   = 1 + (pos_p · mano(h) + iniziativa_p − 1) · g(SPR)
gam   = 1 + (GAMMA − 1) · g(SPR)
quota = e^gam · R_p / (e^gam · R_p + (1−e)^gam · R_q)        (in logit: gam·logit(e) + ln(R_p/R_q))
g(SPR) = SPR / (SPR + SPR_MEZZO)
```

Le due quote sommano a 1. Nei piatti a 3-4 la quota è il prodotto delle quote a coppie,
normalizzato. Un all-in chiamato si divide con l'equity nuda. Rake 5% con tetto 1bb solo se
si vede il flop.

| Parametro | Valore | Significato |
|---|---|---|
| POS_IP / POS_OOP | 1.18 / 0.91 | posizione: a equity pari, ~55/45 nei piatti singoli |
| GAMMA | 1.2 | chi è avanti realizza più della sua equity, chi è indietro meno |
| INIZIATIVA | +0.03 | a chi ha fatto l'ultimo rilancio preflop |
| SPR_MEZZO | 1 | g = 0.94 nei piatti singoli a 100bb (SPR ~16), 0.81 nei piatti 3bet (SPR ~4.5), 0.6 nei 4bet |
| mano: suited | +0.07 / offsuit −0.07 | |
| mano: suited per gap 0,1,2,3,4+ | +0.14, +0.10, +0.05, +0.01, −0.02 | A2s-A5s contano gap 2 |
| mano: offsuit per gap 0,1,2,3,4+ | +0.02, 0, −0.02, −0.05, −0.09 | le offsuit sbilanciate (A4o, K3o) realizzano male |
| mano: coppie | 1.03 + 0.002·rango | |

Esempi a 100bb, piatto singolo: una suited connessa (T9s) ha fattore 1.21, A4o 0.84; una
mano del BB con il 36% di equity contro l'apertura del BTN realizza ~70% della sua equity,
il BTN con la stessa equity ~100%.

Taratura (21-12-2026): griglia di ~40 combinazioni a 300 iterazioni contro i benchmark. Le
leve principali: POS_IP/POS_OOP e GAMMA spostano insieme aperture del BTN e difesa del BB
(non si riesce ad alzarle entrambe oltre un certo punto); i fattori delle suited connesse
servono perché aperture e difese contengano 87s/76s/65s e non solo Ax offsuit; la cold
4bet all-in ha riportato le 3bet a livelli sensati e fatto ricomparire i cold call.

## Limiti noti

- È un modello: le frequenze sono l'equilibrio di questo albero, non di un solver commerciale
  con il postflop vero. Le percentuali principali stanno vicino ai benchmark; la composizione
  dei range ha qualche difetto: dal CO e dall'HJ si aprono un po' troppe Ax offsuit
  (A5o-A3o) e poche suited connesse basse (87s, 76s); le coppie medie del BB contro il BTN
  vanno quasi tutte in 3bet invece che in call.
- BTN e SB aprono un filo meno dei benchmark (41-42% e 38-40% invece di 42-48% e 40-50%).
- Niente limp, niente cold call delle 3bet, una sola taglia per tipo di rilancio.
