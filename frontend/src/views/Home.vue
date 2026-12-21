<template>
  <div class="home">
    <AccountingAssistant :budget="budgetStore.currentBudget?.amount" @changed="handleRefresh" @manual="openManualExpense">
      <template #overview>
        <section class="overview">
          <div>
            <h2>本月总览 · 日常支出</h2>
            <strong>{{ formatAmount(monthlyExpense) }}</strong>
            <button @click="showBudgetDialog = true">
              {{ budgetStore.currentBudget?.amount ? '预算 ' + formatAmount(budgetStore.currentBudget.amount) + ' · ' : '' }}设置预算 <van-icon name="arrow" />
            </button>
          </div>
          <div v-if="budgetStore.currentBudget?.amount" class="ring" :class="{ warning: actualProgress >= 80 }" :style="{ '--used': Math.min(actualProgress, 100) + '%' }">
            <div><b>{{ actualProgress.toFixed(1) }}%</b>{{ isOverBudget ? '已超预算' : '已使用' }}</div>
          </div>
          <van-icon v-else name="balance-o" size="38" color="#b6ebd7"/>
        </section>
      </template>
      <template #voice>
        <VoiceRecordButton @success="handleVoiceSuccess" />
      </template>
    </AccountingAssistant>
    <section class="recent">
      <header>
        <h2>最近支出</h2>
        <button @click="router.push('/categories')">分类管理</button>
        <button @click="router.push('/expenses')">查看全部 <van-icon name="arrow" /></button>
      </header>
        <ExpenseList
          v-if="expenseStore.recentExpensesListLoading || expenseStore.recentExpenses.length"
          class="ledger"
          :expenses="expenseStore.recentExpenses"
          :list-loading="expenseStore.recentExpensesListLoading"
          :show-refresh="true"
          :max-items="20"
          empty-text="近七天还没有支出"
          finished-text="最近 7 天已显示全部"
          :refresh-handler="handleRefresh"
        />
      <div v-else class="recent-empty">
        <span>近七天暂无支出</span>
        <button class="first-entry" @click="openManualExpense">手动记一笔</button>
      </div>
    </section>
    <!-- 预算设置对话框 -->
    <BudgetDialog v-model:show="showBudgetDialog" />

    <!-- 添加支出对话框 -->
    <ExpenseForm 
      v-model:show="showAddExpenseDialog"
      :initial-data="voiceInitialData"
      :voice-raw-text="voiceRawText"
      @success="handleExpenseFormSuccess"
      @voice-update="handleVoiceUpdate"
    />
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';
import { useBudgetStore } from '@/stores/budget';
import { useExpenseStore } from '@/stores/expense';
import { useCategoryStore } from '@/stores/category';
import { useTagStore } from '@/stores/tag';
import { formatAmount } from '@/utils/format'
import AccountingAssistant from '@/components/AccountingAssistant.vue';
import BudgetDialog from '@/components/BudgetDialog.vue';
import ExpenseForm from '@/components/ExpenseForm.vue';
import ExpenseList from '@/components/ExpenseList.vue';
import VoiceRecordButton from '@/components/VoiceRecordButton.vue';
import type { ExpenseData } from '@/api/expense';
import type { VoiceExpenseResult } from '@/api/voice';
const router = useRouter();
const budgetStore = useBudgetStore();
const expenseStore = useExpenseStore();
const categoryStore = useCategoryStore();
const tagStore = useTagStore();

// 预算对话框
const showBudgetDialog = ref(false);

// 添加支出对话框
const showAddExpenseDialog = ref(false);
const voiceRawText = ref<string | undefined>(undefined);
const voiceInitialData = ref<{
  date: string;
  category: string;
  amount: number;
  description: string;
  tags: string[];
  isExtra: boolean;
} | undefined>(undefined);

const clearVoicePrefill = () => {
  voiceInitialData.value = undefined;
  voiceRawText.value = undefined;
};

const openManualExpense = () => {
  clearVoicePrefill();
  showAddExpenseDialog.value = true;
};

const handleVoiceSuccess = (result: VoiceExpenseResult) => {
  voiceRawText.value = result.rawText;
  voiceInitialData.value = {
    date: result.date,
    category: result.categoryId,
    amount: result.amount,
    description: result.description,
    tags: result.tags,
    isExtra: result.isExtra,
  };
  showAddExpenseDialog.value = true;
};

const handleVoiceUpdate = (result: VoiceExpenseResult) => {
  voiceRawText.value = result.rawText;
  voiceInitialData.value = {
    date: result.date,
    category: result.categoryId,
    amount: result.amount,
    description: result.description,
    tags: result.tags,
    isExtra: result.isExtra,
  };
};

const handleExpenseFormSuccess = async () => {
  clearVoicePrefill();
  await handleRefresh();
};

watch(showAddExpenseDialog, (value) => {
  if (!value) {
    clearVoicePrefill();
  }
});

// 本月支出 - 使用本月支出数据计算（排除额外支出）
const monthlyExpense = computed(() => {
  return expenseStore.monthlyExpenses
    .filter((expense: ExpenseData) => !expense.isExtra)
    .reduce((sum: number, expense: ExpenseData) => sum + (expense.amount || 0), 0);
});

// 是否超出预算
const isOverBudget = computed(() => {
  if (!budgetStore.currentBudget) return false;
  return monthlyExpense.value > (budgetStore.currentBudget.amount || 0);
});

