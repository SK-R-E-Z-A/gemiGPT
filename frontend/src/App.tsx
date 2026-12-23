import { useEffect, useRef, useState } from 'react'
import { Sidebar } from './components/Sidebar'
import { ChatWindow } from './components/ChatWindow'
import { SettingsModal } from './components/SettingsModal'
import type { Message, Conversation } from './types'
import { callOpenAI, callGemini } from './lib/providers'
import { synthesize } from './lib/synthesize'
import { loadKeys, saveKeys, loadChats, saveChats, type ApiKeys } from './lib/storage'

function freshChat(): { conv: Conversation; id: number } {
  const id = Date.now()
  return { id, conv: { id, title: 'New Conversation', updated_at: new Date().toISOString() } }
}

export function App() {
  const initial = loadChats()
  const [conversations, setConversations] = useState<Conversation[]>(initial.conversations)
  const [messagesPerChat, setMessagesPerChat] = useState<Record<number, Message[]>>(initial.messages)
  const [activeId, setActiveId] = useState<number | null>(initial.conversations[0]?.id ?? null)
  const [apiKeys, setApiKeys] = useState<ApiKeys>(() => loadKeys())
  const [loading, setLoading] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const didInit = useRef(false)

  const messages = activeId !== null ? messagesPerChat[activeId] || [] : []
  const hasKey = Boolean(apiKeys.openai || apiKeys.gemini)

  // First launch: ensure there's a chat to type in, and nudge for keys if none.
  useEffect(() => {
    if (didInit.current) return
    didInit.current = true
    if (conversations.length === 0) {
      const { conv, id } = freshChat()
      setConversations([conv])
      setMessagesPerChat({ [id]: [] })
      setActiveId(id)
    }
    if (!apiKeys.openai && !apiKeys.gemini) setShowSettings(true)
  }, [conversations.length, apiKeys])

  // Persist chats on every change.
  useEffect(() => {
    saveChats({ conversations, messages: messagesPerChat })
  }, [conversations, messagesPerChat])

  const handleNewChat = () => {
    const { conv, id } = freshChat()
    setConversations((prev) => [conv, ...prev])
    setActiveId(id)
    setMessagesPerChat((prev) => ({ ...prev, [id]: [] }))
  }

  const handleSelectChat = (id: number) => setActiveId(id)

  const handleRenameChat = (id: number, newTitle: string) => {
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, title: newTitle } : c)))
  }

  const handleDeleteChat = (id: number) => {
    setConversations((prev) => {
      const filtered = prev.filter((c) => c.id !== id)
      if (activeId === id) setActiveId(filtered.length > 0 ? filtered[0].id : null)
      return filtered
    })
    setMessagesPerChat((prev) => {
      const copy = { ...prev }
      delete copy[id]
      return copy
    })
  }

  const handleSendMessage = async (content: string) => {
    if (activeId === null || loading) return

    if (!hasKey) {
      setShowSettings(true)
      return
    }

    const userMessage: Message = { role: 'user', content }
    const history = [...messages, userMessage]
    setMessagesPerChat((prev) => ({ ...prev, [activeId]: history }))

    if (messages.length === 0) {
      const title = content.slice(0, 40) + (content.length > 40 ? '…' : '')
      setConversations((prev) =>
        prev.map((c) => (c.id === activeId ? { ...c, title, updated_at: new Date().toISOString() } : c)),
      )
    }

    setLoading(true)
    try {
      const turns = history.map((m) => ({ role: m.role, content: m.content }))
      const calls = []
      if (apiKeys.openai) calls.push(callOpenAI(apiKeys.openai, turns))
      if (apiKeys.gemini) calls.push(callGemini(apiKeys.gemini, turns))
      const results = await Promise.all(calls)
      const synthesis = synthesize(results)

      const assistantMessage: Message = {
        role: 'assistant',
        content: synthesis.unified || synthesis.degraded_reason || 'No answer returned.',
        synthesis: {
          unified: synthesis.unified,
          degraded: synthesis.degraded,
          per_provider: synthesis.per_provider,
          failed_providers: synthesis.failed_providers,
        },
      }
      setMessagesPerChat((prev) => ({ ...prev, [activeId]: [...(prev[activeId] || []), assistantMessage] }))
    } catch (err) {
      const errorMessage: Message = {
        role: 'assistant',
        content: `Something went wrong: ${err instanceof Error ? err.message : 'unknown error'}.`,
      }
      setMessagesPerChat((prev) => ({ ...prev, [activeId]: [...(prev[activeId] || []), errorMessage] }))
    } finally {
      setLoading(false)
    }
  }

  const handleSaveCredentials = (credentials: { openai_key: string; gemini_key: string }) => {
    // Only overwrite a provider's key when a new value is supplied (blank keeps the old one).
    const next: ApiKeys = {
      openai: credentials.openai_key.trim() || apiKeys.openai,
      gemini: credentials.gemini_key.trim() || apiKeys.gemini,
    }
    setApiKeys(next)
    saveKeys(next)
    setShowSettings(false)
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-gray-950 font-sans">
      <Sidebar
        conversations={conversations}
        activeId={activeId}
        onSelect={handleSelectChat}
        onNewChat={handleNewChat}
        onOpenSettings={() => setShowSettings(true)}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onRenameChat={handleRenameChat}
        onDeleteChat={handleDeleteChat}
      />
      <ChatWindow
        messages={messages}
        onSendMessage={handleSendMessage}
        loading={loading}
        onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
      />
      {showSettings && (
        <SettingsModal onClose={() => setShowSettings(false)} onSave={handleSaveCredentials} />
      )}
    </div>
  )
}

export default App
