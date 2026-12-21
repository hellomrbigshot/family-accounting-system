import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '@/stores/auth';

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      component: () => import('@/layouts/MainLayout.vue'),
      children: [
        {
          path: '',
          name: 'home',
          component: () => import('@/views/Home.vue'),
          meta: {
            requiresAuth: true
          }
        },
        {
          path: 'expenses',
          name: 'expenses',
          component: () => import('@/views/Expenses.vue'),
          meta: {
            requiresAuth: true
          }
        },
        {
          path: 'calendar',
          name: 'calendar',
          component: () => import('@/views/Calendar.vue'),
          meta: {
            requiresAuth: true
          }
        },
        {
          path: 'categories',
          name: 'categories',
          component: () => import('@/views/Categories.vue'),
          meta: {
            requiresAuth: true
          }
        },
        {
          path: 'reports',
          name: 'reports',
          component: () => import('@/views/Reports.vue'),
          meta: {
            requiresAuth: true
          }
        },
        {
          path: 'more',
          name: 'more',
          component: () => import('@/views/More.vue'),
          meta: {
            requiresAuth: true
          }
        }
      ]
    },
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/Login.vue'),
      meta: {
        requiresAuth: false
      }
    },
    {
      path: '/register',
      name: 'register',
      component: () => import('@/views/Register.vue'),
      meta: {
        requiresAuth: false
      }
    }
  ]
});

// 首次直接打开首页也要先加载当前家庭。
router.beforeEach(async to => {
  const authenticated = await useAuthStore().isAuthenticated()
  if (to.meta.requiresAuth && !authenticated) return '/login'
  if (authenticated && (to.name === 'login' || to.name === 'register')) return '/'
})

export default router
