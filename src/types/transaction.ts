export type TransactionType = 'income' | 'expense'

export const transactionCategories = [
  { value: 'อาหาร', emoji: '🍜' },
  { value: 'การเดินทาง', emoji: '🚗' },
  { value: 'เครื่องดื่ม', emoji: '🥤' },
  { value: 'ช้อปปิ้ง', emoji: '🛍️' },
  { value: 'ท่องเที่ยว', emoji: '✈️' },
  { value: 'ที่พัก', emoji: '🏠' },
  { value: 'บิลและบริการ', emoji: '🧾' },
  { value: 'สุขภาพ', emoji: '💊' },
  { value: 'การศึกษา', emoji: '📚' },
  { value: 'เงินเดือน', emoji: '💰' },
] as const

/** true เฉพาะหมวดที่ผู้ใช้เลือกเองได้ในฟอร์ม (ไม่รวมหมวดปรับยอดที่ระบบสร้าง) */
export const isTransactionCategory = (value: unknown): value is TransactionCategory =>
  typeof value === 'string' && transactionCategories.some((option) => option.value === value)

/**
 * หมวดพิเศษของรายการ "ปรับยอดให้ตรงกับเงินจริง"
 *
 * ทำไมไม่อยู่ใน transactionCategories: ผู้ใช้ไม่ควรเลือกหมวดนี้เองจากฟอร์ม
 * และรายการนี้ไม่ได้บอกพฤติกรรมการใช้จ่าย มันแค่ชดเชยส่วนที่จดตกหล่น
 * จึงนับในยอดคงเหลือ/ยอดรวม แต่ต้องไม่ไปปนในสัดส่วนหมวด งบ เพดานรายวัน
 * ค่าเฉลี่ยที่ใช้คาดการณ์ streak และ achievement
 */
export const BALANCE_ADJUSTMENT_CATEGORY = 'ปรับยอด' as const
export const BALANCE_ADJUSTMENT_EMOJI = '⚖️'

export type TransactionCategory =
  | (typeof transactionCategories)[number]['value']
  | typeof BALANCE_ADJUSTMENT_CATEGORY

export const isBalanceAdjustment = (transaction: { category?: string | null }) =>
  transaction.category === BALANCE_ADJUSTMENT_CATEGORY

/** ตัดรายการปรับยอดออก ใช้กับมุมมองที่สะท้อนพฤติกรรมการใช้จ่าย */
export const withoutBalanceAdjustments = <T extends { category?: string | null }>(
  transactions: readonly T[],
): T[] => transactions.filter((transaction) => !isBalanceAdjustment(transaction))

/**
 * หมวดที่ต้องขึ้นก่อนเสมอในทุกมุมมองที่เกี่ยวกับงบ
 *
 * ทำไม: อาหารกับการเดินทางเกิดทุกวันและเป็นสองหมวดที่ผู้ใช้ "ลดวันนี้ได้จริง"
 * ส่วนก้อนใหญ่อย่างค่าที่พักหรือบิลจ่ายเดือนละครั้ง เห็นก่อนก็ทำอะไรไม่ได้ในวันนี้
 * จึงต้องให้สองหมวดนี้อยู่หัวลิสต์ ไม่ปล่อยให้ตัวเลขก้อนใหญ่ดันมันตกไปท้ายตาราง
 */
export const priorityCategories = ['อาหาร', 'การเดินทาง'] as const

export type PriorityCategory = (typeof priorityCategories)[number]

export const isPriorityCategory = (
  category: TransactionCategory | null | undefined,
): category is PriorityCategory =>
  category != null && (priorityCategories as readonly string[]).includes(category)

/** ยิ่งเลขน้อยยิ่งขึ้นก่อน · หมวดนอกลิสต์ได้เลขท้ายสุดเท่ากันหมด */
export const categoryPriorityRank = (category: TransactionCategory | null | undefined) => {
  const index = (priorityCategories as readonly string[]).indexOf(category ?? '')
  return index === -1 ? priorityCategories.length : index
}

/**
 * comparator: อาหาร → การเดินทาง → ที่เหลือ
 * หมวดที่เหลือถือว่าเสมอกัน (คืน 0) ให้ตัวเรียกตัดสินลำดับต่อด้วยเกณฑ์ของตัวเอง
 */
export const compareCategoryPriority = (
  a: TransactionCategory | null | undefined,
  b: TransactionCategory | null | undefined,
) => categoryPriorityRank(a) - categoryPriorityRank(b)

export const getCategoryEmoji = (category: TransactionCategory | null | undefined) =>
  category === BALANCE_ADJUSTMENT_CATEGORY
    ? BALANCE_ADJUSTMENT_EMOJI
    : transactionCategories.find((option) => option.value === category)?.emoji ?? '🏷️'

export interface Transaction {
  id: number
  user_id: string
  description: string
  amount: number
  type: TransactionType
  category: TransactionCategory | null
  transaction_date: string
  created_at: string
  idempotency_key?: string | null
  deleted_at?: string | null
  client_timezone?: string | null
}

export type TransactionInput = Pick<
  Transaction,
  'description' | 'amount' | 'type' | 'category' | 'transaction_date'
> & { client_timezone?: string | null }
