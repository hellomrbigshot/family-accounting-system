<template>
  <div>
    <div class="ledger-page mx-auto px-4 pb-6 pt-2">
      <!-- 欢迎区域 -->
      <div class="mb-4">
        <PageHeader title="支出分析" :description="`今天是 ${currentDate}`" />
      </div>

      <LedgerQuestion :previous="applied" placeholder="例如，近半年餐饮趋势" @query="analyze" />
      <div class="analysis-prompts" aria-label="快捷分析">
        <button v-for="item in quick" :key="item.title" @click="custom=false;analyze(item.query)">{{ item.title }}</button>
      </div>
      <div class="ledger-tabs">
        <button v-for="p in periods" :key="p.months" :aria-pressed="!custom && applied.start === p.start && applied.end === today"
          @click="period(p.months)">{{ p.name }}</button>
        <button :aria-expanded="custom" @click="custom=!custom">自定义</button>
      </div>
      <div v-if="custom" class="date-range">
        <DateRangeBar :start="query.startDate" :end="query.endDate"
          @start="showStartDatePicker=true" @end="showEndDatePicker=true" @apply="handleSearch"/>
      </div>
      <van-skeleton v-if="loading" title :row="6" />
      <p v-else-if="failure" role="status">{{ failure }}</p>
      <div v-else-if="report && !report.count && !report.comparing && !applied.share" class="empty-report">
        <van-icon name="chart-trending-o" size="30"/>
        <h2>这段时间没有匹配的支出</h2>
        <small>{{ report.range }}</small>
        <div>
          <button v-if="applied.plan || applied.category || applied.regular || applied.keyword || applied.tagId || applied.extraOnly || applied.amountOperator || applied.ranges || applied.categories || applied.excludeCategories || applied.tagIds || applied.excludeTags || applied.excludeKeywords"
            @click="analyze({start:applied.start,end:applied.end,group:applied.group,category:'',regular:false,keyword:''})">清除筛选</button>
          <button v-else-if="applied.start !== periods[2].start" @click="period(12)">查看近一年</button>
          <button v-else @click="custom=true; showStartDatePicker=true">换个时间</button>
          <router-link to="/">去记一笔</router-link>
        </div>
      </div>
      <InsightChart v-else-if="report" :query="applied" :report="report" @query="analyze"/>
      <button class="classic" :aria-expanded="classic" @click="toggleClassic">同期全部支出（不含筛选） <van-icon :name="classic ? 'arrow-up' : 'arrow-down'"/></button>
      <template v-if="classic">
        <van-loading v-if="classicBusy"/>
        <template v-else>
          <p class="mb-4">时间段总支出 {{ formatAmount(totalAmount) }} · 额外支出 {{ formatAmount(extraAmount) }}</p>
          <trend-analysis :data="reportStore.data.trends" :loading="false" class="mb-6"/>
          <category-analysis :data="reportStore.data" :loading="false"/>
        </template>
      </template>
      <!-- 日期选择器 -->
      <van-popup teleport="body" v-model:show="showStartDatePicker" position="bottom" round>
        <van-date-picker
          :model-value="currentStartDate"
          title="选择开始日期"
          :min-date="minDate"
          :max-date="maxDate"
          @confirm="onStartDateConfirm"
          @cancel="showStartDatePicker = false"
        />
      </van-popup>

      <van-popup teleport="body" v-model:show="showEndDatePicker" position="bottom" round>
        <van-date-picker
          :model-value="currentEndDate"
          title="选择结束日期"
          :min-date="minDate"
          :max-date="maxDate"
          @confirm="onEndDateConfirm"
          @cancel="showEndDatePicker = false"
        />
      </van-popup>
    </div>
  </div>
</template>

<script setup lang="ts">
import DateRangeBar from '@/components/DateRangeBar.vue'
import TrendAnalysis from '@/components/TrendAnalysis.vue';
import CategoryAnalysis from '@/components/CategoryAnalysis.vue';
import PageHeader from '@/components/PageHeader.vue';
import { useReportStore } from '@/stores/report';
import { formatAmount } from '@/utils/format';
import LedgerQuestion from '@/components/LedgerQuestion.vue'
import InsightChart from '@/components/InsightChart.vue'
import { summarize, type Query } from '@/api/insights'
import { useCategoryStore } from '@/stores/category'
import dayjs from '@/utils/dayjs';

const reportStore = useReportStore();
const loading = ref(false);
const showStartDatePicker = ref(false);
const showEndDatePicker = ref(false);

// 当前日期
const currentDate = computed(() => {
  return dayjs().format('YYYY年MM月DD日');
});

const minDate = dayjs('2020-01-01').toDate();
const maxDate = dayjs().toDate();

const query = reactive({
  startDate: dayjs().subtract(1, 'month').format('YYYY-MM-DD'),
  endDate: dayjs().format('YYYY-MM-DD')
});

