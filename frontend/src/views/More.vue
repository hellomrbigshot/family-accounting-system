<template>
  <div class="ledger-page mx-auto px-4 pb-6 pt-2">
    <PageHeader title="更多" />
    <nav class="menu">
      <router-link v-for="entry in links" :key="entry.path" :to="entry.path">
        <van-icon :name="entry.icon" size="21"/>
        <span>{{ entry.name }}<small>{{ entry.description }}</small></span>
        <van-icon name="arrow"/>
      </router-link>
    </nav>
    <div class="version">
      <span>当前版本 v{{ currentVersion }}</span>
      <button :disabled="checking" @click="checkForUpdate(true)">
        {{ checking ? '正在检查…' : updateReady ? '查看更新' : '检查更新' }}
      </button>
    </div>
    <button class="logout" @click="handleLogout">退出登录</button>
  </div>
</template>
<style scoped>
.menu,.logout {background:white;border-radius:20px;margin-top:20px;width:100%;padding:6px 18px}
.menu a {display:flex;align-items:center;gap:15px;padding:16px 0;color:#204c40;font-weight:600}
.menu a>i:first-child {padding:12px;background:#edf4ef;border-radius:15px}
.menu span{flex:1}
.menu small{display:block;font-weight:400;color:var(--muted);margin-top:4px}
.version {display:flex;align-items:center;justify-content:space-between;color:var(--muted);font-size:14px;background:white;border-radius:20px;margin-top:16px;padding:6px 18px}
.version button {min-height:44px;color:var(--forest);font-weight:600}
.logout {padding:15px;color:var(--forest);font-weight:600;background:var(--mint)}
.logout:hover,.logout:active {background:var(--color-warm-200)}
.menu a:hover {background:#f6faf7;border-radius:14px}
@media(min-width:768px){
  .menu {display:grid;grid-template-columns:repeat(3,1fr);padding:14px;gap:10px}
  .menu a {flex-direction:column;align-items:start;position:relative;padding:18px}
  .menu a>i:last-child {position:absolute;top:30px;right:14px}
}
</style>

<script setup lang="ts">
import { version as currentVersion } from '@/version.json'
import { checking, updateReady, checkForUpdate } from '@/composables/usePwaUpdate'
import PageHeader from '@/components/PageHeader.vue'
import { useAuthStore } from '@/stores/auth'

const links = [
  { name:'支出分析',path:'/reports',icon:'chart-trending-o',description:'提问、对比趋势和查看明细' },
  { name:'分类管理',path:'/categories',icon:'apps-o',description:'管理日常支出的用途' },
  { name:'标签管理',path:'/categories?tab=tags',icon:'label-o',description:'整理活动和临时标签' }
]
const authStore = useAuthStore()

const handleLogout = async () => {
  try {
    await showConfirmDialog({
      title: '退出登录',
      message: '确定要退出登录吗？',
      confirmButtonColor: 'var(--forest)',
      cancelButtonColor: 'var(--muted)'
    })
  } catch {
    return
  }

  await authStore.logout()
}
</script>

