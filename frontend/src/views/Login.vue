<template>
  <div class="min-h-screen bg-primary-50 flex items-center justify-center p-4 animate-fade-in">
    <div class="max-w-md w-full">
      <div class="bg-white rounded-3xl shadow-warm-lg p-8 space-y-6 transform transition-all duration-300 hover:shadow-warm-lg card-hover animate-scale-in">
        <div class="text-center space-y-4">
          <img src="/favicon.svg?icon=house-yuan" width="80" height="80" class="mx-auto" alt="" />
          <h2 class="text-3xl font-display font-bold text-primary-600">
            家庭账本
          </h2>
          <p class="text-gray-600 font-medium">
            您的家庭财务管理助手
          </p>
        </div>

        <van-form @submit="handleSubmit" class="space-y-6">
          <van-cell-group inset class="space-y-4">
            <van-field
              v-model="form.roomNumber"
              name="roomNumber"
              label="房间号"
              placeholder="请输入房间号"
              :rules="[{ required: true, message: '请填写房间号' }]"
              class="login-field"
            />
            <van-field
              v-model="form.password"
              type="password"
              name="password"
              label="密码"
              placeholder="请输入密码"
              :rules="[{ required: true, message: '请填写密码' }]"
              class="login-field"
            />
          </van-cell-group>

          <div class="pt-4">
            <van-button
              type="primary"
              native-type="submit"
              block
              :loading="loading"
              class="font-medium rounded-xl"
            >
              {{ loading ? '登录中...' : '登录' }}
            </van-button>
          </div>
        </van-form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore();
const loading = ref(false);

const form = reactive({
  roomNumber: '',
  password: ''
});

const handleSubmit = async () => {
  try {
    loading.value = true;
    await authStore.login(form.roomNumber, form.password);
  } catch (error) {
    console.error('Login failed:', error);
  } finally {
    loading.value = false;
  }
};
</script>

<style scoped>
/* 自定义 Vant 组件样式 */
:deep(.van-cell-group--inset) {
  border-radius: 1rem;
  overflow: hidden;
  background: transparent;
  border: 1px solid var(--color-warm-200);
}

.login-field :deep(.van-field__label) {
  color: var(--color-gray-700);
  font-weight: 600;
  font-family: var(--font-body);
}

.login-field :deep(.van-field__control) {
  color: var(--color-gray-900);
  font-family: var(--font-body);
}

.login-field :deep(.van-field__control:focus) {
  color: var(--color-warm-700);
}

.login-field.van-field {
  background: var(--color-warm-50);
  border-radius: 0.75rem;
  transition: all 0.2s ease;
}

.login-field.van-field:focus-within {
  background: var(--mint);
  box-shadow: 0 0 0 3px rgba(22, 78, 67, 0.1);
}

:deep(.van-button--primary) {
  border: none;
  background: var(--forest);
  border-radius: 14px;
}

:deep(.van-button--primary:active) {
  background: var(--color-warm-700);
}
</style> 