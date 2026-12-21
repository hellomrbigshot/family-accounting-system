<template>
  <p v-if="busy" role="status">正在核对账本…</p>
  <p v-else-if="failed" role="alert">分析未完成，下方仅展示筛选明细。</p>
  <InsightChart v-else-if="report" :query="query" :report="report" @query="emit('query',$event)"/>
</template>
<script setup lang="ts">
import { summarize, type Query } from '@/api/insights'
import InsightChart from './InsightChart.vue'
const props = defineProps<{ query:Query }>()
const emit = defineEmits<{ (event:'query', q: Query):void }>()
const busy = ref(false)
const failed = ref(false)
const report = ref<Awaited<ReturnType<typeof summarize>>>()
watch(() => props.query, async (q,_,cleanup) => {
  let active = true
  cleanup(() => { active = false })
  busy.value = true
  failed.value = false
  try {
    const answer = await summarize(q)
    if (active) report.value = answer
  } catch {
    if (active) failed.value = true
  } finally {
    if (active) busy.value = false
  }
}, { immediate:true,deep:true })
</script>
