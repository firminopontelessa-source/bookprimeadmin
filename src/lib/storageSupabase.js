import { createClient } from '@supabase/supabase-js'

const storageUrl = import.meta.env.VITE_STORAGE_SUPABASE_URL
const storageKey = import.meta.env.VITE_STORAGE_SUPABASE_ANON_KEY

export const storageSupabase = storageUrl && storageKey
  ? createClient(storageUrl, storageKey)
  : null
