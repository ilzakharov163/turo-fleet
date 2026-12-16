// Проверка формул: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { calcSalary, idleDaysInMonth, calcEntry, monthExpensesTotal, monthProfit, extraIncomeTotal, inFleet, staffCost, workerCarry } from './calc.ts'

test('зарплата: < 14 дней простоя → 150, ≥ 14 → 75, весь месяц → 0', () => {
  assert.equal(calcSalary(0, 31), 150)
  assert.equal(calcSalary(13, 31), 150)
  assert.equal(calcSalary(14, 31), 75)
  assert.equal(calcSalary(30, 31), 75)
  assert.equal(calcSalary(31, 31), 0)
  assert.equal(calcSalary(28, 28), 0)
})

test('дни простоя в месяце', () => {
  assert.equal(idleDaysInMonth([], '2026-10-01'), 0)
  assert.equal(idleDaysInMonth([{ start_date: '2026-10-05', end_date: '2026-10-09' }], '2026-10-01'), 5)
  assert.equal(idleDaysInMonth([{ start_date: '2026-09-20', end_date: null }], '2026-10-01'), 31)
  assert.equal(idleDaysInMonth([{ start_date: '2026-10-30', end_date: '2026-11-03' }], '2026-10-01'), 2)
  // пересекающиеся простои не считаются дважды
  assert.equal(idleDaysInMonth([{ start_date: '2026-10-01', end_date: '2026-10-10' }, { start_date: '2026-10-05', end_date: '2026-10-12' }], '2026-10-01'), 12)
  assert.equal(idleDaysInMonth([{ start_date: '2026-02-01', end_date: null }], '2026-02-01'), 28)
})

test('итог машины', () => {
  assert.equal(calcEntry(null).net, 0)
  const e = { gross: 1000, repair: 200, claim_items: [{ claim: 500, supplement: 6538, pct: 0.2 }], other_items: [{ desc: 'мойка', amount: 50 }] }
  const t = calcEntry(e)
  assert.equal(t.ded, 6538 * 0.2)
  assert.equal(Math.round(t.net * 100) / 100, Math.round((1000 + 500 + 6538 - 1307.6 - 200 - 50) * 100) / 100)
})

test('платёж за машину вычитается из её итога (null = не задан)', () => {
  const base = { gross: 2000, repair: 0, claim_items: [], other_items: [] }
  assert.equal(calcEntry({ ...base, payment: 650 }).net, 1350)
  assert.equal(calcEntry({ ...base, payment: null }).net, 2000)
  assert.equal(calcEntry(base).net, 2000)
})

test('дополнительные доходы месяца прибавляются к прибыли', () => {
  const entries = [{ gross: 3000, repair: 0, claim_items: [], other_items: [] }]
  const exp = { salary1: 0, salary2: 0, items: [{ amount: 100 }], income_items: [{ amount: 500 }, { amount: '50' as unknown as number }] }
  assert.equal(extraIncomeTotal(exp), 550)
  assert.equal(extraIncomeTotal(null), 0)
  assert.equal(monthProfit(entries, exp, []), 3000 - 100 + 550)
})

test('прибыль месяца = итоги − расходы компании − платежи', () => {
  const entries = [{ gross: 3000, repair: 0, claim_items: [], other_items: [] }, { gross: 0, repair: 400, claim_items: null, other_items: null }]
  const exp = { salary1: 1000, salary2: 500, items: [{ amount: 100 }] }
  assert.equal(monthExpensesTotal(exp), 1600)
  assert.equal(monthProfit(entries, exp, [{ amount: 250 }]), 3000 - 400 - 1600 - 250)
  assert.equal(monthProfit([], null, []), 0)
  // вычеты уменьшают зарплату (зарплата 500 внесена) → затраты на сотрудника меньше
  assert.equal(monthProfit(entries, exp, [{ amount: 250 }], 40), 3000 - 400 - (1600 - 40) - 250)
  // зарплата ещё не внесена — вычеты не учитываются
  assert.equal(monthProfit(entries, { salary1: 1200, salary2: 0, items: [] }, [], 520), 3000 - 400 - 1200)
})

test('машина в парке: снятая с листинга и убранная с месяца не считаются', () => {
  assert.equal(inFleet({ delisted: false, removed_from: null }, '2026-10-01'), true)
  assert.equal(inFleet({ delisted: true, removed_from: null }, '2026-10-01'), false)
  // убрана с ноября: в октябре ещё в парке, с ноября — нет
  assert.equal(inFleet({ delisted: false, removed_from: '2026-11-01' }, '2026-10-01'), true)
  assert.equal(inFleet({ delisted: false, removed_from: '2026-11-01' }, '2026-11-01'), false)
  assert.equal(inFleet({ delisted: false, removed_from: '2026-11-01' }, '2026-12-01'), false)
})

test('затраты на сотрудника: вычеты только из внесённой зарплаты', () => {
  assert.equal(staffCost(1200, 0, 520), 1200)        // зарплата не внесена — вычеты ждут конца месяца
  assert.equal(staffCost(1200, 3450, 520), 1200 + 3450 - 520)
  assert.equal(staffCost(1200, 300, 520), 1200)      // вычесть больше зарплаты нельзя
  assert.equal(staffCost(1200, 3450), 4650)
})

test('остаток у сотрудника переходит на следующий месяц (считаем с октября 2026)', () => {
  const t = { '2026-08': 0, '2026-09': 1000, '2026-10': 2100, '2026-11': 500 }
  const sp = { '2026-08': 1347.04, '2026-09': 915.4, '2026-10': 2083.37, '2026-11': 576.2 }
  assert.equal(workerCarry(t, sp, '2026-10'), 0)          // до октября не считаем
  assert.equal(workerCarry(t, sp, '2026-11'), 16.63)      // октябрь: 2100 − 2083.37
  assert.equal(workerCarry(t, sp, '2026-12'), -59.57)     // + ноябрь: 500 − 576.20
  assert.equal(workerCarry({}, {}, '2026-12'), 0)
})
