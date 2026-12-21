<template>
  <button type="button" data-testid="voice-form" :disabled="processing" @click="handleClick">
    <van-icon name="audio" /> 语音填表
  </button>
  <VoiceRecordingOverlay
    :show="isRecording || processing"
    :is-recording="isRecording"
    :processing="processing"
    @finish="handleFinishRecording"
  />
</template>

<script setup lang="ts">
import { useVoiceExpenseRecording } from '@/composables/useVoiceExpenseRecording';
import type { VoiceExpenseResult } from '@/api/voice';
import VoiceRecordingOverlay from '@/components/VoiceRecordingOverlay.vue';

const emit = defineEmits<{
  (e: 'success', value: VoiceExpenseResult): void;
}>();

const {
  isRecording,
  processing,
  startRecording,
  finishRecording,
} = useVoiceExpenseRecording();

const handleClick = async () => {
  if (processing.value) {
    return;
  }

  if (!isRecording.value) {
    await startRecording();
    return;
  }

  await handleFinishRecording();
};

const handleFinishRecording = async () => {
  const result = await finishRecording();
  if (result) {
    emit('success', result);
  }
};
</script>
