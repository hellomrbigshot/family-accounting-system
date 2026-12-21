<template>
  <div class="analysis">
    <div class="headline">
      <small>{{ report.range }}</small>
      <h2>¥{{ report.total }}</h2>
      <p>{{ report.count }} 笔 · {{ report.insight }}</p>
    </div>
    <nav aria-label="分组方式">
      <button v-for="option in groups" :key="option.id" :aria-pressed="query.group===option.id"
        @click="emit('query',{ ...query,group:option.id })">{{ option.name }}</button>
      <button :aria-pressed="query.regular" @click="emit('query',{ ...query,regular:!query.regular })">仅日常</button>
    </nav>
    <small v-if="report.rows.length">点选一行查看明细 · 仅显示有支出的分组</small>
    <router-link v-for="row in report.rows" :key="row.key" :to="row.detail" class="bucket">
      <span>{{ row.label }}</span>
      <div><i :style="{width:row.width+'%'}"></i></div>
      <b>¥{{ row.value }}</b><van-icon name="arrow"/>
    </router-link>
  </div>
</template>
<script setup lang="ts">
import type { Query, Group, summarize } from '@/api/insights'
defineProps<{ query: Query; report: Awaited<ReturnType<typeof summarize>> }>()
const emit = defineEmits<{ (event:'query', q: Query):void }>()
const groups: {id: Group;name:string}[] = [
  {id:'category',name:'分类'}, {id:'month',name:'按月'}, {id:'day',name:'按天'}
]
</script>
<style scoped>
.analysis{background:white;border-radius:22px;padding:0 15px 14px;color:#244b41}
.headline{margin:0 -15px;background:linear-gradient(125deg,#163f38,#326756);color:white;border-radius:22px;padding:20px;overflow-wrap:anywhere}
h2{font-size:32px;font-weight:650;margin:6px 0}
small{font-size:12px;opacity:.8}
p{font-size:14px;line-height:1.7}
nav{display:flex;justify-content:space-between;padding:15px 0 8px;flex-wrap:wrap}
button{padding:7px 12px;border-radius:16px;font-size:13px}
button[aria-pressed=true]{background:var(--mint);font-weight:600}
.bucket{display:grid;grid-template-columns:minmax(56px,26%) 1fr auto 12px;gap:9px;align-items:center;min-height:47px;font-size:13px;color:inherit;overflow-wrap:anywhere}
.bucket div{background:#eef3ef;border-radius:10px}
.bucket div i{display:block;height:9px;background:#599681;border-radius:12px}
.bucket:first-of-type div i{background:var(--forest)}
</style>
