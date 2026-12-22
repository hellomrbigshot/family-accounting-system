<template>
  <div>
    <div class="ledger-page mx-auto px-4 pb-6 pt-2">
      <!-- 欢迎区域 -->
      <div class="mb-4">
        <PageHeader title="支出记录" :description="`今天是 ${currentDate}`" />
      </div>

      <LedgerQuestion :previous="selection" placeholder="查账，例如上月的餐饮" @query="applyQuery" />
      <div v-if="selection" class="selection">
        <span>{{ selection.start }} 至 {{ selection.end }} · {{ filterLabel(selection) }}</span>
        <button @click="resetQuery">清除</button>
      </div>
      <ExpenseAnswer v-if="selection && !staleReport && (selection.plan || selection.share || selection.compareStart || selection.limit || selection.metric && selection.metric !== 'total' || selection.group !== 'category' || selection.sort === 'value')" :query="selection" @query="applyQuery"/>
      <details ref="filters" class="filters">
        <summary>
          <span><van-icon name="filter-o"/> {{ currentFilter?.name || '筛选' }}</span>
          <span v-if="searchQuery">“{{ searchQuery }}”</span>
          <span v-else-if="!currentFilter && !selection">{{ query.startDate }} 至 {{ query.endDate }}</span>
          <van-icon name="arrow-down"/>
        </summary>
        <div class="search-line">
          <input v-model="searchQuery" type="search" placeholder="找备注、分类、标签或金额" aria-label="搜索历史流水" />
          <button @click="showFilterManager = true">筛选器</button>
        </div>
        <button v-if="currentFilter" @click="clearCurrentFilter">清除已选筛选器</button>
        <template v-else>
          <div class="periods">
            <button v-for="option in shortcuts" :key="option.label"
              :aria-pressed="query.startDate === option.start && query.endDate === option.end"
              @click="setPeriod(option)">{{ option.label }}</button>
          </div>
          <DateRangeBar :start="currentStartDate.join('-')" :end="currentEndDate.join('-')"
            @start="showStartDatePicker=true" @end="showEndDatePicker=true" @apply="handleDateQuery"/>
        </template>
      </details>
      <p v-if="staleReport && selection?.plan" role="alert">统计刷新失败，<button @click="handleRefresh">重新加载</button></p>
      <p v-else-if="dailyInsight" class="daily">✦ {{ dailyInsight }}</p>

      <!-- 支出列表 -->
      <div v-if="!staleReport || !selection?.plan" class="bg-white rounded-2xl shadow-warm p-4 history-list">
        <div class="flex justify-between items-center mb-4">
          <div class="flex items-center flex-wrap gap-2">
            <h2 class="text-xl font-display font-bold text-gray-900">{{ selection?.metric === 'entries' ? '全部匹配明细' : '明细' }}</h2>
            <span class="inline-flex items-center px-4 py-1.5 rounded-full text-sm font-bold ledger-total text-white">
              总计: {{ formatAmount(totalAmount) }} · {{ expenseCount }} 笔
            </span>
          </div>
        </div>

        <ExpenseList
          :expenses="filteredExpenses"
          :list-loading="expenseStore.expensesListLoading"
          :loading-more="expenseStore.expensesLoadingMore"
          :has-more="listHasMore"
          show-delete
          show-refresh
          virtual
          :empty-text="expenseEmptyText"
          :refresh-handler="handleRefresh"
          @load-more="handleLoadMore"
          @edit="handleEdit"
        />
        <div v-if="!expenseStore.expensesListLoading && !expenseCount && !currentFilter && !searchQuery" class="empty-actions">
          <button @click="setPeriod(shortcuts[3])">查看今年</button>
          <button @click="showForm=true">记一笔</button>
        </div>
      </div>

      <!-- 新增支出表单弹窗 -->
      <ExpenseForm
        v-model:show="showForm"
        @success="handleSuccess"
      />

      <!-- 编辑支出表单弹窗 -->
      <ExpenseForm
        v-model:show="showEditForm"
        :edit-mode="true"
        :edit-data="editData"
        @success="handleEditSuccess"
      />

      <!-- 筛选器管理弹窗 -->
      <FilterManager
        v-model:show="showFilterManager"
        :current-filter="currentFilter"
        @filter-applied="handleFilterApplied"
        @filter-cleared="handleFilterCleared"
      />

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
import { useExpenseStore } from '@/stores/expense';
import { useCategoryStore } from '@/stores/category';
import { useTagStore } from '@/stores/tag';
import { useFilterStore } from '@/stores/filter';
import ExpenseList from '@/components/ExpenseList.vue';
import ExpenseForm from '@/components/ExpenseForm.vue';
import FilterManager from '@/components/FilterManager.vue';
import PageHeader from '@/components/PageHeader.vue';
import { resolveLedger } from '@/api/ledger'
import LedgerQuestion from '@/components/LedgerQuestion.vue'
import ExpenseAnswer from '@/components/ExpenseAnswer.vue'
import { filterLabel, routeFilters, queryFilters, type Query } from '@/api/queryFilters'
import type { ExpenseQuery } from '@/api/expense';

