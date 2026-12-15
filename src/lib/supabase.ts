import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** null, solange .env noch nicht eingerichtet ist (siehe .env.example). */
export const supabase: SupabaseClient | null =
  url && anonKey ? createClient(url, anonKey) : null
