# Amici & Condivisione — Architettura e attivazione

## Due livelli

| Livello | Stato | Cosa serve | Cosa fa |
|---|---|---|---|
| **1. Link / codice** | ✅ attivo subito | niente (nessun account, nessun server) | Condividi una scheda o un allenamento via WhatsApp, Messaggi, ecc. Chi riceve il link (o incolla il codice) lo importa come nuova scheda. |
| **2. Amici online (Supabase)** | ⏸ pronto ma spento | progetto Supabase gratuito + 2 valori in `js/cloud-config.js` | Profilo con username, richieste d'amicizia, feed "Condivisi dai tuoi amici" con importazione in un tocco. |

I dati di allenamento restano in `localStorage` come prima: il cloud viene usato **solo** per ciò che scegli di pubblicare.

### Perché Supabase (e non Firebase)
- Amicizie e permessi sono relazioni: con Postgres e le Row Level Security (RLS) le regole "vedo solo i contenuti dei miei amici" stanno in poche righe SQL (`supabase/schema.sql`), verificate lato server.
- Piano gratuito sufficiente (500 MB DB, 50k utenti attivi/mese), nessuna carta di credito.
- SDK caricato **solo** se configurato: l'app resta 100% statica e offline-first.

### Nota iPhone (importante)
Sul iPhone la PWA installata nella schermata Home ha uno **storage separato da Safari**. Un link aperto da Messaggi/WhatsApp si apre in Safari, non nell'app installata. Per questo:
- la schermata di importazione mostra il pulsante **"Copia codice"**: lo incolli in *Amici → Importa da codice* dentro l'app installata;
- il login cloud usa un **codice a 6 cifre via email** (non un magic link, che aprirebbe Safari).

## Attivare il livello 2 (≈10 minuti)

1. Vai su https://supabase.com → **New project** (regione: Frankfurt/EU). Annota la password DB.
2. **SQL Editor → New query**: incolla il contenuto di `supabase/schema.sql` → **Run**.
3. **Authentication → Providers → Email**: verifica che sia abilitato (è il default; il codice OTP conferma già l'indirizzo).
4. **Authentication → Email Templates → Magic Link**: sostituisci il corpo con, ad esempio:
   ```html
   <h2>Il tuo codice HEVYTRACK</h2>
   <p>Inserisci questo codice nell'app: <strong>{{ .Token }}</strong></p>
   ```
   (senza `{{ .Token }}` l'email contiene solo un link e l'accesso via codice non funziona).
5. **Authentication → URL Configuration → Site URL**: l'URL dove è pubblicata l'app (es. `https://<utente>.github.io/hevy-workout-tracker/`).
6. **Settings → API**: copia *Project URL* e la chiave *anon public* in `js/cloud-config.js`.
7. Incrementa `CACHE_NAME` in `sw.js`, commit e deploy.

> La chiave `anon` è pubblica per design: la protezione dei dati è nelle policy RLS. Non usare mai la chiave `service_role` nel frontend.

## Formato dei codici di condivisione
`z` + base64url(deflate-raw(JSON)) — oppure `j` + base64url(JSON) sui browser senza `CompressionStream`.
Il link è `<url app>#share=<codice>`: il frammento dopo `#` non viene inviato a nessun server.