const today = dayjs().format('YYYY-MM-DD')
const periods = [1,6,12].map((months,i) => ({
  months, name:['本月','近半年','近一年'][i], start:dayjs().subtract(months-1,'month').startOf('month').format('YYYY-MM-DD')
}))
const quick = computed(() => {
  const base:Query = { start:periods[0].start,end:today,group:'category',category:'',keyword:'',regular:false }
  const last = dayjs(today).subtract(1,'month')
  const items: {title:string,query:Query}[] = [
    {title:'本月比上月',query:{...base,compareStart:last.startOf('month').format('YYYY-MM-DD'),
      compareEnd:(dayjs(today).date() === dayjs(today).daysInMonth() ? last.endOf('month') : last).format('YYYY-MM-DD')}},
    {title:'单笔前十',query:{...base,metric:'entries',limit:10,order:'desc'}},
    {title:'半年月均',query:{...base,metric:'monthlyAverage',start:periods[1].start,group:'month'}},
    {title:'消费频率',query:{...base,metric:'count',sort:'value'}}
  ]
  return items
})
const custom = ref(false)
const classic = ref(false)
const classicBusy = ref(false)
const failure = ref('')
const currentStartDate = ref(query.startDate.split('-'))
const currentEndDate = ref(query.endDate.split('-'))
const report = ref<Awaited<ReturnType<typeof summarize>>>()
const applied = ref<Query>({ start:query.startDate,end:query.endDate,category:'',keyword:'',regular:false,group:'category' })
const categories = useCategoryStore()
let revision = 0
async function analyze(q: Query) {
  if (q.start > q.end) return void showToast('开始日期不能晚于结束日期')
  const id = ++revision
  classic.value = false
  loading.value = true
  failure.value = ''
  query.startDate = q.start
  query.endDate = q.end
  currentStartDate.value = q.start.split('-')
  currentEndDate.value = q.end.split('-')
  try {
    if (!categories.allCategoriesForMapping.length) await categories.fetchAllCategoriesForMapping()
    const result = await summarize(q)
    if (id === revision) {
      applied.value = q
      report.value = result
    }
  } catch {
    if (id === revision) failure.value = '分析加载失败，请重新选择时间范围'
  } finally {
    if (id === revision) loading.value = false
  }
}
function period(months:number) {
  custom.value = false
  analyze({ start:dayjs().subtract(months-1,'month').startOf('month').format('YYYY-MM-DD'),
    end:dayjs().format('YYYY-MM-DD'), group:months===1?'category':'month', category:'',keyword:'',regular:false })
}
function handleSearch() {
  analyze({ ...applied.value,patch:{kind:'period',start:query.startDate,end:query.endDate},start:query.startDate,end:query.endDate,
    compareStart:undefined,compareEnd:undefined,sort:'default' })
}
async function toggleClassic() {
  if (classicBusy.value) return
  classic.value = !classic.value
  if (!classic.value) return
  classicBusy.value = true
  try {
    await reportStore.fetchReport({ startDate:applied.value.start,endDate:applied.value.end + 'T23:59:59.999Z' })
    if (reportStore.error) throw Error(reportStore.error)
  } catch {
    classic.value = false
    showToast('报表加载失败')
  } finally { classicBusy.value = false }
}

const onStartDateConfirm = ({ selectedValues }: { selectedValues: string[] }) => {
  const [year, month, day] = selectedValues;
  currentStartDate.value = [...selectedValues]
  query.startDate = dayjs(`${year}-${month}-${day}`).format('YYYY-MM-DD');
  showStartDatePicker.value = false;
};

const onEndDateConfirm = ({ selectedValues }: { selectedValues: string[] }) => {
  const [year, month, day] = selectedValues;
  currentEndDate.value = [...selectedValues]
  query.endDate = dayjs(`${year}-${month}-${day}`).format('YYYY-MM-DD');
  showEndDatePicker.value = false;
};

// 计算总金额
const totalAmount = computed(() => {
  return reportStore.data.expenses.total;
});

// 计算额外支出金额
const extraAmount = computed(() => {
  return reportStore.data.expenses.extraTotal || 0;
});

// 初始加载
onMounted(() => {
  period(1);
});
</script>

<style scoped>
.analysis-prompts {display:flex;gap:6px;margin:0 0 12px;flex-wrap:wrap}
.analysis-prompts button {padding:8px 11px;border-radius:16px;color:var(--forest);background:var(--mint);font-size:13px}
.analysis-prompts button:active {background:var(--forest);color:white}
.date-range {margin:14px 0}
.empty-report {background:white;text-align:center;border-radius:22px;padding:26px 12px 16px;color:var(--forest)}
.empty-report h2 {font-weight:650;font-size:17px;margin:10px 0 4px}
.empty-report small {display:block;color:var(--muted);overflow-wrap:anywhere}
.empty-report div {display:flex;justify-content:center;gap:10px;margin-top:18px}
.empty-report button,.empty-report a {font-size:14px;color:var(--forest);padding:11px 14px;border-radius:20px;background:#eaf3ed}
.empty-report button {background:var(--forest);color:white}
.classic{display:flex;align-items:center;justify-content:space-between;font-size:13px;color:var(--forest);background:white;padding:14px;border-radius:16px;margin:14px 0;width:100%}
</style>
