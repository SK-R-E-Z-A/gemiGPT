import { useEffect, useState } from 'react'
import { Sidebar } from './components/Sidebar'
import { ChatWindow } from './components/ChatWindow'
import { SettingsModal } from './components/SettingsModal'
import { AuthModal } from './components/AuthModal'
import type { Message, Conversation } from './types'

const API_BASE = import.meta.env.VITE_API_BASE ?? 'http://localhost:8000'

export function App() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeId, setActiveId] = useState<number | null>(null)
  const [messagesPerChat, setMessagesPerChat] = useState<Record<number, Message[]>>({})
  // Maps a local chat id -> the backend conversation id, once the chat is persisted.
  const [serverIds, setServerIds] = useState<Record<number, number>>({})
  const [loading, setLoading] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [authToken, setAuthToken] = useState<string | null>(() => localStorage.getItem('authToken'))
  const [userId, setUserId] = useState<number | null>(() => {
    const stored = localStorage.getItem('userId')
    return stored ? Number(stored) : null
  })
  const [showAuth, setShowAuth] = useState(() => !localStorage.getItem('authToken'))

  const messages = activeId !== null ? messagesPerChat[activeId] || [] : []

  // Load the user's existing conversations from the backend once authenticated.
  useEffect(() => {
    if (!authToken) return
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch(`${API_BASE}/api/v1/chat/conversations`, {
          headers: { Authorization: `Bearer ${authToken}` },
        })
        if (!res.ok) return
        const convs: Conversation[] = await res.json()
        if (cancelled) return
        if (convs.length === 0) {
          // New user with no history — start them in a fresh, unsaved chat.
          const newId = Date.now()
          setConversations([{ id: newId, title: 'New Conversation', updated_at: new Date().toISOString() }])
          setMessagesPerChat({ [newId]: [] })
          setActiveId((prev) => prev ?? newId)
          return
        }
        setConversations(convs)
        // A backend conversation's local id IS its server id.
        setServerIds(Object.fromEntries(convs.map((c) => [c.id, c.id])))
        setActiveId((prev) => prev ?? convs[0].id)
      } catch {
        // Offline / backend down — leave the UI empty; sending will surface the error.
      }
    })()
    return () => {
      cancelled = true
    }
  }, [authToken])

  const handleNewChat = () => {
    const newId = Date.now()
    const newConv: Conversation = {
      id: newId,
      title: 'New Conversation',
      updated_at: new Date().toISOString()
    }
    setConversations([newConv, ...conversations])
    setActiveId(newId)
    setMessagesPerChat((prev) => ({ ...prev, [newId]: [] }))
  }

  const handleSelectChat = (id: number) => {
    setActiveId(id)
    // Lazy-load messages for a persisted chat we haven't fetched yet.
    const serverId = serverIds[id]
    if (serverId && messagesPerChat[id] === undefined && authToken) {
      fetch(`${API_BASE}/api/v1/chat/conversations/${serverId}/messages`, {
        headers: { Authorization: `Bearer ${authToken}` },
      })
        .then((res) => (res.ok ? res.json() : []))
        .then((msgs: Message[]) => {
          setMessagesPerChat((prev) => ({ ...prev, [id]: msgs }))
        })
        .catch(() => {
          setMessagesPerChat((prev) => ({ ...prev, [id]: [] }))
        })
    }
  }

  const handleRenameChat = (id: number, newTitle: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title: newTitle } : c))
    )
  }

  const handleDeleteChat = (id: number) => {
    setConversations((prev) => {
      const filtered = prev.filter((c) => c.id !== id)
      if (activeId === id) {
        setActiveId(filtered.length > 0 ? filtered[0].id : null)
      }
      return filtered
    })
    setMessagesPerChat((prev) => {
      const copy = { ...prev }
      delete copy[id]
      return copy
    })
  }

  const handleSendMessage = async (content: string) => {
    if (activeId === null) return
    if (!authToken) return

    const userMessage: Message = { role: 'user', content }
    const updatedMessages = [...messages, userMessage]

    setMessagesPerChat((prev) => ({
      ...prev,
      [activeId]: updatedMessages,
    }))

    // Update conversation title if it's the first message
    if (messages.length === 0) {
      setConversations((prev) =>
        prev.map((c) => (c.id === activeId ? { ...c, title: content.slice(0, 30) + '...' } : c))
      )
    }

    setLoading(true)

    try {
      const response = await fetch(`${API_BASE}/api/v1/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          // Send the backend conversation id if this chat is already persisted,
          // otherwise null so the backend creates one and returns its id.
          conversation_id: serverIds[activeId] ?? null,
          prompt: content,
        }),
      })

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}))
        throw new Error(errData.detail || `Server error: ${response.status}`)
      }

      const data = await response.json()

      // Remember the backend conversation id so follow-up messages stay in the same thread.
      if (data.conversation_id != null && serverIds[activeId] == null) {
        setServerIds((prev) => ({ ...prev, [activeId]: data.conversation_id }))
      }

      const assistantMessage: Message = {
        role: 'assistant',
        content: data.unified,
        synthesis: {
          unified: data.unified,
          degraded: data.degraded,
          per_provider: data.per_provider,
          failed_providers: data.failed_providers,
        },
      }

      setMessagesPerChat((prev) => ({
        ...prev,
        [activeId]: [...(prev[activeId] || []), assistantMessage],
      }))
    } catch (err: any) {
      const errorMessage: Message = {
        role: 'assistant',
        content: `Error communicating with backend: ${err.message || 'Unknown error'}. Make sure the FastAPI backend is running at http://localhost:8000 and your API keys are configured via settings.`,
      }
      setMessagesPerChat((prev) => ({
        ...prev,
        [activeId]: [...(prev[activeId] || []), errorMessage],
      }))
    } finally {
      setLoading(false)
    }
  }

  const handleSaveCredentials = async (credentials: { openai_key: string; gemini_key: string }) => {
    if (!authToken || userId === null) return
    try {
      const credPayload = []
      if (credentials.openai_key.trim()) {
        credPayload.push({ provider: 'openai', api_key: credentials.openai_key.trim() })
      }
      if (credentials.gemini_key.trim()) {
        credPayload.push({ provider: 'gemini', api_key: credentials.gemini_key.trim() })
      }

      if (credPayload.length === 0) {
        alert('Please enter at least one API key.')
        return
      }

      const res = await fetch(`${API_BASE}/api/v1/credentials`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          user_id: userId,
          credentials: credPayload,
        }),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.detail || 'Failed to save credentials')
      }

      alert('API credentials saved and encrypted successfully!')
      setShowSettings(false)
    } catch (err: any) {
      alert(`Error saving credentials: ${err.message}`)
    }
  }

        return (
    <div className="flex h-screen w-screen overflow-hidden bg-gray-950 font-sans">
      {showAuth && (
        <AuthModal
          onClose={() => setShowAuth(false)}
          onLoginSuccess={(userId, token) => {
            setAuthToken(token);
            setUserId(userId);
            setShowAuth(false);
          }}
        />
      )}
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
        <SettingsModal
          onClose={() => setShowSettings(false)}
          onSave={handleSaveCredentials}
        />
      )}
    </div>
  )
}

export default App
