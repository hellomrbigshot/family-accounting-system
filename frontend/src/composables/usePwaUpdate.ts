import { ref } from 'vue'
import { showToast } from 'vant'

const interval = 30 * 60 * 1000
const dismissKey = 'pwa-update-dismissed'
export const updateReady = ref(false)
export const newVersion = ref('')
export const checking = ref(false)
export const updating = ref(false)
export const promptVisible = ref(false)
let registration: ServiceWorkerRegistration | undefined
let retry: number | undefined
let activationTimeout: number | undefined
let dismissedAt = 0

function offerUpdate(manual = false) {
  window.clearTimeout(retry)
  if (!updateReady.value || promptVisible.value || document.hidden) return
  try {
    dismissedAt = Number(localStorage.getItem(dismissKey))
  } catch { /* 隐私模式下只在当前窗口内记住选择 */ }
  if (!manual && new Date(dismissedAt).toDateString() === new Date().toDateString()) return

  const blocked = document.querySelector('[data-update-busy="true"], input:focus, textarea:focus') ||
    Array.from(document.querySelectorAll<HTMLElement>('.van-popup, .van-overlay')).some(el => el.getClientRects().length)
  if (blocked) {
    retry = window.setTimeout(() => offerUpdate(manual), 1500)
    return
  }
  promptVisible.value = true
}

export function dismissUpdate() {
  if (updating.value) return
  promptVisible.value = false
  dismissedAt = Date.now()
  try { localStorage.setItem(dismissKey, String(dismissedAt)) } catch { /* 仅当前窗口 */ }
}

function readVersion(worker: ServiceWorker) {
  const channel = new MessageChannel()
  channel.port1.onmessage = event => {
    if (registration?.waiting === worker && typeof event.data === 'string') newVersion.value = event.data
    channel.port1.close()
  }
  worker.postMessage({ type: 'GET_VERSION' }, [channel.port2])
  window.setTimeout(() => channel.port1.close(), 3000)
}

function syncWaiting() {
  updateReady.value = !!registration?.waiting && !!registration.active
  newVersion.value = ''
  if (updateReady.value && registration?.waiting) {
    readVersion(registration.waiting)
    offerUpdate()
  } else if (!updating.value) {
    promptVisible.value = false
  }
}

function trackInstall() {
  const worker = registration?.installing
  if (!worker) return
  worker.addEventListener('statechange', () => {
    if (worker.state === 'installed' || worker.state === 'redundant') syncWaiting()
  })
}

export async function checkForUpdate(manual = false) {
  if (checking.value || updating.value) return
  if (updateReady.value && (import.meta.env.DEV || registration?.waiting)) {
    offerUpdate(manual)
    return
  }
  if (!navigator.onLine || !('serviceWorker' in navigator) || import.meta.env.DEV) {
    if (manual) showToast(!navigator.onLine ? '当前离线，请联网后重试' : '当前环境不支持检查更新')
    return
  }
  checking.value = true
  try {
    if (!registration) {
      registration = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
      registration.addEventListener('updatefound', trackInstall)
      trackInstall()
    } else if (!registration.installing) {
      await registration.update()
    }
    syncWaiting()
    if (manual) {
      if (updateReady.value) offerUpdate(true)
      else showToast(registration.installing ? '正在下载，完成后会提示你' : '已是最新版本')
    }
  } catch {
    if (manual) showToast('检查失败，请稍后重试')
  } finally {
    checking.value = false
  }
}

function onControllerChange() {
  if (updating.value) {
    window.clearTimeout(activationTimeout)
    window.location.reload()
  } else {
    // 首次安装或其他窗口确认更新时，保留本页的输入和录音。
    syncWaiting()
  }
}

export function activateUpdate() {
  if (updating.value) return
  const worker = registration?.waiting
  if (!worker) {
    showToast(import.meta.env.DEV ? '开发环境仅预览更新提示' : '更新状态已变化，请重新检查')
    syncWaiting()
    return
  }
  updating.value = true
  activationTimeout = window.setTimeout(() => {
    updating.value = false
    syncWaiting()
    showToast('更新未完成，请重试')
  }, 10000)
  worker.postMessage({ type: 'SKIP_WAITING' })
}

export function startUpdateChecks() {
  const check = () => { if (!document.hidden) void checkForUpdate() }
  check()
  document.addEventListener('visibilitychange', check)
  window.addEventListener('online', check)
  navigator.serviceWorker?.addEventListener('controllerchange', onControllerChange)
  const timer = window.setInterval(check, interval)
  return () => {
    document.removeEventListener('visibilitychange', check)
    window.removeEventListener('online', check)
    navigator.serviceWorker?.removeEventListener('controllerchange', onControllerChange)
    registration?.removeEventListener('updatefound', trackInstall)
    registration = undefined
    window.clearTimeout(retry)
    window.clearTimeout(activationTimeout)
    window.clearInterval(timer)
  }
}
