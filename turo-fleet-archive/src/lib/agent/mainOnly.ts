import type { SupabaseClient } from '@supabase/supabase-js'

// Таблицы с колонкой workspace (миграция `workspaces`, lib/workspace.ts). Сервисный ключ обходит RLS,
// поэтому бот и агенты сами ограничиваются аккаунтом «Общий»: чтение, правка и удаление получают
// .eq('workspace', 'main'), новые строки — main по умолчанию (заголовка x-workspace нет).
export const WORKSPACE_TABLES = new Set([
  'cars', 'car_blocks', 'expenses', 'claims', 'sticker_cars', 'sticker_changes',
  'revenue_accounts', 'revenue_cars', 'revenue_entries', 'revenue_month_expenses',
  'revenue_payments', 'salary_deductions', 'activity_log', 'maintenance',
])

export function mainOnly(client: SupabaseClient): SupabaseClient {
  return new Proxy(client, {
    get(target, prop, receiver) {
      if (prop !== 'from') return Reflect.get(target, prop, receiver)
      return (table: string) => {
        const query = target.from(table)
        if (!WORKSPACE_TABLES.has(table)) return query
        return new Proxy(query, {
          get(q, method, r) {
            const value = Reflect.get(q, method, r)
            if (typeof value !== 'function') return value
            if (method === 'select' || method === 'update' || method === 'delete')
              return (...args: unknown[]) => (value as (...a: unknown[]) => { eq: (c: string, v: string) => unknown }).apply(q, args).eq('workspace', 'main')
            return value.bind(q)
          },
        })
      }
    },
  })
}
