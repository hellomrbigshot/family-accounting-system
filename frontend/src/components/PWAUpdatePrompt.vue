<template>
  <van-popup
    :show="promptVisible"
    :close-on-click-overlay="!updating"
    @update:show="visible => { if (!visible) dismissUpdate() }"
    position="bottom"
    :style="{ height: 'auto' }"
    round
  >
    <div class="p-6">
      <div class="text-center mb-4">
        <img src="/favicon.svg?icon=house-yuan" width="64" height="64" class="mx-auto mb-3" alt="" />
        <h3 class="text-lg font-medium text-gray-900 mb-2">发现新版本</h3>
        <p class="text-sm text-gray-600">
          新版本已下载。立即更新会刷新当前页面。
        </p>
        <p class="text-xs text-gray-500 mt-2">
          当前版本 {{ currentVersion }}<span v-if="newVersion && newVersion !== currentVersion"> → 新版本 {{ newVersion }}</span>
        </p>
      </div>
      
      <div class="flex space-x-3 app-prompt-actions">
        <van-button
          type="default"
          size="large"
          block
          data-testid="pwa-update-dismiss"
          :disabled="updating"
          @click="dismissUpdate"
        >
          稍后更新
        </van-button>
        <van-button
          type="primary"
          size="large"
          block
          @click="activateUpdate"
          :loading="updating"
        >
          {{ updating ? '更新中...' : '立即更新' }}
        </van-button>
      </div>
    </div>
  </van-popup>
</template>

<script setup lang="ts">
import { version as currentVersion } from '@/version.json'
import { e2ePwaState } from '@/e2e/state'
import {
  activateUpdate, checkForUpdate, dismissUpdate, newVersion,
  promptVisible, startUpdateChecks, updating, updateReady
} from '@/composables/usePwaUpdate'

const stopChecks = startUpdateChecks()
onUnmounted(stopChecks)

if (import.meta.env.DEV) {
  watch(() => e2ePwaState.showUpdate, visible => {
    if (visible) {
      newVersion.value = e2ePwaState.updateNewVersion
      updateReady.value = true
      void checkForUpdate()
    } else {
      promptVisible.value = false
    }
  })
  watch(promptVisible, visible => {
    if (!visible) e2ePwaState.showUpdate = false
  })
}
</script>
