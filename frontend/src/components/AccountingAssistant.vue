<template>
  <section class="assistant" data-testid="assistant"
    :data-update-busy="busy || !!input.trim() || settings || !!editing || receipts.some(r => !r.id)">
    <header class="mast">
      <span class="spark" aria-hidden="true">✦</span>
      <strong>家庭助手</strong>
      <button @click="settings = !settings" :aria-expanded="settings"><van-icon name="setting-o" /> 记账偏好</button>
    </header>
    <div v-if="settings" class="panel preferences">
      <label>分类习惯 · 保存在本机，提问时发送给 DeepSeek
        <input v-model="draft" maxlength="250" placeholder="例如，咖啡都记为餐饮">
      </label>
      <div v-if="suggestions.length">
        <small>根据本月重复消费推荐，点选后保存生效</small>
        <button v-for="rule in suggestions" :key="rule" :disabled="draft.length + rule.length >= 250"
          @click="draft = [draft,rule].filter(Boolean).join('，')">＋ {{ rule }}</button>
      </div>
      <button class="primary" :disabled="!key" @click="remember(draft)">保存偏好</button>
      <button :disabled="!key" @click="remember('')">清除</button>
    </div>

    <slot name="overview" />
    <div class="brief">
      <b>✦ 消费速览</b>
      <p>{{ insight }}</p>
      <small v-if="weekly">{{ weekly }}</small>
      <div v-if="!turns.length" class="actions prompts">
        <button :disabled="busy" @click="quick('本月分类')">本月分类</button>
        <button :disabled="busy" @click="quick('半年趋势')">半年趋势</button>
        <button :disabled="busy" @click="quick('今日开销')">今日开销</button>
      </div>
    </div>
    <div v-if="turns.length || processing" class="thread" aria-live="polite">
      <header><b>本次对话</b>
        <button v-if="pending" :disabled="busy" @click="pending=undefined">放弃待补充问题</button><button :disabled="busy" @click="endChat">结束</button></header>
      <article v-for="turn in turns" :key="turn.id">
        <p class="question">{{ turn.text }}</p>
        <div v-if="turn.report" class="panel result">
          <small>{{ turn.report.range }}</small>
          <h3 v-if="turn.report.advanced">{{ turn.report.headline }}</h3>
          <h3 v-else>{{ turn.report.count }} 笔 · ¥{{ turn.report.total }}</h3>
          <p>{{ turn.report.insight }}</p>
          <router-link v-if="turn.report.count && !turn.report.comparing" class="amount-detail" :to="turn.report.detail">
            {{ turn.report.entries ? '查看入选的 '+turn.report.count+' 笔' : '查看全部匹配明细' }} ›
          </router-link>
          <LedgerRows compact :report="turn.report"/>
          <div v-if="turn.id === active && previous" class="actions">
            <button v-for="filter in removable" :key="filter.key" :disabled="busy"
              @click="refine('清除'+filter.label+'限制', {patch:{kind:'remove',value:filter.key}})">清除{{ filter.label }} ×</button>
            <button :disabled="busy" @click="refine('按天看趋势', { group:'day', share:false, metric:'total', order:'desc', limit:undefined, sort:'default', compareStart:undefined, compareEnd:undefined })">按天看趋势</button>
            <button v-if="!previous.regular && !previous.extraOnly" :disabled="busy"
              @click="refine('排除额外支出', { regular: true })">排除额外支出</button>
            <button v-else :disabled="busy" @click="refine('包含日常和额外支出', { regular: false, extraOnly: false })">包含全部支出类型</button>
          </div>
        </div>
        <p v-if="turn.notice" class="panel">{{ turn.notice }}</p>
        <div v-for="r in receipts.filter(entry => entry.turn === turn.id)" :key="r.key" class="receipt panel">
          <div class="line">
            <span><b :class="{pending:!r.id}">{{ r.id ? '已记' : r.reason }}</b> · {{ r.item.date.slice(5) }} {{ name(r.item.category) }} {{ r.item.description }}{{ r.item.isExtra ? '（额外）' : '' }}</span>
            <strong>¥{{ formatNumberWithSeparator(r.item.amount) }}</strong>
          </div>
          <form v-if="editing?.key === r.key" class="amount-editor" @submit.prevent="run(() => edit(r))">
            <span>¥</span>
            <input v-model="editing.value" aria-label="修改金额" inputmode="decimal" :disabled="busy" />
            <button type="button" :disabled="busy" @click="stopEdit()">取消</button>
            <button class="primary" :disabled="busy">保存</button>
          </form>
          <div v-else class="actions receipt-actions">
            <button v-if="!r.id" class="confirm" :disabled="busy" @click="save(r)">确认记入</button>
            <button :disabled="busy" @click="beginEdit(r)">改金额</button>
            <button :disabled="busy" @click="remove(r)">{{ r.id ? '撤销' : '忽略' }}</button>
          </div>
        </div>
      </article>
      <p v-if="processing" class="brief">✦ 正在处理…</p>
      <div ref="bottom"></div>
    </div>
    <Teleport v-if="mounted" to="#home-composer">
      <div class="dock" data-testid="assistant-dock">
        <div v-if="tools" class="actions tools">
          <button @click="tools=false; emit('manual')"><van-icon name="edit" /> 手动记账</button>
          <slot name="voice" />
        </div>
        <small v-if="input.trim() || mic.isRecording.value" role="status">小额支出自动记入，可撤销 · 大额和疑似重复需确认</small>
        <form @submit.prevent="send()">
          <button type="button" data-testid="assistant-tools" :aria-expanded="tools" aria-label="更多记账方式"
            :disabled="busy" @click="tools=!tools"><van-icon :name="tools?'cross':'plus'" /></button>
          <input v-model="input" maxlength="500" aria-label="向家庭助手提问" :disabled="busy"
            @focus="tools=false" :placeholder="mic.isRecording.value ? (mic.remaining.value <= 5 ? '剩余 ' + mic.remaining.value + ' 秒' : '正在聆听，最长 30 秒') : busy ? '正在处理…' : pending ? '补充查询条件…' : previous ? '继续追问这份分析…' : '记一笔，或查账'">
          <button v-if="mic.isRecording.value" type="button" @click="mic.cancel()">取消</button>
          <button v-if="!input.trim() || mic.isRecording.value" type="button" class="primary" :disabled="processing" @click="record()">
            <van-icon name="audio" /> {{ mic.isRecording.value ? '结束发送' : '语音' }}
          </button>
          <button v-else class="primary" :disabled="busy">发送</button>
        </form>

      </div>
    </Teleport>
  </section>
