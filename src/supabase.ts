import { createClient } from '@supabase/supabase-js';

// Chiave pubblica (publishable): può stare nel sito. I dati sono protetti dalle regole del database.
const URL = import.meta.env.VITE_SUPABASE_URL || 'https://vsehffmwnfldcebugzip.supabase.co';
const KEY = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_Bqa8POEnjsYpqeJLV75reg_Fq0OBWsb';

export const supabase = createClient(URL, KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});
