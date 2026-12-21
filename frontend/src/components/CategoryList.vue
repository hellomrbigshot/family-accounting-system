<template>
  <div class="bg-white rounded-2xl shadow-warm">
    <div v-if="listLoading" class="p-6 space-y-4" aria-busy="true">
      <van-skeleton title avatar :row="2" />
      <van-skeleton
        v-for="n in 5"
        :key="n"
        title
        :row="1"
        class="rounded-xl overflow-hidden"
      />
    </div>
    <div v-else class="manager">
      <div class="manager-head">
        <input v-model="term" aria-label="搜索分类" type="search" :placeholder="'搜索 ' + categories.length + ' 个分类'"/>
        <button @click="editingCategory=null; showCategoryForm=true">＋ 新建分类</button>
      </div>
      <p v-if="term && !matches.length" class="manager-empty">没有匹配的分类</p>
      <template v-for="group in groups" :key="group.name">
        <section v-if="group.items.length">
          <h2>{{ group.name }} <small>{{ group.items.length }}</small></h2>
          <div class="manager-grid">
            <van-swipe-cell v-for="category in group.items" :key="category.id" class="category-item">
              <div class="manager-row">
                <button class="manager-name" @click="handleCategoryClick(category)">
                  <span class="category-symbol">{{ category.icon || category.name.slice(0,1) }}</span>
                  <span>{{ category.name }}</span>
                </button>
                <button class="manager-options" :aria-label="category.name+'的操作'" @click="options=category">
                  <van-icon name="ellipsis" size="22"/>
                </button>
              </div>
              <template #right>
                <div class="flex h-full">
                  <button v-if="category.isSystem" class="manager-danger" @click="handleDisableSystemCategory(category)">禁用</button>
                  <template v-else>
                    <button class="manager-edit" @click="handleEdit(category)">编辑</button>
                    <button class="manager-danger" @click="handleDelete(category)">删除</button>
                  </template>
                </div>
              </template>
            </van-swipe-cell>
          </div>
        </section>
      </template>
      <van-action-sheet teleport="body" :show="!!options" :title="options?.name" cancel-text="取消" @update:show="open => { if (!open) options=null }">
        <div v-if="options" class="manager-sheet">
          <button @click="handleCategoryClick(options)">查看支出</button>
          <button v-if="options.isSystem" @click="handleDisableSystemCategory(options); options=null">禁用</button>
          <template v-else>
            <button @click="handleEdit(options); options=null">编辑</button>
            <button @click="handleDelete(options); options=null">删除</button>
          </template>
        </div>
      </van-action-sheet>

    <!-- 空状态 -->
    <div v-if="categories.length === 0" class="p-16 text-center">
      <div class="w-24 h-24 mx-auto mb-6 rounded-3xl bg-gradient-to-br from-warm-100 to-warm-200 flex items-center justify-center shadow-warm">
        <span class="text-5xl animate-pulse-warm">📦</span>
      </div>
      <p class="text-gray-600 font-display font-bold text-lg mb-2">暂无分类</p>
      <p class="text-sm text-gray-400 mb-6">点击右上角按钮创建您的第一个分类</p>
      <van-button 
        type="primary" 
        size="small" 
        icon="plus" 
        @click="showCategoryForm = true"
        class="rounded-xl shadow-warm"
      >
        立即创建
      </van-button>
    </div>

    <!-- 分类表单弹窗 -->
    <category-form
      v-model:show="showCategoryForm"
      :category="editingCategory || undefined"
      @success="handleSuccess"
      @cancel="handleCancel"
    />

    <!-- 删除确认对话框 -->
    <van-dialog teleport="body"
      v-model:show="showDeleteConfirm"
      title="确认删除"
      show-cancel-button
      @confirm="confirmDelete"
      class="dialog-warm"
    >
      <div class="p-6 text-center">
        <div class="w-16 h-16 mx-auto mb-4 rounded-full bg-red-100 flex items-center justify-center">
          <span class="text-3xl">⚠️</span>
        </div>
        <p class="text-gray-800 font-display font-semibold text-base mb-2">确定要删除分类</p>
        <p class="text-warm-600 font-bold text-lg mb-4">"{{ editingCategory?.name }}"</p>
        <p class="text-sm text-gray-500">删除后无法恢复，请谨慎操作</p>
      </div>
    </van-dialog>

    <!-- 禁用确认对话框 -->
    <van-dialog teleport="body"
      v-model:show="showDisableConfirm"
      title="确认禁用"
      show-cancel-button
      @confirm="confirmDisable"
      class="dialog-warm"
    >
      <div class="p-6 text-center">
        <div class="w-16 h-16 mx-auto mb-4 rounded-full bg-warm-100 flex items-center justify-center">
          <span class="text-3xl">🔒</span>
        </div>
        <p class="text-gray-800 font-display font-semibold text-base mb-2">确定要禁用系统分类</p>
        <p class="text-warm-600 font-bold text-lg mb-4">"{{ editingCategory?.name }}"</p>
        <p class="text-sm text-gray-500 leading-relaxed">禁用后该分类将不再显示在支出选择列表中，但不会影响其他用户使用。</p>
      </div>
    </van-dialog>
  </div>
