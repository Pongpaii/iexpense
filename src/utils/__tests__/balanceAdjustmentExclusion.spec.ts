import { beforeEach, describe, expect, it } from 'vitest'
import { splitCountedExpenses } from '../../composables/useDailyCap'
import { makeTransaction, resetTransactionIds } from '../../test-utils/factories'
import { getCategoryEmoji, withoutBalanceAdjustments } from '../../types/transaction'
import { buildBudgetComparison } from '../budgetComparison'
import { buildCategoryBreakdown } from '../categoryBreakdown'
import { createFinancialForecast } from '../forecast'
import { isRefundCandidate } from '../refundOffset'

/**
 * รายการปรับยอดนับในยอดคงเหลือ แต่ห้ามไปปนในมุมมองที่สะท้อนพฤติกรรมการใช้จ่าย
 */
beforeEach(() => resetTransactionIds())

const food = () =>
  makeTransaction({ amount: 200, category: 'อาหาร', transaction_date: '2026-03-15' })
const adjustment = (type: 'income' | 'expense' = 'expense', amount = 1400) =>
  makeTransaction({ amount, type, category: 'ปรับยอด', transaction_date: '2026-03-15' })

describe('รายการปรับยอด', () => {
  it('ไม่โผล่ในสัดส่วนหมวดหมู่ และไม่ถูกนับในยอดรวมของกราฟ', () => {
    const breakdown = buildCategoryBreakdown([food(), adjustment()], 'expense')

    expect(breakdown.total).toBe(200)
    expect(breakdown.slices.map((slice) => slice.category)).toEqual(['อาหาร'])
  })

  it('ไม่ถูกนับในงบ vs จ่ายจริง', () => {
    const summary = buildBudgetComparison(
      [food(), adjustment()],
      [{ category: 'อาหาร', budget: 1000 }],
      '2026-03',
    )

    expect(summary.monthTotal).toBe(200)
  })

  it('ไม่ถูกนับในเพดานรายวัน และไม่นับเป็นหมวดที่ถูกกันออกด้วย', () => {
    const result = splitCountedExpenses([food(), adjustment()])

    expect(result.counted).toHaveLength(1)
    expect(result.excludedTotal).toBe(0)
  })

  it('รายการปรับยอดฝั่งรายรับไม่ถือเป็นเงินคืน', () => {
    expect(isRefundCandidate(adjustment('income'))).toBe(false)
  })

  it('นับในยอดคงเหลือของการคาดการณ์ แต่ไม่ดันค่าใช้จ่ายเฉลี่ยต่อวัน', () => {
    const base = [
      makeTransaction({ amount: 10000, type: 'income', category: 'เงินเดือน', transaction_date: '2026-03-01' }),
      food(),
    ]
    const options = { monthlySalary: 0, salaryDay: 25, today: '2026-03-15' }

    const without = createFinancialForecast({ ...options, transactions: base })
    const withAdjustment = createFinancialForecast({
      ...options,
      transactions: [...base, adjustment()],
    })

    expect(withAdjustment.currentBalance).toBe(without.currentBalance - 1400)
    expect(withAdjustment.averageDailyExpense).toBe(without.averageDailyExpense)
  })

  it('withoutBalanceAdjustments ตัดเฉพาะหมวดปรับยอด', () => {
    const kept = food()
    const uncategorized = makeTransaction({ category: null })

    expect(withoutBalanceAdjustments([kept, adjustment(), uncategorized])).toEqual([
      kept,
      uncategorized,
    ])
  })

  it('มีอีโมจิของตัวเองในลิสต์รายการ', () => {
    expect(getCategoryEmoji('ปรับยอด')).toBe('⚖️')
  })
})
