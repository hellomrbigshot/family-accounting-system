const TARGET_SAMPLE_RATE = 16000;

const mergeFloat32Arrays = (chunks: Float32Array[]): Float32Array => {
  const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const merged = new Float32Array(totalLength);
  let offset = 0;

  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }

  return merged;
};

const downsampleBuffer = (buffer: Float32Array, inputSampleRate: number, outputSampleRate: number) => {
  if (outputSampleRate === inputSampleRate) {
    return buffer;
  }

  const sampleRateRatio = inputSampleRate / outputSampleRate;
  const newLength = Math.round(buffer.length / sampleRateRatio);
  const result = new Float32Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;

  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * sampleRateRatio);
    let accum = 0;
    let count = 0;

    for (let index = offsetBuffer; index < nextOffsetBuffer && index < buffer.length; index += 1) {
      accum += buffer[index];
      count += 1;
    }

    result[offsetResult] = count > 0 ? accum / count : 0;
    offsetResult += 1;
    offsetBuffer = nextOffsetBuffer;
  }

  return result;
};

const encodeWav = (samples: Float32Array, sampleRate: number): Blob => {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, value: string) => {
    for (let index = 0; index < value.length; index += 1) {
      view.setUint8(offset + index, value.charCodeAt(index));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let index = 0; index < samples.length; index += 1) {
    const sample = Math.max(-1, Math.min(1, samples[index]));
    view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    offset += 2;
  }

  return new Blob([view], { type: 'audio/wav' });
};

export function useVoiceRecorder(onLimit: () => void) {
  const remaining = ref(30)
  let timer: number | undefined
  let deadline = 0
  const atLimit = () => performance.now() >= deadline
  let starting = false
  let disposed = false
  const isRecording = ref(false);
  const isSupported = typeof window !== 'undefined'
    && !!navigator.mediaDevices?.getUserMedia
    && typeof AudioContext !== 'undefined';

  let audioContext: AudioContext | null = null;
  let mediaStream: MediaStream | null = null;
  let processor: ScriptProcessorNode | null = null;
  let source: MediaStreamAudioSourceNode | null = null;
  let chunks: Float32Array[] = [];

  const cleanup = async () => {
    window.clearInterval(timer)
    isRecording.value = false
    processor?.disconnect();
    source?.disconnect();
    mediaStream?.getTracks().forEach((track) => track.stop());
    const closing = audioContext

    processor = null;
    source = null;
    mediaStream = null;
    audioContext = null;
    chunks = []
    if (closing && closing.state !== 'closed') await closing.close()
  };

  const start = async () => {
    if (!isSupported) {
      throw new Error('当前浏览器不支持录音');
    }

    if (isRecording.value || starting) {
      return;
    }

    starting = true
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (disposed) return await cleanup()
      audioContext = new AudioContext();
      source = audioContext.createMediaStreamSource(mediaStream);
      processor = audioContext.createScriptProcessor(4096, 1, 1);
      chunks = [];

      processor.onaudioprocess = (event) => {
        chunks.push(new Float32Array(event.inputBuffer.getChannelData(0)));
      };

      source.connect(processor);
      processor.connect(audioContext.destination);
      isRecording.value = true
      remaining.value = 30
      deadline = performance.now() + 30000
      timer = window.setInterval(() => {
        remaining.value = Math.max(0, Math.ceil((deadline - performance.now()) / 1000))
        if (!remaining.value) {
          window.clearInterval(timer)
          onLimit()
        }
      }, 100)
    } catch (error) {
      await cleanup()
      throw error
    } finally {
      starting = false
    }
  };

  const stop = async (): Promise<Blob> => {
    if (!isRecording.value || !audioContext) {
      throw new Error('当前没有进行中的录音');
    }

    const sampleRate = audioContext.sampleRate;
    const merged = mergeFloat32Arrays(chunks);
    const downsampled = downsampleBuffer(merged, sampleRate, TARGET_SAMPLE_RATE);
    const wavBlob = encodeWav(downsampled.subarray(0, 30 * TARGET_SAMPLE_RATE), TARGET_SAMPLE_RATE);

    await cleanup();
    return wavBlob;
  };

  const cancel = async () => {
    await cleanup();
  };

  onBeforeUnmount(() => {
    disposed = true
    void cleanup();
  });

  return {
    atLimit,
    remaining,
    isRecording,
    isSupported,
    start,
    stop,
    cancel,
  };
}
