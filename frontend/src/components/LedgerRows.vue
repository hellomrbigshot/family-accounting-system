<template>
  <div class="ledger-rows">
    <div v-if="report.previous" class="period-links">
      <router-link :to="report.detail">本期明细 ›</router-link>
      <router-link :to="report.previous">基期明细 ›</router-link>
    </div>
    <div v-for="(row,index) in visible" :key="row.key" class="ledger-row">
      <router-link :to="row.detail" :class="compact ? 'bar' : 'bucket'">
        <span v-if="report.entries" class="num">{{ index + 1 }}</span>
        <span class="label">{{ row.label }}</span>
        <span class="track"><i :class="{less:report.comparing && row.delta < 0}" :style="{width:row.width+'%'}"/></span>
        <b>{{ row.value }} ›</b>
      </router-link>
      <div v-if="row.note" class="note">
        <span>{{ row.note }}</span>
        <router-link v-if="row.previous" :to="row.previous">基期 ›</router-link>
      </div>
    </div>
    <button v-if="report.rows.length > page" @click="expanded=!expanded">
      {{ expanded ? '收起' : '展开全部（'+report.rows.length+'）' }}
    </button>
  </div>
</template>
<script setup lang="ts">
import type { summarize } from '@/api/insights'
const props = defineProps<{ report:Awaited<ReturnType<typeof summarize>>, compact?:boolean }>()
const expanded = ref(false)
const page = computed(() => props.compact ? (props.report.entries ? 10 : 5) : 12)
const visible = computed(() => expanded.value ? props.report.rows : props.report.rows.slice(0,page.value))
watch(() => props.report, () => { expanded.value = false })
</script>
<style scoped>
.ledger-rows {margin-top:8px;font-size:14px}
.bar,.bucket,.note,.period-links {display:flex;align-items:center;gap:9px;color:var(--ink)}
.bar,.bucket {min-height:40px;padding:5px 0}
.bucket {min-height:46px}
.label {max-width:43%;min-width:20%;overflow-wrap:anywhere}
.track {flex:1;background:#edf3ef;border-radius:10px;overflow:hidden}
.track i {display:block;height:8px;background:#639586;border-radius:10px}
.ledger-row:first-child i {background:var(--forest)}
.track i.less {background:#63819d}
.num {font-variant-numeric:tabular-nums;color:var(--muted)}
b {color:var(--forest);font-variant-numeric:tabular-nums;overflow-wrap:anywhere;max-width:52%}
.note {font-size:12px;color:var(--muted);justify-content:space-between;padding-bottom:9px;border-bottom:1px solid #edf3ef}
.note a,button,.period-links a {color:var(--forest);padding:7px 0;white-space:nowrap}
.period-links a {background:var(--mint);border-radius:20px;padding:7px 13px;font-size:13px}
</style>
