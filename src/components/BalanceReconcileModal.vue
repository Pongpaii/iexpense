<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  planBalanceAdjustment,
  validateActualBalance,
} from '../schemas/balanceAdjustment.schema'
import { formatBaht } from '../utils/format'

const props = defineProps<{
  open: boolean
  /** ยอดคงเหลือทั้งหมดที่แอปคำนวณได้ตอนนี้ */
  recordedBalance: number
  busy: boolean
  readOnly: boolean
}>()

const emit = defineEmits<{
  close: []
  submit: [payload: { expectedBalance: number; actualBalance: number }]
}>()

const input = ref<HTMLInputElement | null>(null)
const rawValue = ref('')
const touched = ref(false)

/** ยอดที่ผู้ใช้เห็นตอนเปิดหน้าต่าง ส่งไปให้ composable เทียบกับเซิร์ฟเวอร์ */
const snapshotBalance = ref(0)

const parsedValue = computed(() => {
  const cleaned = rawValue.value.replace(/,/g, '').trim()
  return cleaned === '' ? Number.NaN : Number(cleaned)
})

const validation = computed(() => validateActualBalance(parsedValue.value))
const fieldError = computed(() =>
  touched.value && !validation.value.success ? validation.value.error : '',
)

const plan = computed(() =>
  validation.value.success && validation.value.value !== undefined
    ? planBalanceAdjustment(snapshotBalance.value, validation.value.value)
    : null,
)

const close = () => {
  if (!props.busy) emit('close')
}

const submit = () => {
  touched.value = true
  if (props.readOnly || props.busy || !plan.value || validation.value.value === undefined) return
  if (!plan.value.type) {
    emit('close')
    return
  }
  emit('submit', {
    expectedBalance: snapshotBalance.value,
    actualBalance: validation.value.value,
  })
}

const handleKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape' && props.open) close()
}

watch(
  () => props.open,
  async (open) => {
    document.body.style.overflow = open ? 'hidden' : ''
    if (!open) return
    rawValue.value = ''
    touched.value = false
    snapshotBalance.value = props.recordedBalance
    await nextTick()
    input.value?.focus()
  },
  { immediate: true },
)

// ยอดเปลี่ยนระหว่างเปิดหน้าต่าง (เช่น ซิงก์เสร็จหรือ composable โหลดใหม่หลังเจอยอดไม่ตรง)
// ต้องอัปเดตตัวอย่างส่วนต่างให้ตรงกับยอดล่าสุด ไม่งั้นผู้ใช้จะยืนยันตัวเลขเก่า
watch(
  () => props.recordedBalance,
  (balance) => {
    if (props.open) snapshotBalance.value = balance
  },
)

onMounted(() => window.addEventListener('keydown', handleKeydown))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
  document.body.style.overflow = ''
})
</script>

<template>
  <Teleport to="body">
    <Transition name="reconcile-modal">
      <div v-if="open" class="reconcile-backdrop" @mousedown.self="close">
        <section
          class="reconcile-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reconcile-dialog-title"
          tabindex="-1"
        >
          <header class="reconcile-header">
            <div>
              <span>ปรับยอด</span>
              <h2 id="reconcile-dialog-title">ยอดไม่ตรงกับเงินจริง?</h2>
            </div>
            <button type="button" aria-label="ปิดหน้าต่างปรับยอด" :disabled="busy" @click="close">
              ×
            </button>
          </header>

          <form class="reconcile-body" novalidate @submit.prevent="submit">
            <p class="reconcile-intro">
              ถ้าช่วงที่ผ่านมาจดไม่ครบ ให้กรอกเงินที่มีอยู่จริงตอนนี้ ระบบจะบันทึกส่วนต่างเป็นรายการ
              “ปรับยอด” หนึ่งรายการ โดยไม่นับเป็นการใช้จ่ายในหมวดใด งบรายวัน หรือ streak
            </p>

            <section class="reconcile-current" aria-label="ยอดคงเหลือในแอป">
              <small>ยอดคงเหลือในแอปตอนนี้</small>
              <strong>{{ formatBaht(snapshotBalance) }}</strong>
            </section>

            <label class="reconcile-field">
              <span>เงินที่มีอยู่จริงตอนนี้ (บาท)</span>
              <input
                ref="input"
                v-model="rawValue"
                type="text"
                inputmode="decimal"
                autocomplete="off"
                placeholder="เช่น 3,800"
                :disabled="busy || readOnly"
                :aria-invalid="fieldError ? 'true' : 'false'"
                aria-describedby="reconcile-field-error"
                @blur="touched = true"
              />
              <small
                v-if="fieldError"
                id="reconcile-field-error"
                class="field-error"
                role="alert"
              >
                {{ fieldError }}
              </small>
            </label>

            <section
              v-if="plan"
              class="reconcile-preview"
              :class="plan.type ? `reconcile-preview--${plan.type}` : 'reconcile-preview--even'"
              aria-label="ส่วนต่างที่จะบันทึก"
              aria-live="polite"
            >
              <template v-if="plan.type === 'expense'">
                <strong>จะบันทึกรายจ่ายที่จำไม่ได้ {{ formatBaht(plan.amount) }}</strong>
                <small>เงินจริงน้อยกว่าในแอป แปลว่ามีรายจ่ายที่ยังไม่ได้จด</small>
              </template>
              <template v-else-if="plan.type === 'income'">
                <strong>จะบันทึกเงินที่มีเพิ่ม {{ formatBaht(plan.amount) }}</strong>
                <small>เงินจริงมากกว่าในแอป แปลว่ามีรายรับที่ยังไม่ได้จด</small>
              </template>
              <template v-else>
                <strong>ยอดตรงกันอยู่แล้ว</strong>
                <small>ไม่ต้องปรับอะไร</small>
              </template>
            </section>

            <p v-if="readOnly" class="reconcile-note" role="status">
              โหมดดูตัวอย่างปรับยอดไม่ได้ เข้าสู่ระบบเพื่อใช้ฟีเจอร์นี้
            </p>
            <p v-else class="reconcile-note">ปรับผิดก็ลบรายการ “ปรับยอด” ได้ และกดเลิกทำได้ทันที</p>

            <div class="reconcile-actions">
              <button type="button" class="reconcile-cancel" :disabled="busy" @click="close">
                ยกเลิก
              </button>
              <button
                type="submit"
                class="reconcile-submit"
                :disabled="busy || readOnly || !plan"
              >
                <span v-if="busy" class="spinner" aria-hidden="true"></span>
                {{ busy ? 'กำลังปรับยอด' : plan && !plan.type ? 'ปิด' : 'ยืนยันปรับยอด' }}
              </button>
            </div>
          </form>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.reconcile-backdrop {
  position: fixed;
  z-index: 110;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(10, 28, 21, 0.62);
  backdrop-filter: blur(6px);
}