</div>
</template>

<script setup lang="ts">
import { categoryApi } from '@/api/category';
import { userCategoryApi } from '@/api/user-category';
import type { CategoryData } from '@/api/category';
import CategoryForm from '@/components/CategoryForm.vue';

const router = useRouter();
const showCategoryForm = ref(false);
const editingCategory = ref<CategoryData | null>(null);
const showDeleteConfirm = ref(false);
const showDisableConfirm = ref(false);

const categories = ref<CategoryData[]>([])
const listLoading = ref(true)

const term = ref('')
const options = ref<CategoryData | null>(null)
const matches = computed(() => categories.value.filter(c => c.name.toLowerCase().includes(term.value.trim().toLowerCase())))
const groups = computed(() => [
  { name: '家庭自定义', items: matches.value.filter(c => !c.isSystem) },
  { name: '系统固定分类', items: matches.value.filter(c => c.isSystem) }
])

const fetchCategories = async () => {
  listLoading.value = true
  try {
    const data = await categoryApi.getList({ type: 'expense' })
    categories.value = data
  } catch (error) {
    console.error('获取分类列表失败:', error)
  } finally {
    listLoading.value = false
  }
}

const handleEdit = (category: CategoryData) => {
  editingCategory.value = category;
  showCategoryForm.value = true;
};

const handleDelete = (category: CategoryData) => {
  editingCategory.value = category;
  showDeleteConfirm.value = true;
};

const confirmDelete = async () => {
  if (!editingCategory.value) return;
  
  try {
    await categoryApi.delete(editingCategory.value.id);
    await fetchCategories();
    showDeleteConfirm.value = false;
    editingCategory.value = null;
  } catch (error) {
    console.error('删除分类失败:', error);
  }
};

const handleSuccess = () => {
  showCategoryForm.value = false;
  editingCategory.value = null;
  fetchCategories();
};

const handleCancel = () => {
  showCategoryForm.value = false;
  editingCategory.value = null;
};

const handleCategoryClick = (category: CategoryData) => {
  router.push({
    path: '/expenses',
    query: { source:'analysis', bucket:category.id }
  });
};

const handleDisableSystemCategory = (category: CategoryData) => {
  if (!category.isSystem) return;
  
  editingCategory.value = category;
  showDisableConfirm.value = true;
};

const confirmDisable = async () => {
  if (!editingCategory.value) return;
  
  try {
    await userCategoryApi.updatePermission(editingCategory.value.id, { isDisabled: true });
    await fetchCategories(); // 重新获取分类列表
    showDisableConfirm.value = false;
    editingCategory.value = null;
    showToast('分类已禁用');
  } catch (error) {
    console.error('禁用分类失败:', error);
    showToast('禁用分类失败');
  }
};

onMounted(() => {
  fetchCategories();
});
</script>

<style scoped>
.category-item :deep(.van-swipe-cell) {
  @apply rounded-2xl overflow-hidden mb-3;
  box-shadow: var(--shadow-sm);
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.category-item :deep(.van-swipe-cell:hover) {
  box-shadow: var(--shadow-md);
  transform: translateY(-2px);
}

.category-item :deep(.van-swipe-cell__right) {
  @apply h-full;
  width: auto;
}

:deep(.van-button--primary) {
  background: var(--forest);
  border: none;
  box-shadow: var(--shadow-warm);
  font-weight: 600;
}

:deep(.van-button--primary:active) {
  background: var(--color-warm-700);
  transform: scale(0.98);
}

/* 对话框样式优化 */
.dialog-warm :deep(.van-dialog__header) {
  @apply text-xl font-display font-bold text-gray-900;
  padding: 1.5rem 1.5rem 0.5rem;
}

.dialog-warm :deep(.van-dialog__content) {
  padding: 0;
}

.dialog-warm :deep(.van-dialog__footer) {
  padding: 1rem 1.5rem 1.5rem;
  border-top: 1px solid var(--color-warm-200);
}

.dialog-warm :deep(.van-button--default) {
  border-color: var(--color-warm-300);
  color: var(--color-warm-700);
  font-weight: 600;
}

.dialog-warm :deep(.van-button--default:active) {
  background: var(--color-warm-50);
  border-color: var(--color-warm-400);
}

.dialog-warm :deep(.van-button--primary) {
  background: var(--forest);
  border: none;
  box-shadow: var(--shadow-warm);
  font-weight: 600;
}

.dialog-warm :deep(.van-button--primary:active) {
  background: var(--color-warm-700);
}
</style>