</template>

<script setup lang="ts">
import LedgerRows from './LedgerRows.vue'
import { queryFields, summarize, type Query } from '@/api/insights'
import { formatNumberWithSeparator } from '@/utils/format'
import axios from '@/utils/axios'
import { expenseApi, type ExpenseData } from '@/api/expense'
import { useAuthStore } from '@/stores/auth'
import { useExpenseStore } from '@/stores/expense'
import { useCategoryStore } from '@/stores/category'
import { clearAmounts } from '@/utils/assistantAmount'
import { useAssistantSession } from '@/composables/useAssistantSession'
import { useVoiceRecorder } from '@/composables/useVoiceRecorder'

type Item = Omit<ExpenseData, 'createdAt' | 'id'>
type Receipt = { requestId: string; uncertain?: boolean; turn: number; key: number; item: Item; id?: string; reason: string }

const props = defineProps<{ budget?: number }>()
const emit = defineEmits<{ (event: 'changed' | 'manual'): void }>()
const auth = useAuthStore()
const expenses = useExpenseStore()
const categories = useCategoryStore()
const session = useAssistantSession()
const mic = useVoiceRecorder(() => void record(true))
const processing = ref(false)
const busy = computed(() => processing.value || mic.isRecording.value)
const input = ref('')
type Turn = { id: number; text: string; notice?: string; report?: Awaited<ReturnType<typeof summarize>> }
const tools = ref(false)
const mounted = ref(false)
onMounted(() => { mounted.value = true })
onBeforeUnmount(() => { mounted.value = false })
const bottom = ref<HTMLElement>()
const turns = ref<Turn[]>([])
const active = ref(0)
let receiptKey = 0
function reveal() {
  nextTick(() => {
    const last = bottom.value?.parentElement?.querySelector('article:last-of-type')
    last?.scrollIntoView({ block: 'center' })
  })
}
function endChat() {
  if (receipts.value.length && !window.confirm('结束后将清除本次对话和回执，已记账单保留。确定结束？')) return
  stopEdit()
  pending.value=undefined
  turns.value = []
  receipts.value = []
  previous.value = undefined
}
const settings = ref(false)
const draft = ref('')
const key = computed(() => auth.user?.roomNumber ? 'assistant-pref-' + auth.user.roomNumber : '')
watch(key, k => { draft.value = k ? localStorage.getItem(k) || '' : '' }, { immediate: true })
function remember(value: string) {
  if (!key.value) return
  if (value.trim()) localStorage.setItem(key.value, value.trim())
  else localStorage.removeItem(key.value)
  draft.value = value.trim()
  settings.value = false
  showToast(value ? '已保存偏好' : '已清除偏好')
}
const receipts = ref<Receipt[]>([])
const previous = ref<Query>()
const pending=ref<string>()

