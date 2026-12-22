interface DeepseekChatCompletionResponse {
  choices: Array<{
    finish_reason?: string
    message: {
      content: string | null
    }
  }>
}

export const getDeepseekConfig = () => {
  const baseUrl = (process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com').replace(/\/$/, '')
  const apiKey = process.env.DEEPSEEK_API_KEY

  if (!apiKey) {
    throw new Error('DeepSeek API 未配置，请设置 DEEPSEEK_API_KEY')
  }

  return { baseUrl, apiKey }
}

export async function deepseekChat(
  body: Record<string, unknown>
): Promise<DeepseekChatCompletionResponse> {
  const { baseUrl, apiKey } = getDeepseekConfig()

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    signal: AbortSignal.timeout(20000),
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`DeepSeek API 请求失败: ${response.status} ${errorText}`)
  }

  return response.json() as Promise<DeepseekChatCompletionResponse>
}
