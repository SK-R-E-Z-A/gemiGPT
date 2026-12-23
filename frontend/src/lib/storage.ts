// Local, on-device persistence. Keys and chats never leave this machine except
// as requests to the provider APIs the keys belong to.
import type { Conversation, Message } from '../types'

const KEYS = 'geminigpt.keys'
const CHATS = 'geminigpt.chats'

export interface ApiKeys {
  openai: string
  gemini: string
}

export interface ChatState {
  conversations: Conversation[]
  messages: Record<number, Message[]>
}

export function loadKeys(): ApiKeys {
  try {
    const raw = localStorage.getItem(KEYS)
    if (raw) return { openai: '', gemini: '', ...JSON.parse(raw) }
  } catch { /* ignore corrupt storage */ }
  return { openai: '', gemini: '' }
}

export function saveKeys(keys: ApiKeys): void {
  localStorage.setItem(KEYS, JSON.stringify(keys))
}

export function loadChats(): ChatState {
  try {
    const raw = localStorage.getItem(CHATS)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed.conversations) && parsed.messages) return parsed
    }
  } catch { /* ignore corrupt storage */ }
  return { conversations: [], messages: {} }
}

export function saveChats(state: ChatState): void {
  localStorage.setItem(CHATS, JSON.stringify(state))
}
