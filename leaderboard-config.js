// Shared leaderboard settings. Leave both empty to run as a local-only preview.
// Both values are public by design: the anon key only allows what the
// database functions in supabase/schema.sql allow.
window.BOUCHEDOKU_CONFIG = {
  supabaseUrl: "",      // e.g. "https://abcdefghijklmnop.supabase.co"
  supabaseAnonKey: ""   // Project Settings -> API -> anon / publishable key
};
