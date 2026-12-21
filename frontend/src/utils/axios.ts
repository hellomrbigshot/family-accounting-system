import axios from 'axios';
import { useAuthStore } from '@/stores/auth';

declare module 'axios' {
  interface AxiosRequestConfig {
    sessionToken?: string
  }
}

const instance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json'
  }
});

// 请求拦截器
instance.interceptors.request.use(
  (config) => {
    const authStore = useAuthStore();
    const token = authStore.getTokenFromCookie();
    if (config.sessionToken && config.sessionToken !== token) {
      throw new axios.CanceledError('登录状态已变化')
    }
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// 响应拦截器
instance.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error) => {
    if (axios.isCancel(error)) return Promise.reject(error)
    if (error.response) {
      const { status } = error.response;
      const { message } = error.response?.data || {}
      const authStore = useAuthStore();

      if (status === 401 && (error.config?.sessionToken ||
          error.config?.headers?.Authorization !== `Bearer ${authStore.getTokenFromCookie()}`)) {
        showToast('登录状态已变化，请刷新页面')
        return Promise.reject(error)
      }
      if (status === 401 && !error.config?.url?.startsWith('/auth/')) {
        try {
          await authStore.refreshAccessToken();
          const config = error.config;
          config.headers.Authorization = `Bearer ${authStore.token}`;
          return instance(config);
        } catch (refreshError) {
          authStore.logout();
          showToast('登录已过期，请重新登录');
          return Promise.reject(refreshError);
        }
      }
      
      // 显示错误消息，但仍然抛出错误
      if (message) {
        showToast(message);
      } else if (status === 403) {
        showToast('没有权限执行此操作');
      } else if (status === 404) {
        showToast('请求的资源不存在');
      } else if (status === 500) {
        showToast('服务器错误，请稍后重试');
      }
    } else if (error.request) {
      showToast('网络错误，请检查网络连接');
    } else {
      showToast('请求配置错误');
    }

    return Promise.reject(error);
  }
);

export default instance; 