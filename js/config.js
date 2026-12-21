/* Dayz — cloud settings.
   Fill these in from Supabase → Project Settings → API (see SETUP.md).
   The anon key is meant to be public: the database rules (supabase/schema.sql)
   make sure every user can only read and write their own data.
   Leave them empty and Dayz runs in local mode (no login, data only on this device). */
window.DAYZ_CONFIG = {
  supabaseUrl: '',      // e.g. 'https://abcdefghijklm.supabase.co'
  supabaseAnonKey: '',  // the "anon" / "publishable" key
};
