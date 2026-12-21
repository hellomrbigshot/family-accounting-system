<template>
  <div class="bg-white rounded-2xl shadow-warm">
    <div class="manager">
      <div class="manager-head">
        <input v-model="term" aria-label="搜索标签" type="search" :placeholder="'搜索 ' + visibleTags.length + ' 个标签'"/>
        <button @click="editingTag=undefined; showTagForm=true">＋ 新建标签</button>
      </div>
      <h2>支出标签 <small>{{ matches.length }}</small></h2>
      <p v-if="term && visibleTags.length && !matches.length" class="manager-empty">没有匹配的标签</p>
      <div v-if="listLoading" class="space-y-3" aria-busy="true">
        <van-skeleton
          v-for="n in 5"
          :key="n"
          title
          :row="1"
          class="rounded-xl overflow-hidden"
        />
      </div>
      <div v-else class="manager-grid">
      <van-swipe-cell
        v-for="tag in matches"
        :key="tag.id"
        class="tag-item"
      >
        <div class="manager-row">
          <button class="manager-name" @click="handleTagClick(tag)">
            <div 
              class="w-4 h-4 flex-none rounded-full"
              :style="{ backgroundColor: tag.color }" 
            />
            <div class="min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="font-semibold text-gray-900 font-display">{{ tag.name }}</span>
                <span
                  v-if="tag.type === 'temporary'"
                  class="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold"
                  :class="getTemporaryStatusClass(tag)"
                >
                  {{ getTemporaryStatusText(tag) }}
                </span>
              </div>
              <div v-if="tag.type === 'temporary'" class="text-xs text-gray-500 mt-1">
                {{ tag.startDate }} 至 {{ tag.endDate }}
                <span v-if="tag.autoApply !== false"> · 自动选中</span>
              </div>
            </div>
          </button>
          <button class="manager-options" :aria-label="tag.name+'的操作'" @click="options=tag"><van-icon name="ellipsis" size="22"/></button>
        </div>
        <template #right>
          <div class="flex h-full ml-[2px]">
            <div
              class="h-full flex-1 cursor-pointer text-white whitespace-nowrap flex items-center justify-center transition-all duration-200 bg-gradient-to-r from-warm-500 to-warm-600 hover:from-warm-600 hover:to-warm-700 font-medium shadow-md"
              @click="handleEdit(tag)"
            >
              编辑
            </div>
            <div
              class="h-full flex-1 cursor-pointer text-white whitespace-nowrap flex items-center justify-center transition-all duration-200 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 font-medium shadow-md"
              @click="handleDelete(tag)"
            >
              删除
            </div>
          </div>
        </template>
      </van-swipe-cell>
      
      <!-- 空状态 -->
      <div v-if="visibleTags.length === 0" class="p-12 text-center">
        <div class="w-16 h-16 mx-auto mb-4 rounded-full bg-warm-100 flex items-center justify-center">
          <span class="text-3xl">🏷️</span>
        </div>
        <p class="text-gray-500 font-medium">暂无标签</p>
        <p class="text-sm text-gray-400 mt-2">点击右上角按钮创建标签</p>
      </div>
      </div>
    </div>

    <van-action-sheet teleport="body" :show="!!options" :title="options?.name" cancel-text="取消" @update:show="open => { if (!open) options=null }">
      <div v-if="options" class="manager-sheet">
        <button @click="handleTagClick(options)">查看支出</button>
        <button @click="handleEdit(options); options=null">编辑</button>
        <button @click="handleDelete(options); options=null">删除</button>
      </div>
    </van-action-sheet>
    <!-- 标签表单弹窗 -->
    <tag-form
      v-model:show="showTagForm"
      :tag="editingTag"
      @success="handleFormSuccess"
      @cancel="handleFormCancel"
    />

    <!-- 删除确认对话框 -->
    <van-dialog teleport="body"
      v-model:show="showDeleteConfirm"
      title="确认删除"
      show-cancel-button
      @confirm="confirmDelete"
      class="[&_.van-dialog__header]:text-lg [&_.van-dialog__header]:font-medium"
    >
      <div class="p-4">
        <p class="text-gray-700">确定要删除标签 "{{ deletingTag?.name }}" 吗？</p>
      </div>
    </van-dialog>
  </div>