import dayjs from '@/utils/dayjs';
import { formatAmount } from '@/utils/format';
const route = useRoute();
const expenseStore = useExpenseStore();
const categoryStore = useCategoryStore();
const tagStore = useTagStore();
const filterStore = useFilterStore();
const showForm = ref(false);
const showEditForm = ref(false);
const editData = ref<any>(null);
const showStartDatePicker = ref(false);
const showEndDatePicker = ref(false);
const filters = ref<HTMLDetailsElement>()
const dateText = (d: dayjs.Dayjs) => d.format('YYYY-MM-DD')
const now = dayjs()
const shortcuts = [
  { label:'近七天', start:dateText(now.subtract(6,'day')), end:dateText(now) },
  { label:'本月', start:dateText(now.startOf('month')), end:dateText(now) },
  { label:'上月', start:dateText(now.subtract(1,'month').startOf('month')), end:dateText(now.subtract(1,'month').endOf('month')) },
  { label:'今年', start:dateText(now.startOf('year')), end:dateText(now) }
]
function setPeriod(range: {start:string;end:string}) {
  currentStartDate.value = range.start.split('-')
  currentEndDate.value = range.end.split('-')
  handleDateQuery()
}
const searchQuery = ref('');
const showFilterManager = ref(false);

// 当前日期
const currentDate = computed(() => {
  return dayjs().format('YYYY年MM月DD日');
});

const query = reactive<ExpenseQuery>({
  startDate: undefined,
  endDate: undefined,
});

const selection = ref<Query>()
const selectedCategory = ref<string>()
const selectedTag = ref<string>()
const tagName = computed(() => tagStore.tags.find(t => t.id === selectedTag.value)?.name)
const dailyInsight = computed(() => {
  if (!query.startDate || query.startDate !== query.endDate || !expenseCount.value || expenseStore.expensesListLoading) return ''
  if (currentFilter.value) return ''
  const average = '平均每笔 ' + formatAmount(totalAmount.value / expenseCount.value)
  if (listHasMore.value || !filteredExpenses.value.length) return average
  const peak = filteredExpenses.value.reduce((a,b) => a.amount >= b.amount ? a : b)
  const name = categoryStore.allCategoriesForMapping.find(c => c.id === peak.category)?.name
  return average + ' · 最大一笔 ' + (name || '') + ' ' + formatAmount(peak.amount)
})
const staleReport = ref(false)
let queryRevision=0
async function applyQuery(q: Query) {
  const revision=++queryRevision
  if(q.plan) {
    try {
      await resolveLedger(q)
    } catch {
      return showToast('无法完整执行，已保留原筛选')
    }
    if(revision!==queryRevision) return
  }
  const id = queryFilters(q).category
  if (filters.value) filters.value.open = false
  filterStore.clearCurrentFilter()
  searchQuery.value = ''
  staleReport.value = false
  selection.value = q
  selectedTag.value = q.tagId
  selectedCategory.value = id
  query.startDate = q.start
  query.endDate = q.end
  currentStartDate.value = q.start.split('-')
  currentEndDate.value = q.end.split('-')
  fetchExpenses()
}
function resetQuery() {
  queryRevision++
  selectedTag.value = undefined
  selectedCategory.value = undefined
  selection.value = undefined
  searchQuery.value = ''
  setDefaultDateRange()
  fetchExpenses()
}
const minDate = dayjs('2020-01-01').toDate();
const maxDate = dayjs().toDate();

