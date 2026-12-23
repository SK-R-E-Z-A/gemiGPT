// Direct provider calls from the desktop app. Requests go through Tauri's HTTP
// plugin (native, not the webview), so they bypass browser CORS and the CSP.
import { fetch } from '@tauri-apps/plugin-http'
import type { Message } from '../types'

export interface ProviderResult {
  provider: string
  model: string
  content: string
  prompt_tokens: number
  completion_tokens: number
  success: boolean
  error?: string
}

export const OPENAI_MODEL = 'gpt-4o-mini'
export const GEMINI_MODEL = 'gemini-2.0-flash'

type ChatMessage = Pick<Message, 'role' | 'content'>

export async function callOpenAI(
  apiKey: string,
  messages: ChatMessage[],
  temperature = 0.7,
  maxTokens = 1500,
): Promise<ProviderResult> {
  const base: ProviderResult = {
    provider: 'openai', model: OPENAI_MODEL, content: '',
    prompt_tokens: 0, completion_tokens: 0, success: false,
  }
  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: OPENAI_MODEL, messages, temperature, max_tokens: maxTokens }),
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      return { ...base, error: `OpenAI error ${res.status}: ${text.slice(0, 300)}` }
    }
    const data = await res.json()
    const content = data?.choices?.[0]?.message?.content ?? ''
    return {
      ...base,
      content,
      prompt_tokens: data?.usage?.prompt_tokens ?? 0,
      completion_tokens: data?.usage?.completion_tokens ?? 0,
      success: Boolean(content),
      error: content ? undefined : 'OpenAI returned no content',
    }
  } catch (err) {
    return { ...base, error: err instanceof Error ? err.message : 'OpenAI request failed' }
  }
}

export async function callGemini(
  apiKey: string,
  messages: ChatMessage[],
  temperature = 0.7,
  maxTokens = 1500,
): Promise<ProviderResult> {
  const base: ProviderResult = {
    provider: 'gemini', model: GEMINI_MODEL, content: '',
    prompt_tokens: 0, completion_tokens: 0, success: false,
  }
  try {
    const systemParts = messages.filter((m) => (m.role as string) === 'system').map((m) => m.content)
    const turns = messages.filter((m) => m.role === 'user' || m.role === 'assistant')
    const payload: Record<string, unknown> = {
      contents: turns.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      })),
      generationConfig: { temperature, maxOutputTokens: maxTokens },
    }
    if (systemParts.length) payload.systemInstruction = { parts: [{ text: systemParts.join('\n') }] }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      return { ...base, error: `Gemini error ${res.status}: ${text.slice(0, 300)}` }
    }
    const data = await res.json()
    const parts = data?.candidates?.[0]?.content?.parts ?? []
    const content = parts.map((p: { text?: string }) => p.text ?? '').join('')
    return {
      ...base,
      content,
      prompt_tokens: data?.usageMetadata?.promptTokenCount ?? 0,
      completion_tokens: data?.usageMetadata?.candidatesTokenCount ?? 0,
      success: Boolean(content),
      error: content ? undefined : 'Gemini returned no candidates',
    }
  } catch (err) {
    return { ...base, error: err instanceof Error ? err.message : 'Gemini request failed' }
  }
}
