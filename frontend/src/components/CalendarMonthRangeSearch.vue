<template>
  <div class="month-tools">
    <DateRangeBar :start="formattedStartMonth" :end="formattedEndMonth" unit="月份"
      @start="openStartPicker" @end="openEndPicker" @apply="emitSearch"/>
    <div class="steps">
      <button :disabled="startMonth <= '2020-01'" @click="shift(-1)">‹ 前一月</button>
      <button @click="goToday">回到本月</button>
      <button :disabled="endMonth >= dayjs(pickerMaxDate).format('YYYY-MM')" @click="shift(1)">后一月 ›</button>
    </div>
  </div>
  <van-popup teleport="body" v-model:show="showStartPicker" position="bottom" round>
    <van-date-picker
      :model-value="selectedStartMonth"
      type="year-month"
      title="选择开始月份"
      :min-date="pickerMinDate"
      :max-date="pickerMaxDate"
      :columns-type="['year', 'month']"
      @confirm="onStartMonthConfirm"
      @cancel="showStartPicker = false"
    />
  </van-popup>

  <van-popup teleport="body" v-model:show="showEndPicker" position="bottom" round>
    <van-date-picker
      :model-value="selectedEndMonth"
      type="year-month"
      title="选择结束月份"
      :min-date="pickerMinDate"
      :max-date="pickerMaxDate"
      :columns-type="['year', 'month']"
      @confirm="onEndMonthConfirm"
      @cancel="showEndPicker = false"
    />
  </van-popup>
</template>

<script setup lang="ts">
import DateRangeBar from '@/components/DateRangeBar.vue'
import dayjs from '@/utils/dayjs'

const props = defineProps<{
  startMonth: string
  endMonth: string
}>()

const emit = defineEmits<{
  (e: 'search', payload: { startMonth: string; endMonth: string }): void
}>()

const showStartPicker = ref(false)
const showEndPicker = ref(false)

const selectedStartMonth = ref<string[]>([])
const selectedEndMonth = ref<string[]>([])

function shift(step:number) {
  const move = (month:string) => dayjs(month+'-01').add(step, 'month').format('YYYY-MM')
  emit('search', { startMonth:move(props.startMonth), endMonth:move(props.endMonth) })
}
function goToday() {
  const month = dayjs().format('YYYY-MM')
  selectedStartMonth.value = month.split('-')
  selectedEndMonth.value = month.split('-')
  emit('search', { startMonth:month, endMonth:month })
}

const snapshotSelectedMonths = () => {
  return {
    start: [...selectedStartMonth.value],
    end: [...selectedEndMonth.value]
  }
}

const restoreSelectedMonths = (snapshot: { start: string[]; end: string[] }) => {
  selectedStartMonth.value = [...snapshot.start]
  selectedEndMonth.value = [...snapshot.end]
}

const pickerMinDate = new Date(2020, 0, 1)
const pickerMaxDate = new Date(dayjs().add(5, 'year').year(), 11, 31)

const formattedStartMonth = computed(() => {
  if (selectedStartMonth.value.length !== 2) return ''
  const [year, month] = selectedStartMonth.value
  return `${year}年${month}月`
})

const formattedEndMonth = computed(() => {
  if (selectedEndMonth.value.length !== 2) return ''
  const [year, month] = selectedEndMonth.value
  return `${year}年${month}月`
})

const syncFromProps = () => {
  const start = dayjs(`${props.startMonth}-01`)
  const end = dayjs(`${props.endMonth}-01`)

  if (!start.isValid() || !end.isValid()) {
    return
  }

  selectedStartMonth.value = [
    start.year().toString(),
    (start.month() + 1).toString().padStart(2, '0')
  ]

  selectedEndMonth.value = [
    end.year().toString(),
    (end.month() + 1).toString().padStart(2, '0')
  ]
}

watch(
  () => [props.startMonth, props.endMonth],
  () => {
    // 只在父组件“查询成功并更新 props”后同步，避免用户在选择过程中被旧值反复覆盖
    syncFromProps()
  }
)

const monthSpanInclusive = (start: dayjs.Dayjs, end: dayjs.Dayjs) => {
  return end.startOf('month').diff(start.startOf('month'), 'month') + 1
}

const normalizeMonths = () => {
  if (selectedStartMonth.value.length !== 2 || selectedEndMonth.value.length !== 2) {
    showToast('请选择完整的月份范围')
    return null
  }

  let start = dayjs(`${selectedStartMonth.value[0]}-${selectedStartMonth.value[1]}-01`).startOf('month')
  let end = dayjs(`${selectedEndMonth.value[0]}-${selectedEndMonth.value[1]}-01`).startOf('month')

  if (!start.isValid() || !end.isValid()) {
    showToast('请选择有效的月份范围')
    return null
  }

  if (end.isBefore(start, 'month')) {
    const tmp = start
    start = end
    end = tmp
  }

  if (monthSpanInclusive(start, end) > 3) {
    showToast('一次最多查询三个月')
    return null
  }

  return {
    startMonth: start.format('YYYY-MM'),
    endMonth: end.format('YYYY-MM')
  }
}

const openStartPicker = () => {
  showStartPicker.value = true
}

const openEndPicker = () => {
  showEndPicker.value = true
}

const onStartMonthConfirm = ({ selectedValues }: { selectedValues: string[] }) => {
  selectedStartMonth.value = selectedValues
  showStartPicker.value = false
}

const onEndMonthConfirm = ({ selectedValues }: { selectedValues: string[] }) => {
  selectedEndMonth.value = selectedValues
  showEndPicker.value = false
}

const emitSearch = () => {
  const snapshot = snapshotSelectedMonths()
  const normalized = normalizeMonths()
  if (!normalized) {
    restoreSelectedMonths(snapshot)
    return
  }

  selectedStartMonth.value = normalized.startMonth.split('-')
  selectedEndMonth.value = normalized.endMonth.split('-')
  emit('search', normalized)
}

onMounted(() => {
  syncFromProps()
})
</script>

<style scoped>
.month-tools {padding:10px 10px 0;border-radius:18px;background:white;margin-bottom:18px}
.steps {display:flex;justify-content:space-between;gap:4px}
.steps button {color:#326655;font-size:13px;min-height:42px;padding:0 8px}
.steps button:disabled {opacity:.4}
</style>
