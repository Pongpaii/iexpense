import { describe, expect, it } from 'vitest'
import {
  planBalanceAdjustment,
  roundBaht,
  validateActualBalance,
} from '../balanceAdjustment.schema'
import { AMOUNT_MAX } from '../transaction.schema'

describe('validateActualBalance', () => {
  it('ยอมรับยอด 0 และยอดทศนิยม 2 ตำแหน่ง', () => {
    expect(validateActualBalance(0)).toEqual({ success: true, value: 0 })
    expect(validateActualBalance(3800.25)).toEqual({ success: true, value: 3800.25 })
  })

  it.each([
    [Number.NaN, 'กรุณากรอกยอดเงินที่มีอยู่จริง'],
    [-1, 'ยอดเงินต้องไม่ติดลบ'],
    [AMOUNT_MAX + 1, 'ยอดเงินเกินขีดจำกัด'],
    [10.123, 'ยอดเงินมีทศนิยมได้ไม่เกิน 2 ตำแหน่ง'],
  ])('ปฏิเสธ %s พร้อมข้อความภาษาไทย', (value, message) => {
    expect(validateActualBalance(value)).toEqual({ success: false, error: message })
  })

  it('แจ้งให้กรอกเมื่อไม่ได้ส่งตัวเลขมา', () => {
    expect(validateActualBalance('abc').error).toBe('กรุณากรอกยอดเงินที่มีอยู่จริง')
  })
})

describe('planBalanceAdjustment', () => {
  it('เงินจริงน้อยกว่าในแอป ต้องบันทึกเป็นรายจ่ายเท่าส่วนต่าง', () => {
    expect(planBalanceAdjustment(5200, 3800)).toEqual({ amount: 1400, type: 'expense' })
  })

  it('เงินจริงมากกว่าในแอป ต้องบันทึกเป็นรายรับเท่าส่วนต่าง', () => {
    expect(planBalanceAdjustment(1000, 1250.5)).toEqual({ amount: 250.5, type: 'income' })
  })

  it('ยอดในแอปติดลบก็ยังคิดส่วนต่างถูก', () => {
    expect(planBalanceAdjustment(-300, 200)).toEqual({ amount: 500, type: 'income' })
  })

  it('ยอดตรงกันหรือต่างกันแค่เศษทศนิยมจากการคำนวณ ถือว่าไม่ต้องปรับ', () => {
    expect(planBalanceAdjustment(0.1 + 0.2, 0.3)).toEqual({ amount: 0, type: null })
  })

  it('ปัดส่วนต่างเหลือ 2 ตำแหน่งให้ตรงกับ numeric(12, 2)', () => {
    expect(roundBaht(10.005 - 0.001)).toBe(10)
    expect(planBalanceAdjustment(100.1, 50.05)).toEqual({ amount: 50.05, type: 'expense' })
  })
})
