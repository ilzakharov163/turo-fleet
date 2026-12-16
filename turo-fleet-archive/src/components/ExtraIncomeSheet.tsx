'use client'

import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Modal, inputCls } from '@/components/ui/PageShell'

// «Доходы» → «+ Доход»: дополнительные доходы месяца без машины (revenue_month_expenses.income_items).
// Прибавляются к чистой прибыли (lib/calc.ts → extraIncomeTotal).
export type ExtraItem = { desc: string; amount: number }

const num = (v: string) => { const x = Number(v.replace(',', '.').replace(/[^\d.-]/g, '')); return Number.isFinite(x) ? x : 0 }
const usd = (v: number) => `$${(Math.round(v * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}`

export default function ExtraIncomeSheet({ monthLabel, items, onSave, onClose }: {
  monthLabel: string
  items: ExtraItem[]
  onSave: (items: ExtraItem[]) => Promise<boolean>
  onClose: () => void
}) {
  const [rows, setRows] = useState(items.map(i => ({ desc: i.desc, amount: String(i.amount) })))
  const [desc, setDesc] = useState('')
  const [amount, setAmount] = useState('')
  const [saving, setSaving] = useState(false)

  // Незаполненная строка внизу тоже сохраняется — чтобы не нужно было жать «Добавить» перед «Сохранить»
  const pending = num(amount) ? [{ desc: desc.trim() || 'Доход', amount }] : []
  const all = [...rows, ...pending].filter(r => num(r.amount))
  const total = all.reduce((s, r) => s + num(r.amount), 0)

  function addRow() {
    if (!num(amount)) return
    setRows(r => [...r, { desc: desc.trim() || 'Доход', amount }])
    setDesc(''); setAmount('')
    document.getElementById('extra-income-desc')?.focus()
  }

  async function save() {
    setSaving(true)
    const ok = await onSave(all.map(r => ({ desc: r.desc.trim() || 'Доход', amount: num(r.amount) })))
    setSaving(false)
    if (ok) onClose()
  }

  return (
    <Modal title={`Доп. доходы · ${monthLabel}`} onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm text-gray-500">Деньги, которые пришли не от машины: продажа, возврат, бонус и т.п. Прибавляются к чистой прибыли месяца.</p>

        {rows.length > 0 && (
          <ul className="space-y-2">
            {rows.map((r, i) => (
              <li key={i} className="flex items-center gap-2">
                <input value={r.desc} onChange={e => setRows(rs => rs.map((x, j) => j === i ? { ...x, desc: e.target.value } : x))} className={`${inputCls} flex-1 min-w-0`} aria-label="За что" />
                <div className="relative w-28 flex-shrink-0">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">$</span>
                  <input inputMode="decimal" value={r.amount} onChange={e => setRows(rs => rs.map((x, j) => j === i ? { ...x, amount: e.target.value } : x))} className={`${inputCls} pl-6 tabular-nums`} aria-label="Сумма" />
                </div>
                <button type="button" onClick={() => setRows(rs => rs.filter((_, j) => j !== i))} className="w-10 h-10 flex-shrink-0 rounded-xl text-gray-400 hover:bg-red-50 hover:text-red-500 flex items-center justify-center" aria-label="Удалить">
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="rounded-2xl bg-gray-50 p-3 space-y-2">
          <input id="extra-income-desc" autoFocus value={desc} onChange={e => setDesc(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') document.getElementById('extra-income-amount')?.focus() }} placeholder="За что (например, продажа шин)" className={inputCls} />
          <div className="flex gap-2">
            <div className="relative flex-1">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">$</span>
              <input id="extra-income-amount" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') addRow() }} placeholder="0" className={`${inputCls} pl-6 tabular-nums`} />
            </div>
            <button type="button" onClick={addRow} disabled={!num(amount)} className="btn-secondary h-11 inline-flex items-center gap-1.5"><Plus size={15} /> Ещё</button>
          </div>
        </div>

        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-500">Итого за месяц</span>
          <span className="text-base font-bold text-emerald-600 tabular-nums">+{usd(total)}</span>
        </div>

        <div className="flex gap-3 pt-1">
          <button type="button" onClick={onClose} className="btn-secondary flex-1 h-11">Отмена</button>
          <button type="button" onClick={save} disabled={saving} className="btn-primary flex-1 h-11">{saving ? 'Сохраняем…' : 'Сохранить'}</button>
        </div>
      </div>
    </Modal>
  )
}
