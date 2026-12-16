// Общие формулы приложения. Без импортов — чтобы их можно было проверять тестами (lib/calc.test.ts).

export const num = (v: unknown) => { const x = Number(v); return Number.isFinite(x) ? x : 0 }

// ── Зарплата работника: за месяц по машине в листинге ──
// простой < 14 дней → $150; ≥ 14 дней → $75; весь месяц → $0
export function calcSalary(inactiveDays: number, totalDays: number): number {
  if (inactiveDays >= totalDays) return 0
  if (inactiveDays >= 14) return 75
  return 150
}

// Сколько дней месяца (period = 'yyyy-MM-01') машина была в простое; end_date null — бессрочно
export function idleDaysInMonth(blocks: { start_date: string; end_date: string | null }[], period: string): number {
  const [y, m] = period.split('-').map(Number)
  const total = new Date(y, m, 0).getDate()
  let days = 0
  for (let d = 1; d <= total; d++) {
    const day = `${period.slice(0, 8)}${String(d).padStart(2, '0')}`
    if (blocks.some(b => b.start_date <= day && (!b.end_date || b.end_date >= day))) days++
  }
  return days
}

// ── Парк ──
// Машина в парке в месяце period ('yyyy-MM-01'): не снята с листинга и не убрана (продана/разбита) к этому месяцу.
// removed_from — первый месяц, когда машины уже нет; в предыдущих месяцах она считается как обычно.
export const inFleet = (car: { delisted?: boolean | null; removed_from?: string | null }, period: string) =>
  !car.delisted && (!car.removed_from || car.removed_from > period)

// ── Доходы ──
export interface ClaimItem { claim: number; supplement: number; pct: number }
export interface OtherItem { desc?: string; amount: number }
export interface RevenueEntry { gross: number; repair: number; claim_items: ClaimItem[] | null; other_items: OtherItem[] | null; payment?: number | null }

// итог машины = gross + Σ claim + Σ supplement − вычет − ремонт − Σ прочее − платёж; вычет = Σ supplement × pct
// платёж — ежемесячный платёж за машину (кредит/лизинг), если его платим мы
export function calcEntry(e?: RevenueEntry | null) {
  const items = e?.claim_items || []
  const gross = num(e?.gross)
  const claim = items.reduce((s, c) => s + num(c.claim), 0)
  const supp = items.reduce((s, c) => s + num(c.supplement), 0)
  const ded = items.reduce((s, c) => s + num(c.supplement) * num(c.pct), 0)
  const repair = num(e?.repair)
  const other = (e?.other_items || []).reduce((s, o) => s + num(o.amount), 0)
  const payment = num(e?.payment)
  const net = gross + claim + supp - ded - repair - other - payment
  return { gross, claim, supp, ded, repair, other, payment, net }
}

export interface MonthExpenses { salary1: number; salary2: number; items: OtherItem[] | null; income_items?: OtherItem[] | null }
// Дополнительные доходы месяца без машины (revenue_month_expenses.income_items) — прибавляются к чистой прибыли
export const extraIncomeTotal = (m?: { income_items?: OtherItem[] | null } | null) =>
  (m?.income_items || []).reduce((s, i) => s + num(i.amount), 0)
export const monthExpensesTotal = (m?: MonthExpenses | null) =>
  num(m?.salary1) + num(m?.salary2) + (m?.items || []).reduce((s, i) => s + num(i.amount), 0)

// Штрафы/вычеты вычитаются только из зарплаты, и только когда она уже внесена (в конце месяца):
// пока зарплата 0 — вычеты не учитываются; больше зарплаты вычесть нельзя.
export const appliedDeductions = (salary: number, deductions: number) => Math.min(Math.max(0, num(deductions)), Math.max(0, num(salary)))

// Затраты на сотрудника = расходы (salary1) + зарплата (salary2) − применённые вычеты
export const staffCost = (salary1: number, salary2: number, deductions = 0) =>
  num(salary1) + num(salary2) - appliedDeductions(salary2, deductions)

// чистая прибыль месяца = Σ итогов машин − расходы компании − затраты на сотрудника − Σ платежей
export function monthProfit(entries: RevenueEntry[], expenses: MonthExpenses | null | undefined, payments: { amount: number }[], deductions = 0) {
  return entries.reduce((s, e) => s + calcEntry(e).net, 0) - monthExpensesTotal(expenses) + appliedDeductions(num(expenses?.salary2), deductions) - payments.reduce((s, p) => s + num(p.amount), 0) + extraIncomeTotal(expenses)
}

// ── Деньги на расходы у сотрудника ──
// Переводы сотруднику на расходы (revenue_month_expenses.salary1) записаны полностью с октября 2026 — с него и считаем остаток.
export const WORKER_BALANCE_FROM = '2026-10'

// Остаток, перешедший в месяц month ('yyyy-MM') из прошлых месяцев: Σ (переведено − потрачено) с WORKER_BALANCE_FROM до month.
// > 0 — у сотрудника остались ваши деньги, < 0 — он потратил больше, вы ему должны.
export function workerCarry(transfers: Record<string, number>, spent: Record<string, number>, month: string, from = WORKER_BALANCE_FROM) {
  const months = new Set([...Object.keys(transfers), ...Object.keys(spent)])
  let carry = 0
  for (const m of months) if (m >= from && m < month) carry += num(transfers[m]) - num(spent[m])
  return Math.round(carry * 100) / 100
}
