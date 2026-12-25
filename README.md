# Le mie spese

Web app personale per il tracciamento delle spese. Frontend su Cloudflare Pages, dati su Supabase.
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

## 3. Cloudflare Pages
1. dash.cloudflare.com → **Workers & Pages** → **Create** → scheda **Pages** → **Connect to Git** (o "Import an existing Git repository").
2. Autorizza GitHub e scegli il repository `le-mie-spese`.
3. Impostazioni di build:
   - Framework preset: **React (Vite)** (oppure None)
   - Build command: `npm run build`
   - Build output directory: `dist`
4. **Save and Deploy**. Dopo 1-2 minuti il sito è su `https://le-mie-spese.pages.dev` (o simile).

## 4. Primo accesso
1. Apri il sito e accedi con l'email e la password create su Supabase.
2. Nella schermata iniziale (o in Impostazioni → Backup) premi **Importa backup** e carica il file `.xlsx` esportato dalla app precedente.

## 5. iPhone
Apri il sito in **Safari** → **Condividi** → **Aggiungi alla schermata Home**. Si apre a schermo intero, come un'app.

## Sul PC
Edge: menu **⋯** → **App** → **Installa questo sito come app**.

## Aggiornamenti
Quando ricevi una nuova versione, carica su GitHub i file modificati: Cloudflare ripubblica il sito da solo.

## Da sapere
- Con il piano gratuito Supabase mette in pausa il progetto dopo 7 giorni senza utilizzo. Si riattiva dalla dashboard, i dati restano.
- Fai ogni tanto **Impostazioni → Backup → Esporta backup**.
- Mai mettere nel codice la Secret key / service_role di Supabase.
