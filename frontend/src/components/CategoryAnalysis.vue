<template>
  <div class="space-y-6">
    <!-- 支出分类饼图 -->
    <div class="bg-white/90 backdrop-blur-sm overflow-hidden shadow-warm rounded-2xl card-hover">
      <div class="p-6">
        <h3 class="text-xl font-display font-bold text-gray-900 mb-6">支出分类</h3>
        <div>
          <div ref="categoryChartRef" class="h-64"></div>
          <!-- 图例 -->
          <div class="mt-4 space-y-2">
            <div
              v-for="item in categoryChartData"
              :key="item.name"
              class="flex items-center justify-between text-sm"
            >
              <div class="flex items-center space-x-2">
                <div
                  class="w-3 h-3 rounded-full"
                  :style="{ backgroundColor: item.color }"
                ></div>
                <span class="text-lg mr-2">{{ item.icon }}</span>
                <span class="text-gray-700 font-medium">{{ item.name }}</span>
              </div>
              <span class="text-gray-900 font-display font-bold text-lg">{{ formatAmount(item.value) }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 额外支出分类分析 -->
    <div class="bg-white/90 backdrop-blur-sm overflow-hidden shadow-warm rounded-2xl card-hover">
      <div class="p-6">
        <h3 class="text-xl font-display font-bold text-gray-900 mb-6">额外支出分类</h3>
        <div>
          <div ref="extraCategoryChartRef" class="h-64"></div>
          <!-- 图例 -->
          <div class="mt-4 space-y-2">
            <div
              v-for="item in extraCategoryChartData"
              :key="item.name"
              class="flex items-center justify-between text-sm"
            >
              <div class="flex items-center space-x-2">
                <div
                  class="w-3 h-3 rounded-full"
                  :style="{ backgroundColor: item.color }"
                ></div>
                <span class="text-lg mr-2">{{ item.icon }}</span>
                <span class="text-gray-700 font-medium">{{ item.name }}</span>
              </div>
              <span class="text-gray-900 font-display font-bold text-lg">{{ formatAmount(item.value) }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 支出标签饼图 -->
    <div class="bg-white/90 backdrop-blur-sm overflow-hidden shadow-warm rounded-2xl card-hover">
      <div class="p-6">
        <h3 class="text-xl font-display font-bold text-gray-900 mb-6">支出标签</h3>
        <div>
          <div ref="tagChartRef" class="h-64"></div>
          <!-- 图例 -->
          <div class="mt-4 space-y-2">
            <div
              v-for="item in tagChartData"
              :key="item.name"
              class="flex items-center justify-between text-sm"
            >
              <div class="flex items-center space-x-2">
                <div
                  class="w-3 h-3 rounded-full"
                  :style="{ backgroundColor: item.color }"
                ></div>
                <span class="text-gray-700 font-medium">{{ item.name }}</span>
              </div>
              <span class="text-gray-900 font-display font-bold text-lg">{{ formatAmount(item.value) }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useCategoryStore } from '@/stores/category';
import { useTagStore } from '@/stores/tag';
import { formatAmount } from '@/utils/format';
import { PieChart } from 'echarts/charts';
import { TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { use, init, getInstanceByDom } from 'echarts/core';
import type { ECharts } from 'echarts/core';
import type { ReportData } from '@/api/report';

use([PieChart, TooltipComponent, CanvasRenderer]);

interface Props {
  data: ReportData;
  loading?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  loading: false
});

const categoryStore = useCategoryStore();
const tagStore = useTagStore();

const categoryChartRef = ref<HTMLElement>();
const tagChartRef = ref<HTMLElement>();
const extraCategoryChartRef = ref<HTMLElement>();
let categoryChart: ECharts | null = null;
let tagChart: ECharts | null = null;
let extraCategoryChart: ECharts | null = null;

// 主色与趋势图一致，穿插蓝灰、沙金和藕紫，便于辨认相邻扇区。
const colors = [
  '#164E43', '#7094AD', '#C7A367', '#69A991', '#927F9F',
  '#407C87', '#C48D82', '#829563', '#536B92', '#92C6B8',
  '#9D7758', '#617B70', '#BD9AB0', '#8CAAB0', '#B3B879'
];

// 两张分类图可能返回不同顺序，按同一份分类 ID 映射取色。
const categoryColors = computed(() => {
  const { byCategory, byExtraCategory } = props.data.expenses;
  // 总分类已包含额外支出，额外分类仅补齐缺失的 ID。
  const totals = Object.entries({ ...byExtraCategory, ...byCategory }).filter(([, value]) => value > 0);
  return new Map(totals.sort((a, b) => b[1] - a[1])
    .map(([id], index) => [id, colors[index % colors.length]]));
});

// 转换分类数据格式，将分类 ID 映射为分类名称和图标
const transformCategoryData = (data: Record<string, number> | undefined) => {
  const result: Array<{ name: string; value: number; color: string; icon: string }> = [];

  if (!data || typeof data !== 'object') {
    return result;
  }

  Object.entries(data).forEach(([categoryId, amount]) => {
    if (typeof amount !== 'number' || amount <= 0) {
      return;
    }

    const category = categoryStore.allCategoriesForMapping.find(c => c.id === categoryId && c.type === 'expense');
    if (category) {
      result.push({
        name: category.name,
        value: amount,
        color: categoryColors.value.get(categoryId) || colors[0],
        icon: category.icon || '📦'
      });
    }
  });

  return result.sort((a, b) => b.value - a.value);
};

// 转换标签数据格式，将标签 ID 映射为标签名称
const transformTagData = (data: Record<string, number> | undefined) => {
  const result: Array<{ name: string; value: number; color: string }> = [];

  if (!data || typeof data !== 'object') {
    return result;
  }

  Object.entries(data).forEach(([tagId, amount], index) => {
    if (typeof amount !== 'number' || amount <= 0) {
      return;
    }

    const tag = tagStore.tags.find(t => t.id === tagId);
    if (tag) {
      result.push({
        name: tag.name,
        value: amount,
        color: tag.color || colors[index % colors.length]
      });
    }
  });

  return result.sort((a, b) => b.value - a.value);
};

// 计算属性：支出分类数据
const categoryChartData = computed(() => {
  return transformCategoryData(props.data.expenses.byCategory);
});

// 计算属性：支出标签数据
const tagChartData = computed(() => {
  return transformTagData(props.data.expenses.byTag);
});

// 计算属性：额外支出分类数据
const extraCategoryChartData = computed(() => {
  return transformCategoryData(props.data.expenses.byExtraCategory);
});

// 初始化图表
const initChart = (chartRef: HTMLElement, data: Array<{ name: string; value: number; color: string }>) => {
  // 检查 DOM 元素上是否已有图表实例
  const existingChart = getInstanceByDom(chartRef);
  if (existingChart) {
    existingChart.dispose();
  }

  const chart = init(chartRef);

  const option = {
    tooltip: {
      trigger: 'item',
      formatter: (params: any) =>
        `${params.seriesName} <br/>${params.name}: ${formatAmount(params.value)} (${params.percent}%)`
    },
    series: [
      {
        name: '分类',
        type: 'pie',
        radius: ['40%', '70%'],
        center: ['50%', '50%'],
        data: data.map(item => ({
          name: item.name,
          value: item.value,
          itemStyle: {
            color: item.color
          }
        })),
        emphasis: {
          itemStyle: {
            shadowBlur: 10,
            shadowOffsetX: 0,
            shadowColor: 'rgba(22, 78, 67, 0.18)'
          }
        },
        label: {
          show: false
        },
        labelLine: {
          show: false
        }
      }
    ]
  };

  chart.setOption(option);
  return chart;
};

// 更新图表
const updateChart = (chart: ECharts | null, data: Array<{ name: string; value: number; color: string }>) => {
  if (chart) {
    const option = {
      series: [
        {
          data: data.map(item => ({
            name: item.name,
            value: item.value,
            itemStyle: {
              color: item.color
            }
          }))
        }
      ]
    };
    chart.setOption(option);
  }
};

// 监听数据变化
watch([categoryChartData, tagChartData, extraCategoryChartData], () => {
  nextTick(() => {
    // 分类图表处理
    if (categoryChartData.value.length === 0 && categoryChart) {
      categoryChart.dispose();
      categoryChart = null;
    } else if (categoryChartData.value.length > 0) {
      if (!categoryChart && categoryChartRef.value) {
        categoryChart = initChart(categoryChartRef.value, categoryChartData.value);
      } else if (categoryChart) {
        updateChart(categoryChart, categoryChartData.value);
      }
    }
    // 额外支出分类图表处理
    if (extraCategoryChartData.value.length === 0 && extraCategoryChart) {
      extraCategoryChart.dispose();
      extraCategoryChart = null;
    } else if (extraCategoryChartData.value.length > 0) {
      if (!extraCategoryChart && extraCategoryChartRef.value) {
        extraCategoryChart = initChart(extraCategoryChartRef.value, extraCategoryChartData.value);
      } else if (extraCategoryChart) {
        updateChart(extraCategoryChart, extraCategoryChartData.value);
      }
    }
    // 标签图表处理
    if (tagChartData.value.length === 0 && tagChart) {
      tagChart.dispose();
      tagChart = null;
    } else if (tagChartData.value.length > 0) {
      if (!tagChart && tagChartRef.value) {
        tagChart = initChart(tagChartRef.value, tagChartData.value);
      } else if (tagChart) {
        updateChart(tagChart, tagChartData.value);
      }
    }
  });
}, { deep: true });

// 监听加载状态
watch(() => props.loading, (loading) => {
  if (!loading) {
    nextTick(() => {
      // 只在有数据时更新图表，不重新初始化
      if (categoryChart && categoryChartData.value.length > 0) {
        updateChart(categoryChart, categoryChartData.value);
      } else if (categoryChart && categoryChartData.value.length === 0) {
        categoryChart.dispose();
        categoryChart = null;
      }

      if (extraCategoryChart && extraCategoryChartData.value.length > 0) {
        updateChart(extraCategoryChart, extraCategoryChartData.value);
      } else if (extraCategoryChart && extraCategoryChartData.value.length === 0) {
        extraCategoryChart.dispose();
        extraCategoryChart = null;
      }

      if (tagChart && tagChartData.value.length > 0) {
        updateChart(tagChart, tagChartData.value);
      } else if (tagChart && tagChartData.value.length === 0) {
        tagChart.dispose();
        tagChart = null;
      }
    });
  }
});

onMounted(async () => {
  // 确保分类和标签数据已加载
  if (categoryStore.allCategoriesForMapping.length === 0) {
    await Promise.all([
      categoryStore.fetchCategories(),
      categoryStore.fetchAllCategoriesForMapping()
    ]);
  }

  if (tagStore.tags.length === 0) {
    await tagStore.fetchTags();
  }

  // 初始化图表 - 只在有数据时初始化
  nextTick(() => {
    // 只在有数据且 DOM 元素存在时初始化图表
    if (categoryChartRef.value && categoryChartData.value.length > 0) {
      categoryChart = initChart(categoryChartRef.value, categoryChartData.value);
    }

    if (extraCategoryChartRef.value && extraCategoryChartData.value.length > 0) {
      extraCategoryChart = initChart(extraCategoryChartRef.value, extraCategoryChartData.value);
    }

    if (tagChartRef.value && tagChartData.value.length > 0) {
      tagChart = initChart(tagChartRef.value, tagChartData.value);
    }
  });
});

// 组件卸载时清理图表实例
onUnmounted(() => {
  if (categoryChart) {
    categoryChart.dispose();
    categoryChart = null;
  }
  if (extraCategoryChart) {
    extraCategoryChart.dispose();
    extraCategoryChart = null;
  }
  if (tagChart) {
    tagChart.dispose();
    tagChart = null;
  }
});
</script>