.reconcile-dialog {
  width: min(440px, 100%);
  max-height: calc(100vh - 40px);
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.55);
  border-radius: 20px;
  outline: none;
  background: #f7f9f6;
  box-shadow: 0 30px 90px rgba(7, 28, 19, 0.34);
}

.reconcile-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
  padding: 18px 20px;
  color: white;
  background: var(--green);
}

.reconcile-header span {
  color: var(--lime);
  font-size: 0.57rem;
  font-weight: 800;
  letter-spacing: 0.13em;
}

.reconcile-header h2 {
  margin: 2px 0 0;
  font-family: 'Noto Sans Thai', sans-serif;
  font-size: 1rem;
}

.reconcile-header button {
  display: grid;
  width: 34px;
  height: 34px;
  flex: 0 0 34px;
  place-items: center;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 9px;
  color: white;
  background: rgba(255, 255, 255, 0.08);
  font-size: 1.15rem;
}

.reconcile-body {
  display: grid;
  max-height: calc(100vh - 116px);
  overflow-y: auto;
  gap: 12px;
  padding: 16px 18px 18px;
  font-family: 'Noto Sans Thai', sans-serif;
}

.reconcile-intro,
.reconcile-note {
  margin: 0;
  color: #62736a;
  font-size: 0.64rem;
  line-height: 1.6;
}

.reconcile-current {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  padding: 11px 13px;
  border: 1px solid #dce4de;
  border-radius: 12px;
  background: #fff;
}

.reconcile-current small {
  color: #71877d;
  font-size: 0.62rem;
  font-weight: 700;
}

.reconcile-current strong {
  color: var(--ink);
  font-size: 0.95rem;
}

.reconcile-field {
  display: grid;
  gap: 6px;
}

.reconcile-field span {
  color: var(--ink);
  font-size: 0.66rem;
  font-weight: 700;
}

.reconcile-field input {
  min-height: 44px;
  padding: 9px 12px;
  border: 1px solid #cfdbd3;
  border-radius: 10px;
  color: var(--ink);
  background: #fff;
  font-family: inherit;
  font-size: 0.9rem;
}

.reconcile-field input:focus-visible {
  outline: 3px solid rgba(47, 129, 92, 0.3);
  outline-offset: 1px;
}

.reconcile-field input[aria-invalid='true'] {
  border-color: var(--alert);
}

.field-error {
  color: var(--alert-text);
  font-size: 0.6rem;
  font-weight: 700;
}

.reconcile-preview {
  display: grid;
  gap: 3px;
  padding: 11px 13px;
  border: 1px solid;
  border-radius: 12px;
}

.reconcile-preview strong {
  font-size: 0.74rem;
}

.reconcile-preview small {
  font-size: 0.6rem;
  opacity: 0.85;
}

.reconcile-preview--expense {
  border-color: var(--alert-line);
  color: var(--alert-ink);
  background: var(--alert-tint);
}

.reconcile-preview--income {
  border-color: var(--cheer-line);
  color: var(--cheer-ink);
  background: var(--cheer-tint);
}

.reconcile-preview--even {
  border-color: var(--watch-line);
  color: var(--watch-ink);
  background: var(--watch-tint);
}

.reconcile-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.reconcile-actions button {
  display: inline-flex;
  min-height: 40px;
  align-items: center;
  gap: 6px;
  padding: 8px 15px;
  border-radius: 10px;
  font-family: inherit;
  font-size: 0.68rem;
  font-weight: 700;
  cursor: pointer;
}

.reconcile-cancel {
  border: 1px solid #cfdbd3;
  color: #426454;
  background: #fff;
}

.reconcile-submit {
  border: 0;
  color: #fff;
  background: #2f815c;
}

.reconcile-actions button:disabled {
  opacity: 0.55;
  cursor: default;
}

.reconcile-modal-enter-active,
.reconcile-modal-leave-active {
  transition: opacity 0.2s ease;
}

.reconcile-modal-enter-from,
.reconcile-modal-leave-to {
  opacity: 0;
}

@media (max-width: 580px) {
  .reconcile-backdrop {
    align-items: end;
    padding: 0;
  }

  .reconcile-dialog {
    width: 100%;
    max-height: 94vh;
    border-radius: 20px 20px 0 0;
  }

  .reconcile-actions button {
    flex: 1;
    justify-content: center;
  }
}

@media (prefers-reduced-motion: reduce) {
  .reconcile-modal-enter-active,
  .reconcile-modal-leave-active {
    transition: none;
  }
}
</style>