</template>

<script setup lang="ts">
import { useTagStore } from '@/stores/tag';
import type { TagData } from '@/api/tag';
import TagForm from './TagForm.vue';
import dayjs from '@/utils/dayjs';

const router = useRouter();
const tagStore = useTagStore();

const showTagForm = ref(false);
const editingTag = ref<TagData | undefined>(undefined);
const showDeleteConfirm = ref(false);
const deletingTag = ref<TagData | undefined>();
const listLoading = ref(true)

const visibleTags = computed(() => tagStore.tags.filter(tag => !tag.archived));

const term = ref('')
const options = ref<TagData | null>(null)
const matches = computed(() => visibleTags.value.filter(t => t.name.toLowerCase().includes(term.value.trim().toLowerCase())))

const getTemporaryStatusText = (tag: TagData) => {
  const today = dayjs().startOf('day');
  if (tag.startDate && today.isBefore(dayjs(tag.startDate).startOf('day'))) return '即将生效';
  if (tag.endDate && today.isAfter(dayjs(tag.endDate).startOf('day'))) return '已过期';
  return '生效中';
};

const getTemporaryStatusClass = (tag: TagData) => {
  const status = getTemporaryStatusText(tag);
  if (status === '生效中') return 'bg-green-100 text-green-700';
  if (status === '即将生效') return 'bg-blue-100 text-blue-700';
  return 'bg-gray-200 text-gray-600';
};

// 初始化数据
const initData = async () => {
  listLoading.value = true
  try {
    await tagStore.fetchTags()
  } catch (error) {
    console.error('Failed to fetch tags:', error)
    showToast({
      message: '加载标签数据失败',
      type: 'fail'
    })
  } finally {
    listLoading.value = false
  }
}

const handleEdit = (tag: TagData) => {
  editingTag.value = tag;
  showTagForm.value = true;
};

const handleTagClick = (tag: TagData) => {
  router.push({
    path: '/expenses',
    query: { source:'tag', tag:tag.id }
  });
};

const handleDelete = (tag: TagData) => {
  deletingTag.value = tag;
  showDeleteConfirm.value = true;
};

const handleFormSuccess = async () => {
  showTagForm.value = false;
  editingTag.value = undefined;
  await initData();
};

const handleFormCancel = () => {
  showTagForm.value = false;
  editingTag.value = undefined;
};

const confirmDelete = async () => {
  if (!deletingTag.value) return;

  try {
    await tagStore.deleteTag(deletingTag.value.id);
    showDeleteConfirm.value = false;
    deletingTag.value = undefined;
    showToast({
      message: '删除成功',
      type: 'success'
    });
    await initData();
  } catch (error) {
    console.error('Failed to delete tag:', error);
    showToast({
      message: '删除失败',
      type: 'fail'
    });
  }
};

onMounted(() => {
  initData();

});
</script>

<style scoped>
.tag-item :deep(.van-swipe-cell) {
  @apply rounded-xl overflow-hidden mb-3;
  box-shadow: var(--shadow-sm);
  transition: all 0.2s ease;
}

.tag-item :deep(.van-swipe-cell:hover) {
  box-shadow: var(--shadow-md);
}

.tag-item :deep(.van-swipe-cell__right) {
  @apply h-full;
  width: 130px;
}

:deep(.van-button--primary) {
  background: var(--forest);
  border: none;
  box-shadow: var(--shadow-warm);
}

:deep(.van-button--primary:active) {
  background: var(--color-warm-700);
}
</style>
