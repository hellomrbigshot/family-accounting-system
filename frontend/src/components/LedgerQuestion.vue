<template>
  <form class="ledger-question" :data-update-busy="busy || !!text.trim()" @submit.prevent="ask">
    <span aria-hidden="true">✦</span>
    <input v-model="text" :disabled="busy" :placeholder="pending?'补充查询条件…':placeholder" aria-label="用自然语言查账" maxlength="500">
    <button :disabled="busy || !text.trim()">{{ busy ? '解析中' : '查账' }}</button>
  </form>
  <p v-if="message" role="status" class="ledger-message">{{ message }}
    <button v-if="pending" type="button" :disabled="busy" @click="cancel">放弃待补充问题</button>
  </p>
</template>
<script setup lang="ts">
import { QueryClarification, parseSearch, type Query } from '@/api/insights'
const props = defineProps<{ previous?: Query; placeholder: string }>()
const emit = defineEmits<{ (event: 'query', query: Query): void }>()
const text = ref('')
const busy = ref(false)
const message = ref('')
let sequence = 0
const pending=ref<string>()
function cancel() {
  pending.value=undefined
  message.value=''
  text.value=''
}
watch(() => props.previous, () => {
  pending.value=undefined
  sequence++
  busy.value = false
  message.value = ''
})
async function ask() {
  if (busy.value || !text.value.trim()) return
  const id = ++sequence
  busy.value = true
  if(!pending.value) message.value = ''
  try {
    const result = await parseSearch(text.value.trim(), props.previous,pending.value)
    if (id !== sequence) return
    // 父组件成功执行后会更新 previous。执行失败时保留可重试的引用。
    emit('query', result)
    text.value = ''
  } catch (e) {
    if (id === sequence && e instanceof QueryClarification) {
      pending.value=e.pending
      if(pending.value) text.value=''
    }
    if (id === sequence) message.value = e instanceof Error ? e.message : '查询失败，请稍后重试'
  } finally {
    if (id === sequence) busy.value = false
  }
}
</script>
<style scoped>
form{display:flex;align-items:center;gap:10px;padding:8px 9px 8px 16px;background:white;outline:1px solid #d6e1d9;border-radius:25px;margin:16px 0}
form:focus-within{outline:2px solid #438271}
span{color:var(--forest);font-size:20px}
input{font-size:16px;min-width:0;flex:1}
button{background:var(--forest);color:white;border-radius:22px;padding:9px 17px;font-size:14px}
p button{margin-left:8px;background:transparent;color:var(--forest);text-decoration:underline;padding:6px}
button:disabled{opacity:.65}
p{color:#954916;font-size:14px;padding-bottom:10px}
</style>
