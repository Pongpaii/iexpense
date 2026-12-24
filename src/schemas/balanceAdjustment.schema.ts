import { z } from 'zod'
import { AMOUNT_MAX } from './transaction.schema'

/**
 * ยอดเงินที่ผู้ใช้มีอยู่จริง ใช้ตอน "ปรับยอดให้ตรงกับเงินจริง"
 *
 * ทำไมยอม 0 แต่ไม่ยอมติดลบ: คนที่ลืมจดมักเปิดกระเป๋า/แอปธนาคารดูแล้วกรอกตามนั้น
 * ซึ่งไม่ติดลบ และช่องติดลบบนคีย์บอร์ดมือถือพิมพ์ยากจนกรอกผิดง่าย
 * เพดานใช้ AMOUNT_MAX ตัวเดียวกับรายการปกติ เพราะส่วนต่างต้องบันทึกเป็นรายการได้จริง
 */
export const actualBalanceSchema = z
  .number({ error: 'กรุณากรอกยอดเงินที่มีอยู่จริง' })
  .refine(Number.isFinite, 'ยอดเงินไม่ถูกต้อง')
  .refine((value) => value >= 0, 'ยอดเงินต้องไม่ติดลบ')
  .refine((value) => value <= AMOUNT_MAX, 'ยอดเงินเกินขีดจำกัด')
  .refine(
    (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-9,
    'ยอดเงินมีทศนิยมได้ไม่เกิน 2 ตำแหน่ง',
  )

export interface ActualBalanceValidationResult {
  success: boolean
  value?: number
  error?: string
}

export const validateActualBalance = (input: unknown): ActualBalanceValidationResult => {
  const result = actualBalanceSchema.safeParse(input)
  if (result.success) return { success: true, value: result.data }
  return { success: false, error: result.error.issues[0]?.message ?? 'ยอดเงินไม่ถูกต้อง' }
}

/** ปัดให้เหลือ 2 ตำแหน่ง กันเศษทศนิยมจากการลบเลขทศนิยมใน JS เช่น 0.1 + 0.2 */
export const roundBaht = (value: number) => Math.round(value * 100) / 100

export interface BalanceAdjustmentPlan {
  /** ส่วนต่างที่จะบันทึก (บวกเสมอ) · 0 = ยอดตรงอยู่แล้ว */
  amount: number
  /** expense = เงินจริงน้อยกว่าในแอป (ใช้ไปโดยไม่ได้จด) · income = มีมากกว่าที่จด */
  type: 'income' | 'expense' | null
}

/** คิดส่วนต่างระหว่างยอดในแอปกับเงินจริง ฟังก์ชัน pure ให้ทั้ง UI และ composable ใช้ตัวเดียวกัน */
export const planBalanceAdjustment = (
  recordedBalance: number,
  actualBalance: number,
): BalanceAdjustmentPlan => {
  const difference = roundBaht(actualBalance - recordedBalance)
  if (difference === 0) return { amount: 0, type: null }
  return {
    amount: Math.abs(difference),
    type: difference > 0 ? 'income' : 'expense',
  }
}
