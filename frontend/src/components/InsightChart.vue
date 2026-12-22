<template>
  <div class="analysis">
    <div class="headline">
      <small>{{ report.range }}</small>
      <h2>{{ report.headline }}</h2>
      <p><template v-if="query.metric !== 'count' && !report.singlePeak">{{ report.count }} 笔 · </template>{{ report.insight }}</p>
    </div>
    <router-link v-if="query.plan && report.count && !report.comparing" :to="report.detail">查看全部匹配明细 ›</router-link>
    <nav aria-label="分组方式">
      <button v-for="option in groups" :key="option.id"
        :aria-pressed="!report.comparing && !report.entries && query.group===option.id"
        @click="regroup(option.id)">{{ option.name }}</button>
      <button :aria-pressed="query.regular" @click="emit('query',{ ...query,patch:{kind:'extra',value:query.regular?'all':'regular'},extraOnly:false, regular:!query.regular })">仅日常</button>
    </nav>
    <small v-if="report.rows.length">{{ report.comparing ? '点分类查看本期，点基期核对上期' : '点选一行查看明细 · 仅显示有支出的分组' }}</small>
    <LedgerRows :report="report"/>
  </div>
</template>
<script setup lang="ts">
import type { Query, Group, summarize } from '@/api/insights'
import LedgerRows from './LedgerRows.vue'
const props = defineProps<{ query: Query; report: Awaited<ReturnType<typeof summarize>> }>()
const emit = defineEmits<{ (event:'query', q: Query): void }>()
const groups: {id: Group;name:string}[] = [
  {id:'category',name:'分类'}, {id:'day',name:'日'}, {id:'week',name:'周'},
  {id:'month',name:'月'}, {id:'quarter',name:'季'}, {id:'year',name:'年'}
]
function regroup(group:Group) {
  emit('query',{ ...props.query,patch:{kind:'group',group},group,share:false,metric:'total',sort:'default',order:'desc',
    limit:undefined,compareStart:undefined,compareEnd:undefined })
}
</script>
<style scoped>
.analysis{background:white;border-radius:22px;padding:0 15px 14px;color:#244b41;margin-bottom:14px}
.headline{margin:0 -15px;background:linear-gradient(125deg,#163f38,#326756);color:white;border-radius:22px;padding:20px;overflow-wrap:anywhere}
h2{font-size:30px;font-weight:650;margin:6px 0}
small{font-size:12px;opacity:.8}
p{font-size:14px;line-height:1.7}
nav{display:flex;align-items:center;gap:3px;padding:15px 0 8px;flex-wrap:wrap}
button{padding:8px 10px;border-radius:16px;font-size:13px}
button[aria-pressed=true]{background:var(--mint);font-weight:600}
</style>