const available = computed(() => categories.availableCategories.filter(c => c.type === 'expense'))
const name = (id: string) => categories.categories.find(c => c.id === id)?.name || '未分类'
const suggestions = computed(() => {
  const history = new Map<string, string[]>()
  for (const entry of expenses.monthlyExpenses) {
    const label = entry.description?.trim()
    if (!label || label.length > 18 || draft.value.includes(label)) continue
    const ids = history.get(label) || []
    ids.push(entry.category)
    history.set(label, ids)
  }
  return [...history].filter(([,ids]) => ids.length >= 2 && new Set(ids).size === 1 &&
    available.value.some(c => c.id === ids[0]))
    .sort((a,b) => b[1].length - a[1].length).slice(0,3)
    .map(([label,ids]) => label + '记为' + name(ids[0]))
})
const cents = (v: number) => Math.round(v * 100)
const money = (n: number) => formatNumberWithSeparator(n / 100)
const insight = computed(() => {
  const list = expenses.monthlyExpenses.filter(e => !e.isExtra)
  if (!list.length) return '本月还没有日常支出，试试说「午饭 28，打车 16」。'
  const top = [...list].sort((a,b) => b.amount-a.amount)[0]
  const used = list.reduce((n,e) => n+cents(e.amount),0)
  const risk = props.budget && used >= cents(props.budget)*0.8 ? ' · 预算已用 ' + Math.round(used/props.budget) + '%' : ''
  return '本月日常消费 ' + list.length + ' 笔，最大一笔为' + name(top.category) + ' ¥' + formatNumberWithSeparator(top.amount) + risk
})
const weekly = computed(() => {
  const today = dayjs().format('YYYY-MM-DD')
  const start = dayjs().subtract(6, 'day').format('YYYY-MM-DD')
  const rows = expenses.recentExpenses.filter(e => e.date.slice(0,10) >= start && e.date.slice(0,10) <= today)
  if (!rows.length) return ''
  const sum = (list: ExpenseData[]) => money(list.reduce((n,e) => n+cents(e.amount),0))
  return '今日 ¥' + sum(rows.filter(e => e.date.startsWith(today))) + ' · 近七天 ¥' + sum(rows) + '（含额外支出）'
})
async function query(q: Query) {
  const result = await summarize(q, session())
  session()
  pending.value=undefined
  previous.value = queryFields(q)
  return result
}
const removable = computed(() => {
  const where = previous.value?.plan?.where
  const terms = where && typeof where === 'object' && 'all' in where && Array.isArray(where.all) ? where.all : [where]
  return Object.entries({category:'分类',tag:'标签',memo:'备注',amount:'单笔金额'})
    .filter(([key]) => terms.some(t => t && key in t))
    .map(([key,label]) => ({key,label}))
})
function quick(text: '本月分类' | '半年趋势' | '今日开销') {
  return run(async () => {
    const today = dayjs(new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' }))
    const end = today.format('YYYY-MM-DD')
    const trend = text === '半年趋势'
    const start = text === '今日开销' ? end : today.subtract(trend ? 5 : 0, 'month').startOf('month').format('YYYY-MM-DD')
    const report = await query({ start, end, group:trend?'month':'category', category:'', keyword:'', regular:false })
    turns.value.push({ id: ++active.value, text, report })
    reveal()
  })
}
function refine(text: string, changes: Partial<Query>) {
  const current = previous.value
  if (!current) return
  return run(async () => {
    const patch = changes.patch ?? (current.plan ? changes.group ? {kind:'group',group:changes.group}
      : {kind:'extra',value:changes.regular?'regular':'all'} : undefined)
    const report = await query({ ...current, ...changes, patch })
    turns.value.push({ id: ++active.value, text, report })
    reveal()
  })
}
async function run(fn: () => Promise<void>) {
  if (busy.value) return
  processing.value = true
  try {
    session()
    await fn()
  } catch {
    if (mounted.value) showToast('操作未完成，请刷新并核对账本')
  } finally { processing.value = false }
}
async function create(r: Receipt) {
  try {
    const result = await expenseApi.create({ ...r.item, clientRequestId: r.requestId }, session())
    session()
    if (!result.expense?.id) throw Error()
    r.id = result.expense.id
    pending.value=undefined
    previous.value = undefined
  } catch {
    session()
    r.uncertain = true
    r.reason = '未确认成功，请先核对账本'
  }
}
const save = (r: Receipt) => run(async () => {
  if (r.id) return
  await create(r)
  emit('changed')
})
function remove(r: Receipt) {
  run(async () => {
    if (r.id) {
      await expenseApi.delete(r.id, session())
      session()
      pending.value=undefined
      previous.value = undefined
      emit('changed')
    }
    const turn = turns.value.find(t => t.id === r.turn)
    if (turn && !receipts.value.some(other => other !== r && other.turn === r.turn)) {
      turn.notice = r.id ? '已撤销' : '已忽略'
    }
    receipts.value.splice(receipts.value.indexOf(r), 1)
    showToast(r.id ? '已撤销' : '已忽略')
  })
}
const editing = ref<{ key: number; value: string; turn?: Turn }>()
function stopEdit(message = '已取消修改') {
  if (editing.value?.turn) editing.value.turn.notice = message
  editing.value = undefined
}
function beginEdit(r: Receipt, proposed = r.item.amount, turn?: Turn) {
  if (r.uncertain && !r.id) return showToast('请先核对账本或重试确认，再修改金额')
  stopEdit()
  editing.value = { key: r.key, value: String(proposed), turn }
  nextTick(() => {
    const field = document.querySelector<HTMLInputElement>('.amount-editor input')
    field?.focus()
    field?.select()
    field?.scrollIntoView({ block: 'nearest' })
  })
}
async function edit(r: Receipt) {
  if (editing.value?.key !== r.key) return
  const value = editing.value.value
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(value) || Number(value) <= 0) return void showToast('请输入有效金额')
  const item = { ...r.item, amount: Number(value) }
  if (r.id) {
    await expenseApi.update(r.id, item, session())
    session()
    pending.value=undefined
    previous.value = undefined
    emit('changed')
  }
  r.item = item
  stopEdit(item.description + ' 已改为 ¥' + value)
  showToast('已修改金额')
}
async function add(items: Item[], text: string, followUp: boolean, turn: Turn) {
  const dates = items.map(i => i.date).sort()
  if (dayjs(dates[dates.length - 1]).diff(dates[0], 'day') > 730) {
    turn.notice = '跨度超过两年，请分开记账'
    return
  }
  const list = await expenseApi.getList({ startDate: dates[0], endDate: dates[dates.length-1] + 'T23:59:59.999Z' }, session())
  session()
  if (!Array.isArray(list)) throw Error()
  const seen: Item[] = [...list]
  const high = items.reduce((sum,i) => sum + cents(i.amount),0) >= 100000
  const explicit = clearAmounts(text, items)
  for (const raw of items) {
    session()
    const category = available.value.find(c => c.name === raw.category)
    if (!category) throw Error()
    const item: Item = { category: category.id, date: raw.date, amount: raw.amount,
      description: raw.description, isExtra: raw.isExtra, tags: raw.tags }
    const duplicate = seen.some(e => e.date.slice(0,10) === item.date && e.amount === item.amount && e.category === item.category)
    seen.push(item)
    const reason = duplicate ? '疑似重复' : high ? '大额' : followUp || !explicit ||
      item.date > dayjs().format('YYYY-MM-DD') ? '请核对' : ''
    const requestId = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('')
    receipts.value.unshift({ requestId, item, reason, turn: turn.id, key: ++receiptKey })
    if (!reason) await create(receipts.value[0])
  }
  emit('changed')
}
function send(text = input.value.trim(), audio?: Blob, transcribeOnly = false) {
  return run(async () => {
    if (!audio && !text) return
    if (!available.value.length) return void showToast('请先启用支出分类')
    const context = { text, transcribeOnly, pending:pending.value, categories: available.value.map(c => c.name),
      preference: key.value && localStorage.getItem(key.value), previous: previous.value }
    const form = new FormData()
    if (audio) {
      form.append('audio', audio, 'assistant.wav')
      form.append('context', JSON.stringify(context))
    }
    const { data } = await axios.post('/voice/assistant', audio ? form : context, {
      ...session(), timeout: 60000, headers: audio ? { 'Content-Type': 'multipart/form-data' } : {}
    })
    session()
    if (transcribeOnly) {
      input.value = data.text
      showToast('录音已达 30 秒，请核对后发送')
      return
    }
    const followUp = Boolean(previous.value || pending.value)
    if (data.action !== 'query') pending.value=data.pending
    if (data.action === 'add' || data.action === 'correct') previous.value = undefined
    tools.value = false
    turns.value.push({ id: ++active.value, text: data.text })
    const turn = turns.value[turns.value.length - 1]
    reveal()
    if (data.action === 'query') turn.report = await query(data)
    else if (data.action === 'correct') {
      const matches = data.target ? receipts.value.filter(r => r.item.description.includes(data.target)) : receipts.value.slice(0, 1)
      if (matches.length === 1) {
        const receipt = matches[0]
        turn.notice = '请在「' + receipt.item.description + '」回执上确认金额'
        beginEdit(receipt, data.amount, turn)
      } else turn.notice = '无法唯一确定账单，请在对应回执上点「改金额」，或前往账本编辑。'
    }
    else if (data.action === 'add') await add(data.items, audio ? data.text : text, followUp, turn)
    else turn.notice = data.message
    if (data.action !== 'correct' || !editing.value) reveal()
    if (!audio && input.value.trim() === text) input.value = ''
  })
}
async function record(timedOut = false) {
  if (processing.value) return
  processing.value = true
  let audio: Blob
  try {
    if (!mic.isRecording.value) {
      tools.value = false
      return await mic.start()
    }
    timedOut ||= mic.atLimit()
    audio = await mic.stop()
  } catch {
    return showToast('请检查麦克风权限')
  } finally {
    processing.value = false
  }
  if (audio.size < 1000) return showToast('录音太短，请重试')
  await send('', audio, timedOut)
}
</script>

