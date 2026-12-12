export interface Message {
  role: 'user' | 'assistant'
  content: string
  synthesis?: {
    unified: string
    degraded: boolean
    per_provider: Array<{
      provider: string
      model: string
      content: string
      prompt_tokens: number
      completion_tokens: number
      success: boolean
      error?: string
    }>
    failed_providers: Array<{
      provider: string
      error: string
    }>
  }
}

export interface Conversation {
  id: number
  title: string
  updated_at: string
}