// 实际进度（可能超过100%）
const actualProgress = computed(() => {
  if (!budgetStore.currentBudget || !budgetStore.currentBudget.amount) return 0;
  return (monthlyExpense.value / budgetStore.currentBudget.amount) * 100;
});

// 处理刷新 - 同时刷新本月和最近数据
const handleRefresh = async () => {
  try {
    await Promise.all([
      expenseStore.fetchMonthlyExpenses(),
      expenseStore.fetchRecentExpenses()
    ]);
  } catch (error) {
    console.error('Failed to refresh expenses:', error);
    showToast('刷新失败');
  }
};

onMounted(async () => {
  try {
    const now = dayjs();
    // 分别处理每个请求的错误
    try {
      await budgetStore.fetchCurrentBudget(now.year(), now.month() + 1);
    } catch (error) {
      console.error('Failed to fetch budget:', error);
      showToast('获取预算失败');
    }

    try {
      // 同时获取本月支出和最近支出数据
      await Promise.all([
        expenseStore.fetchMonthlyExpenses(),
        expenseStore.fetchRecentExpenses()
      ]);
    } catch (error) {
      console.error('Failed to fetch expenses:', error);
      showToast('获取支出记录失败');
    }

    try {
      await categoryStore.fetchCategories();
    } catch (error) {
      console.error('Failed to fetch categories:', error);
      showToast('获取分类失败');
    }

    try {
      await tagStore.fetchTags();
    } catch (error) {
      console.error('Failed to fetch tags:', error);
      showToast('获取标签失败');
    }
  } catch (error) {
    console.error('Failed to initialize:', error);
    showToast('初始化失败');
  }

});

// 监听月份变化，自动更新预算和本月支出数据
watch(() => dayjs().month(), async (newMonth) => {
  const now = dayjs();
  try {
    await Promise.all([
      budgetStore.fetchCurrentBudget(now.year(), newMonth + 1),
      expenseStore.fetchMonthlyExpenses()
    ]);
  } catch (error) {
    console.error('Failed to fetch budget or monthly expenses:', error);
    showToast('获取预算或本月支出失败');
  }
});
</script>

<style scoped>
.home {max-width:720px;margin:auto;padding:8px 18px 20px;color:var(--ink)}
.overview,.recent header {display:flex;align-items:center;gap:14px}
.overview {justify-content:space-between;border-radius:24px;padding:21px;color:white;background:radial-gradient(ellipse at 100% 120%,#407567,transparent 65%),#163f38}
.overview h2,.overview button {color:#deeee4;font-size:13px;font-weight:400}
.overview strong {display:block;font-size:clamp(25px,7.5vw,36px);letter-spacing:-1px;margin:4px 0 8px;overflow-wrap:anywhere}
.overview>div:first-child {min-width:0}
.ring {flex:none;padding:7px;border-radius:50%;background:conic-gradient(var(--progress, #98e0c2) var(--used),#ffffff26 0)}
.ring.warning {--progress:#ffbc77}
.ring div {border-radius:50%;width:74px;height:74px;display:flex;align-items:center;justify-content:center;flex-direction:column;background:#27554b;font-size:11px;color:#cee6da}
.ring b {color:white;font-size:16px}
.recent header {padding:22px 0 12px;font-size:13px;color:#596860}
.recent h2 {font-size:17px;color:var(--ink);font-weight:650;margin-right:auto}
.recent {padding:0 2px;--color-accent-green-light:var(--forest)}
.ledger {border-radius:20px;overflow:hidden}
.ledger :deep(.van-swipe-cell) {margin:0}
.ledger :deep(.van-cell) {padding:14px 16px;align-items:center;border-radius:0}
.ledger :deep(.van-cell__value) {font-size:17px;font-weight:600;font-variant-numeric:tabular-nums;min-width:0;flex:0 0 auto}
.ledger :deep(.expense-info) {position:relative;padding-left:42px;color:var(--ink);overflow-wrap:anywhere}
.ledger :deep(.expense-icon) {position:absolute;left:0;top:4px;display:grid;place-items:center;width:34px;height:34px;background:var(--mint);border-radius:12px}
.ledger :deep(.fallback-box) {display:none}
.ledger :deep(.fallback-letter) {display:inline;font-size:15px;font-weight:600;color:var(--forest)}
@media (hover:none) {
  .ledger :deep(.van-cell:hover:not(:active)) {background:white}
}
.ledger :deep(.expense-labels:not(:has(>div))) {display:none}
.ledger :deep(.expense-note) {font-size:13px;margin:0;color:#54635e}
.ledger :deep(.expense-date) {margin:0;color:var(--muted)}
.ledger :deep(.van-swipe-cell+.van-swipe-cell::before) {content:"";display:block;height:1px;background:#edf0ec;margin:0 16px}
.recent-empty {display:flex;align-items:center;justify-content:space-between;background:white;padding:12px;border-radius:18px;color:#52675d;font-size:13px}
.first-entry {display:block;padding:11px 14px;background:var(--mint);color:var(--forest);border-radius:18px;font-size:14px}
.recent header button,.overview button {min-height:38px}
.overview {padding-block:17px 12px}
@media(max-width:359px){
  .recent header {gap:8px}
  .recent header button {font-size:12px}
  .overview {padding-inline:15px}
}
</style>
