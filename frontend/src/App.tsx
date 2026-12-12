import { useState, useEffect } from 'react'
import { Sidebar } from './components/Sidebar'
import { ChatWindow } from './components/ChatWindow'
import { SettingsModal } from './components/SettingsModal'
import { AuthModal } from './components/AuthModal'
import type { Message, Conversation } from './types'

const API_BASE = 'http://localhost:8000';

export function App() {
  const [conversations, setConversations] = useState<Conversation[]>([
    { id: 1, title: 'Welcome to GeminiGPT', updated_at: new Date().toISOString() }
  ])
  const [activeId, setActiveId] = useState<number | null>(1)
  const [messagesPerChat, setMessagesPerChat] = useState<Record<number, Message[]>>({
    1: []
  })
  const [loading, setLoading] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [showAuth, setShowAuth] = useState(false)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [userId, setUserId] = useState<number | null>(null);

  useEffect(() => {
    const storedToken = localStorage.getItem('authToken');
    const storedUserId = localStorage.getItem('userId');
    if (storedToken && storedUserId) {
      setAuthToken(storedToken);
      setUserId(Number(storedUserId));
    } else {
      setShowAuth(true);
    }
  }, []);

  const messages = activeId !== null ? messagesPerChat[activeId] || [] : []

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
          user_id: userId,
          conversation_id: activeId,
          prompt: content,
        }),
      })

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}))
        throw new Error(errData.detail || `Server error: ${response.status}`)
      }

      const data = await response.json()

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