const currentStartDate = ref<string[]>([
  dayjs().year().toString(),
  (dayjs().month() + 1).toString().padStart(2, '0'),
  dayjs().date().toString().padStart(2, '0')
]);

const currentEndDate = ref<string[]>([
  dayjs().year().toString(),
  (dayjs().month() + 1).toString().padStart(2, '0'),
  dayjs().date().toString().padStart(2, '0')
]);

// 设置默认日期范围（最近一周）
const setDefaultDateRange = () => {
  const end = dayjs();
  const start = end.subtract(6, 'day');
  
  query.startDate = start.format('YYYY-MM-DD');
  query.endDate = end.format('YYYY-MM-DD');
  
  currentStartDate.value = query.startDate.split('-')
  currentEndDate.value = query.endDate.split('-')
}

const onStartDateConfirm = ({ selectedValues }: { selectedValues: string[] }) => {
  currentStartDate.value = [...selectedValues]
  showStartDatePicker.value = false
}
const onEndDateConfirm = ({ selectedValues }: { selectedValues: string[] }) => {
  currentEndDate.value = [...selectedValues]
  showEndDatePicker.value = false
}
const handleDateQuery = () => {
  const start = currentStartDate.value.join('-')
  const end = currentEndDate.value.join('-')
  if (start > end) return void showToast('开始日期不能晚于结束日期')
  if(selection.value?.plan) return applyQuery({...selection.value,patch:{kind:'period',start,end}})
  query.startDate = start
  query.endDate = end
  if (filters.value) filters.value.open = false
  if (selection.value && query.startDate && query.endDate) {
    selection.value = { ...selection.value, start: query.startDate, end: query.endDate }
  }
  fetchExpenses()
}

const handleSuccess = () => {
  showForm.value = false;
  return handleRefresh()
};

const handleEditSuccess = () => {
  showEditForm.value = false;
  return handleRefresh()
};

const handleEdit = (expense: any) => {
  editData.value = expense;
  showEditForm.value = true;
};

const filteredExpenses = computed(() => expenseStore.expenses)

const buildExpenseQuery = (): ExpenseQuery => {
  let expenseQuery: ExpenseQuery = {
    startDate: query.startDate,
    endDate: query.endDate ? query.endDate + 'T23:59:59.999Z' : undefined,
    ...(selection.value && queryFilters(selection.value,selectedCategory.value))
  };

  if (!currentFilter.value) {
    return expenseQuery;
  }

  const conditions = currentFilter.value.conditions;

  if (conditions.timeRange) {
    if (conditions.timeRange.type === 'preset' && conditions.timeRange.preset) {
      const now = dayjs();
      switch (conditions.timeRange.preset) {
        case 'week':
          expenseQuery.startDate = now.startOf('week').format('YYYY-MM-DD');
          expenseQuery.endDate = now.endOf('week').format('YYYY-MM-DD');
          break;
        case 'month':
          expenseQuery.startDate = now.startOf('month').format('YYYY-MM-DD');
          expenseQuery.endDate = now.endOf('month').format('YYYY-MM-DD');
          break;
        case 'quarter': {
          const quarterStart = now.month(Math.floor(now.month() / 3) * 3);
          expenseQuery.startDate = quarterStart.startOf('month').format('YYYY-MM-DD');
          expenseQuery.endDate = quarterStart.add(2, 'month').endOf('month').format('YYYY-MM-DD');
          break;
        }
        case 'year':
          expenseQuery.startDate = now.startOf('year').format('YYYY-MM-DD');
          expenseQuery.endDate = now.endOf('year').format('YYYY-MM-DD');
          break;
        case 'lastWeek':
          expenseQuery.startDate = now.subtract(1, 'week').startOf('week').format('YYYY-MM-DD');
          expenseQuery.endDate = now.subtract(1, 'week').endOf('week').format('YYYY-MM-DD');
          break;
        case 'lastMonth':
          expenseQuery.startDate = now.subtract(1, 'month').startOf('month').format('YYYY-MM-DD');
          expenseQuery.endDate = now.subtract(1, 'month').endOf('month').format('YYYY-MM-DD');
          break;
        case 'lastYear':
          expenseQuery.startDate = now.subtract(1, 'year').startOf('year').format('YYYY-MM-DD');
          expenseQuery.endDate = now.subtract(1, 'year').endOf('year').format('YYYY-MM-DD');
          break;
      }
    } else if (conditions.timeRange.custom) {
      expenseQuery.startDate = conditions.timeRange.custom.startDate;
      expenseQuery.endDate = conditions.timeRange.custom.endDate;
    }
  }

  if (conditions.isExtra !== undefined) {
    expenseQuery.isExtra = conditions.isExtra;
  }

  if (conditions.categories && conditions.categories.length > 0) {
    expenseQuery.categories = conditions.categories;
  }

  if (conditions.tags && conditions.tags.length > 0) {
    expenseQuery.tags = conditions.tags;
  }

  if (conditions.amountRange) {
    expenseQuery.amountOperator = conditions.amountRange.operator;
    expenseQuery.amountValue = conditions.amountRange.value;
  }

  if (conditions.description) {
    expenseQuery.description = conditions.description;
  }

  return expenseQuery;
};