<style scoped>
.assistant,.dock {font-size:14px;line-height:1.6;color:var(--ink);overflow-wrap:anywhere}
header,.line,form,.actions {display:flex;align-items:center;gap:10px}
header,.line {justify-content:space-between}
.mast {margin:4px 0 18px}
.mast strong {font-size:20px;margin-right:auto}
.spark {background:var(--mint);border-radius:13px;width:36px;text-align:center;font-size:23px;color:var(--forest)}
button,.tools :deep(button) {font-size:13px;color:#346458;padding:7px 0;flex:none}
button:disabled {opacity:.5}
.brief {padding:17px 2px 4px;color:#384e47;border-bottom:0}
.brief b {color:var(--forest)}
.pending {color:#ae531e}
.brief p {margin:5px 0}
small {font-size:12px;color:var(--muted)}
.thread {padding-top:12px}
.question {margin:12px 0 10px auto;background:var(--forest);color:white;padding:10px 16px;width:fit-content;max-width:87%;border-radius:18px 18px 3px 18px}
.panel {background:white;padding:15px;border-radius:4px 19px 19px;margin-bottom:10px}
.panel h3 {font-size:23px;font-weight:650}
.panel button {margin-right:12px}
.line strong {font-size:20px;flex:none}
.receipt b:not(.pending) {color:#167355}
.actions {gap:7px;flex-wrap:wrap}
.actions button,.tools :deep(button) {border-radius:20px;background:var(--mint);color:var(--forest);border:0;padding:7px 13px;margin:0}
.panel .actions {margin-top:12px}
.amount-detail {display:inline-block;padding:8px 0;color:var(--forest);font-weight:600}
.dock {max-width:720px;margin:auto;padding:10px 18px 8px}
.prompts {margin-top:13px;gap:8px}
.receipt-actions {justify-content:flex-end}
.receipt-actions .confirm {background:var(--forest);color:#fff;margin-right:auto}
.receipt {border-radius:18px;padding:14px 16px}
.receipt+.receipt {margin-top:-5px}
.preferences {border-radius:18px}
.preferences input {display:block;background:var(--canvas);border-radius:11px;padding:10px;margin:10px 0}
.preferences button {min-height:38px}
.dock form {outline:1px solid #d9e0d9}
.dock form:focus-within {outline:2px solid #427967}
.dock input::placeholder {color:var(--muted)}
form {background:white;padding:8px;border-radius:25px;gap:6px}
.actions+form {margin-top:9px}
form button:first-child {font-size:20px;line-height:1;width:34px}
input {width:100%;min-width:0;font-size:16px;padding:6px 0;background:transparent}
.amount-editor {margin-top:10px;border-radius:14px}
.primary {background:var(--forest);color:white;padding:9px 14px;border-radius:22px;font-size:14px}
.dock small {display:block;text-align:center;font-size:11px;margin-bottom:6px}
.actions button,.tools :deep(button) {min-height:39px}
@media(max-width:359px){
  .prompts {display:grid;grid-template-columns:repeat(3,1fr);gap:5px}
  .prompts button {padding:6px 3px}
  .dock form {gap:2px;padding:6px}
  .dock .primary {padding:10px 11px}
  .dock input {font-size:16px}
}
</style>
