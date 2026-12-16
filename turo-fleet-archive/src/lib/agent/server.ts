import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { mainOnly } from './mainOnly'

// База с сервисным ключом для серверных адресов (RLS не действует — права проверяет сам адрес, например app/api/receipt).

let db: SupabaseClient | null = null
export function serviceDb(): SupabaseClient {
  if (!db) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!url || !key) throw new Error('Нет NEXT_PUBLIC_SUPABASE_URL или SUPABASE_SERVICE_ROLE_KEY')
    db = mainOnly(createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }))
  }
  return db
}