const fetchExpenses = async (options?: { append?: boolean }) => {
  try {
    await expenseStore.fetchExpenses({
      ...buildExpenseQuery(),
      search: searchQuery.value.trim() || undefined
    }, options)
  } catch (error) {
    console.error('Failed to fetch expenses:', error)
  }
}

const handleLoadMore = () => {
  fetchExpenses({ append: true })
}

let searchReloadTimer: ReturnType<typeof setTimeout> | null = null
watch(searchQuery, () => {
  if (searchReloadTimer) clearTimeout(searchReloadTimer)
  searchReloadTimer = setTimeout(() => {
    fetchExpenses()
  }, 300)
})

onBeforeUnmount(() => {
  if (searchReloadTimer) clearTimeout(searchReloadTimer)
})

// 在组件挂载时设置默认日期范围并加载数据
onMounted(async () => {
  const startParam = typeof route.query.startDate === 'string' ? route.query.startDate : ''
  const endParam = typeof route.query.endDate === 'string' ? route.query.endDate : ''

  const parsedStart = startParam ? dayjs(startParam) : null
  const parsedEnd = endParam ? dayjs(endParam) : null

  if (parsedStart && parsedStart.isValid() && parsedEnd && parsedEnd.isValid()) {
    const start = parsedStart
    const end = parsedEnd

    query.startDate = start.format('YYYY-MM-DD')
    query.endDate = end.format('YYYY-MM-DD')

    currentStartDate.value = [
      start.year().toString(),
      (start.month() + 1).toString().padStart(2, '0'),
      start.date().toString().padStart(2, '0')
    ]

    currentEndDate.value = [
      end.year().toString(),
      (end.month() + 1).toString().padStart(2, '0'),
      end.date().toString().padStart(2, '0')
    ]
  } else {
    setDefaultDateRange()
  }
  
  if (['analysis','calendar','tag'].includes(String(route.query.source))) {
    selectedTag.value = typeof route.query.tag === 'string' ? route.query.tag : undefined
    filterStore.clearCurrentFilter()
    const bucket = typeof route.query.bucket === 'string' ? route.query.bucket : undefined
    if (!categoryStore.allCategoriesForMapping.length) await categoryStore.fetchAllCategoriesForMapping()
    selectedCategory.value = bucket
    selection.value = {
      start:query.startDate!, end:query.endDate!, group:'category',
      category:bucket ? categoryStore.allCategoriesForMapping.find(c => c.id === bucket)?.name || '未分类' : '',
      ...routeFilters(route.query),
      keyword:typeof route.query.keyword === 'string' ? route.query.keyword : '',
      tagId: selectedTag.value, extraOnly: route.query.extraOnly === '1',
      regular:route.query.regular === '1'
    }
  }
  // 处理路由查询参数，设置搜索框内容
  if (route.query.category) {
    const categoryId = route.query.category as string;
    const category = categoryStore.allCategoriesForMapping.find(c => c.id === categoryId);
    if (category) {
      searchQuery.value = category.name;
    }
  }
  
  if (route.query.tags) {
    const tagsParam = route.query.tags;
    if (Array.isArray(tagsParam)) {
      const tagIds = tagsParam.filter(tag => tag !== null) as string[];
      const tagNames = tagIds.map(tagId => {
        const tag = tagStore.tags.find(t => t.id === tagId);
        return tag?.name;
      }).filter(Boolean);
      if (tagNames.length > 0) {
        searchQuery.value = tagNames.join(' ');
      }
    } else {
      const tagId = tagsParam as string;
      const tag = tagStore.tags.find(t => t.id === tagId);
      if (tag) {
        searchQuery.value = tag.name;
      }
    }
  }
  
  await Promise.all([
    fetchExpenses(),
    tagStore.fetchTags(),
    categoryStore.fetchCategories()
  ]);
  if (selection.value && tagName.value) selection.value.tag = tagName.value

});

