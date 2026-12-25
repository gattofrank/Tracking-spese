# Le mie spese

Web app personale per il tracciamento delle spese. Frontend su GitHub Pages, dati su Supabase.
I dati sono leggibili solo dall'utente che ha fatto il login (regole "row level security" in `supabase.sql`).

## 1. Supabase (già fatto)
- Script `supabase.sql` eseguito nel SQL Editor.
- Utente creato in Authentication → Users, nuove registrazioni disattivate.
- URL e chiave pubblica sono già scritti in `src/supabase.ts`.

## 2. GitHub
1. Su github.com → **New repository** → nome `le-mie-spese` → **Private** → **Create repository**.
2. Nella pagina del repository: **uploading an existing file**.
3. Trascina **il contenuto** della cartella `le-mie-spese` (i file e le cartelle `src`, `public`, `package.json`, …), non la cartella stessa.
4. **Commit changes**.

## 3. GitHub Pages
1. Repository → **Settings** → **Pages** → **Source**: **GitHub Actions**.
2. Ogni caricamento su GitHub ripubblica il sito da solo (scheda **Actions**, circa 2 minuti).
3. Indirizzo: `https://gattofrank.github.io/Tracking-spese/`

## 4. Primo accesso
1. Apri il sito e accedi con l'email e la password create su Supabase.
2. Nella schermata iniziale (o in Impostazioni → Backup) premi **Importa backup** e carica il file `.xlsx` esportato dalla app precedente.

## 5. iPhone
Apri il sito in **Safari** → **Condividi** → **Aggiungi alla schermata Home**. Si apre a schermo intero, come un'app.

## Sul PC
Edge: menu **⋯** → **App** → **Installa questo sito come app**.

## Aggiornamenti
Quando ricevi una nuova versione, carica su GitHub i file modificati: GitHub ripubblica il sito da solo.

## Da sapere
- Con il piano gratuito Supabase mette in pausa il progetto dopo 7 giorni senza utilizzo. Si riattiva dalla dashboard, i dati restano.
- Fai ogni tanto **Impostazioni → Backup → Esporta backup**.
- Mai mettere nel codice la Secret key / service_role di Supabase.
