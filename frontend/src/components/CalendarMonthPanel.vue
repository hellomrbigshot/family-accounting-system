<template>
  <section class="space-y-2">
    <div class="px-1 flex items-center justify-between">
      <div class="text-base font-display font-bold text-gray-900">
        {{ monthStart.format('YYYY年MM月') }}
      </div>
      <div class="text-xs text-gray-600 font-medium">
        月合计 {{ formatAmount(monthTotal) }}
      </div>
    </div>

    <p v-if="peak" class="peak">✦ {{ peak[0].slice(5) }} 最高，{{ formatAmount(peak[1]) }}，占当月 {{ Math.round(peak[1] / monthTotal * 100) }}%</p>
    <p v-else class="peak empty-month">本月暂无支出</p>
    <div class="bg-white/90 rounded-2xl overflow-hidden calendar-panel pt-2">
      <van-calendar
        type="single"
        :poppable="false"
        :show-title="false"
        :show-confirm="false"
        :lazy-render="false"
        :readonly="false"
        :show-mark="false"
        :show-subtitle="false"
        :row-height="52"
        :min-date="minDate"
        :max-date="maxDate"
        :default-date="defaultDate"
        :formatter="formatDay"
        :safe-area-inset-bottom="false"
        @select="handleSelect"
      />
    </div>
  </section>
</template>

<script setup lang="ts">
import type { CalendarDayItem } from 'vant/es/calendar/types'
import dayjs from '@/utils/dayjs'
import { formatAmount } from '@/utils/format'

const props = defineProps<{
  monthStart: dayjs.Dayjs
  byDate: Record<string, number>
}>()

const emit = defineEmits<{
  (e: 'select-expense-date', payload: { date: string }): void
}>()

const minDate = computed(() => props.monthStart.startOf('month').toDate())
const maxDate = computed(() => props.monthStart.endOf('month').toDate())

const defaultDate = computed(() => {
  const today = dayjs()
  return props.monthStart.isSame(today, 'month')
    ? today.toDate()
    : props.monthStart.startOf('month').toDate()
})

const monthTotal = computed(() => {
  const start = props.monthStart.startOf('month')
  const end = props.monthStart.endOf('month')

  let sum = 0
  let cursor = start
  while (cursor.isSame(end, 'day') || cursor.isBefore(end, 'day')) {
    const key = cursor.format('YYYY-MM-DD')
    sum += props.byDate[key] || 0
    cursor = cursor.add(1, 'day')
  }

  return sum
})

const spendingDays = computed(() => Object.entries(props.byDate)
  .filter(([date,amount]) => date.startsWith(props.monthStart.format('YYYY-MM-')) && amount > 0)
  .sort((a,b) => b[1]-a[1]))
const peak = computed(() => spendingDays.value[0])
const formatDay = (day: CalendarDayItem) => {
  if (!day.date) {
    return day
  }

  const d = dayjs(day.date)
  if (d.isBefore(props.monthStart, 'month') || d.isAfter(props.monthStart, 'month')) {
    day.type = 'disabled'
    day.topInfo = ''
    day.bottomInfo = ''
    return day
  }

  const key = d.format('YYYY-MM-DD')
  const amount = props.byDate[key] || 0

  day.topInfo = ''
  day.bottomInfo = amount > 0 ? (amount >= 10000 ? (amount / 10000).toFixed(1) + '万' : '¥' + Number(amount.toFixed(2))) : ''
  if (amount && peak.value) {
    const high = spendingDays.value.length >= 3 && amount > 2 * monthTotal.value / spendingDays.value.length
    day.className = 'heat-' + Math.ceil(3 * amount / peak.value[1])
    if (high) day.topInfo = '偏高'
  }

  const isToday = d.isSame(dayjs(), 'day')
  if (isToday) {
    day.text = '今'
  }
  if (!isToday && day.type === 'selected') {
    day.type = ''
  }

  return day
}

const handleSelect = (value: Date | Date[]) => {
  if (Array.isArray(value)) {
    return
  }

  const d = dayjs(value)
  if (!d.isValid()) {
    return
  }

  if (!d.isSame(props.monthStart, 'month')) {
    return
  }

  const key = d.format('YYYY-MM-DD')
  const amount = props.byDate[key] || 0
  if (amount <= 0) {
    return
  }

  emit('select-expense-date', { date: key })
}
</script>

<style scoped>
.peak.empty-month {color:#6e7e75}
.peak {font-size:13px;color:#2a6354}
.calendar-panel :deep(.van-calendar__day) {border-radius:11px;box-sizing:border-box;border:2px solid transparent;background-clip:padding-box!important}
.calendar-panel :deep(.heat-1) {background:#eaf3ed}
.calendar-panel :deep(.heat-2) {background:#c3e0d0}
.calendar-panel :deep(.heat-3) {background:#7dbc9e}
.calendar-panel :deep(.van-calendar__top-info) {top:1px;font-size:9px;color:#653600;font-weight:600}
.calendar-panel :deep(.van-calendar__bottom-info) {font-size:10px;bottom:2px}
.calendar-panel :deep(.van-calendar__selected-day) {background:var(--forest);width:100%;border-radius:11px}

.calendar-panel :deep(.van-calendar__month-title) {
  display: none;
}
</style>