// 写入后重新执行原计划，汇总和明细使用同一批新入选的账单。
const handleRefresh = async () => {
  const current = selection.value
  if (current?.plan) {
    const revision = ++queryRevision
    const next = { ...current }
    try {
      await resolveLedger(next, undefined, true)
    } catch {
      if (revision !== queryRevision || current !== selection.value) return
      staleReport.value = true
      return
    }
    if (revision !== queryRevision || current !== selection.value) return
    selection.value = next
    staleReport.value = false
  }
  await fetchExpenses()
}

const listHasMore = computed(() => expenseStore.expensesPagination.hasMore)
const totalAmount = computed(() => expenseStore.expensesSummary.totalAmount)
const expenseCount = computed(() => expenseStore.expensesSummary.count)

// 当前筛选器
const currentFilter = computed(() => filterStore.currentFilter);

const expenseEmptyText = computed(() => {
  if (searchQuery.value) {
    return '没找到相关支出，换个关键词试试。';
  }

  if (currentFilter.value) {
    return '当前筛选暂无结果，调整条件试试。';
  }

  return '这段时间暂无支出';
});

// 清除当前筛选器
const clearCurrentFilter = () => {
  filterStore.clearCurrentFilter();
  // 重新获取支出数据
  fetchExpenses();
};

// 处理筛选器应用
const handleFilterApplied = () => {
  selectedTag.value = undefined
  selectedCategory.value = undefined
  selection.value = undefined
  // 根据筛选器条件重新获取支出数据
  fetchExpenses();
};

// 处理筛选器清除
const handleFilterCleared = () => {
  // 重新获取支出数据
  fetchExpenses();
};
</script>

<style scoped>
.history-list :deep(.expense-date){display:none}
.filters,.selection,.daily {background:#fff;border-radius:17px;padding:13px 15px;margin-bottom:14px;font-size:13px;color:#315c50}
.empty-actions {display:flex;justify-content:center;gap:10px}
.empty-actions button {padding:10px 15px;border-radius:20px;background:var(--mint);color:var(--forest);font-size:14px}
.filters summary {cursor:pointer}
.selection {display:flex;justify-content:space-between;gap:8px;background:var(--mint);overflow-wrap:anywhere}
.selection button {flex:none}
.ledger-total {background:var(--forest)}
.daily {background:#163f38;color:white}

summary,.search-line,.periods {display:flex;align-items:center;justify-content:space-between;gap:6px}
summary::-webkit-details-marker {display:none}
summary span:nth-child(2) {min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px}
summary span:first-child {flex:none;max-width:85%;overflow-wrap:anywhere}
.filters[open] summary>i {transform:rotate(180deg)}
.search-line {margin:12px 0}
.search-line input {flex:1;min-width:0;padding:9px 10px;font-size:14px;background:var(--canvas);border-radius:12px}
.search-line button,.periods button {min-height:38px;padding:0 7px}
.periods {margin-bottom:9px}
.periods button {flex:1;border-radius:12px}
.periods [aria-pressed=true] {background:var(--mint);font-weight:600}
</style>
