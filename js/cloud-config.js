/**
 * Configurazione backend Amici (Supabase).
 * Lascia i valori vuoti finché il progetto Supabase non è stato creato:
 * l'app funziona normalmente e la sezione Amici usa solo link/codici.
 *
 * Dopo aver creato il progetto (vedi SOCIAL_SETUP.md) incolla qui:
 *  - Project URL       (Settings → API → Project URL)
 *  - anon public key   (Settings → API → Project API keys → anon / public)
 * La chiave "anon" è pubblica per design: la sicurezza è garantita dalle policy RLS in supabase/schema.sql.
 * NON inserire mai la chiave "service_role".
 */
window.HEVY_CLOUD_CONFIG = {
  supabaseUrl: "https://ilpchuxlfokjtpxtgacn.supabase.co",
  supabaseAnonKey: "sb_publishable_ArmyVEG3UQfoFBuZWKKN2Q_nrX2hJUp"
};
