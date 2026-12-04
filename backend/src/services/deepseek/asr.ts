import { getDeepseekConfig } from './client'

const looksLikeWav = (buffer: Buffer) =>
  buffer.length >= 12
  && buffer.toString('ascii', 0, 4) === 'RIFF'
  && buffer.toString('ascii', 8, 12) === 'WAVE'

export async function transcribeAudio(
  audioBuffer: Buffer,
  mimeType = 'audio/wav'
): Promise<string> {
  const { baseUrl, apiKey } = getDeepseekConfig()
  const isWav = mimeType.includes('wav') || looksLikeWav(audioBuffer)
  const isOpus = mimeType.includes('ogg') || mimeType.includes('opus')

  if (!isWav && !isOpus) {
    throw new Error('DeepSeek ASR 仅支持 WAV 或 Ogg Opus，请使用应用内录音')
  }

  const filename = isWav ? 'speech.wav' : 'speech.ogg'
  const type = isWav ? 'audio/wav' : 'audio/ogg'
  const form = new FormData()
  form.append('file', new File([new Uint8Array(audioBuffer)], filename, { type }))

  const response = await fetch(`${baseUrl}/v1/tools/asr`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: form,
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`DeepSeek ASR 请求失败: ${response.status} ${errorText}`)
  }

  const result = await response.json() as { text?: string }
  const finalText = (result.text || '').trim()

  if (!finalText) {
    throw new Error('未能识别语音内容，请重试')
  }

  return finalText
}
