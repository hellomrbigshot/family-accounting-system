<template>
  <div class="management">
    <div class="ledger-page mx-auto px-4 pb-6 pt-2">
      <div class="mb-4">
        <PageHeader
          title="分类与标签"
          description="点名称查账，点右侧菜单管理。"
        />
      </div>

      <nav class="ledger-tabs">
        <button v-for="tab in tabs" :key="tab.id" :aria-pressed="activeTab === tab.id"
          @click="activeTab=tab.id">{{ tab.name }}</button>
      </nav>
      <!-- 分类管理 -->
      <transition name="tab" mode="out-in">
        <CategoryList v-if="activeTab === 'categories'" key="categories" />
      </transition>

      <!-- 标签管理 -->
      <transition name="tab" mode="out-in">
        <TagList v-if="activeTab === 'tags'" key="tags" />
      </transition>
    </div>
  </div>
</template>

<script setup lang="ts">
import CategoryList from '@/components/CategoryList.vue';
import TagList from '@/components/TagList.vue';
import PageHeader from '@/components/PageHeader.vue';

// Tab 相关
const tabs = [
  { id: 'categories', name: '分类管理' },
  { id: 'tags', name: '标签管理' }
];
const activeTab = ref(useRoute().query.tab === 'tags' ? 'tags' : 'categories');
</script>

<style scoped>
/* Tab 切换动画 */
.tab-enter-active,
.tab-leave-active {
  transition: all 0.3s ease-out;
}

.tab-enter-from {
  opacity: 0;
  transform: translateY(10px);
}

.tab-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}

:deep(.van-button--primary) {
  background: var(--forest);
  border: none;
  box-shadow: var(--shadow-warm);
}

:deep(.van-button--primary:active) {
  background: var(--color-warm-700);
}

:deep(.van-button--danger) {
  background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
  border: none;
  box-shadow: 0 4px 6px rgba(239, 68, 68, 0.2);
}

:deep(.van-button--danger:active) {
  background: linear-gradient(135deg, #dc2626 0%, #b91c1c 100%);
}
</style> 