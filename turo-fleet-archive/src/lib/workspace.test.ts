import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { SupabaseClient } from '@supabase/supabase-js'
import { mainOnly } from './agent/mainOnly.ts'

// Бот и агенты (сервисный ключ, RLS не действует) должны видеть и менять только аккаунт «Общий»
function fakeClient(calls: string[]) {
  const builder = (table: string) => {
    const chain = {
      eq(col: string, val: string) { calls.push(`${table}.eq(${col},${val})`); return chain },
    }
    return {
      select() { calls.push(`${table}.select`); return chain },
      update() { calls.push(`${table}.update`); return chain },
      delete() { calls.push(`${table}.delete`); return chain },
      insert() { calls.push(`${table}.insert`); return chain },
    }
  }
  return { from: builder, auth: 'auth' } as unknown as SupabaseClient
}

test('mainOnly: чтение, правка и удаление — только workspace main', () => {
  const calls: string[] = []
  const db = mainOnly(fakeClient(calls))
  db.from('cars').select('*').eq('id', '1')
  db.from('expenses').update({}).eq('id', '2')
  db.from('claims').delete().eq('id', '3')
  assert.deepEqual(calls, [
    'cars.select', 'cars.eq(workspace,main)', 'cars.eq(id,1)',
    'expenses.update', 'expenses.eq(workspace,main)', 'expenses.eq(id,2)',
    'claims.delete', 'claims.eq(workspace,main)', 'claims.eq(id,3)',
  ])
})

test('mainOnly: вставка без фильтра, служебные таблицы не трогает', () => {
  const calls: string[] = []
  const db = mainOnly(fakeClient(calls))
  db.from('expenses').insert({})
  db.from('telegram_links').select('*')
  assert.deepEqual(calls, ['expenses.insert', 'telegram_links.select'])
  assert.equal((db as unknown as { auth: string }).auth, 'auth')
})
