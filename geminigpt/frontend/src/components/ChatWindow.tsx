import React, { useState, useRef, useEffect } from 'react'
import { Send, Bot, User, Sparkles, Cpu, AlertCircle, CheckCircle2, Layers, Menu } from 'lucide-react'
import type { Message } from '../types'

interface ChatWindowProps {
  messages: Message[]
  onSendMessage: (content: string) => void
  loading: boolean
  onToggleSidebar: () => void
}

export const ChatWindow: React.FC<ChatWindowProps> = ({
  messages,
  onSendMessage,
  loading,
  onToggleSidebar,
}) => {
  const [input, setInput] = useState('')
  const [activeTabPerMessage, setActiveTabPerMessage] = useState<Record<number, string>>({})
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages, loading])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim() || loading) return
    onSendMessage(input)
    setInput('')
  }

  const setTab = (msgIndex: number, tab: string) => {
    setActiveTabPerMessage((prev) => ({ ...prev, [msgIndex]: tab }))
  }

  return (
    <div className="flex-1 flex flex-col h-screen bg-black text-gray-100 overflow-hidden">
      {/* Top Navbar */}
      <header data-tauri-drag-region className="h-14 border-b border-gray-800 bg-black backdrop-blur flex items-center justify-between px-4 z-10">
        <div className="flex items-center">
          <button
            onClick={onToggleSidebar}
            className="md:hidden text-gray-400 hover:text-white mr-3"
          >
            <Menu className="w-6 h-6" />
          </button>
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-1.5 bg-red-950/80 border border-red-800 text-red-300 px-3 py-1 rounded-full text-xs font-medium">
              <Cpu className="w-3.5 h-3.5" />
              <span>Dual-Model Parallel Dispatch</span>
            </div>
            <span className="text-gray-500 hidden sm:inline">•</span>
            <span className="text-xs text-gray-400 hidden sm:inline">OpenAI (GPT-4o) + Google Gemini (1.5 Pro)</span>
          </div>
        </div>
        <div className="flex items-center space-x-2 text-xs text-emerald-400 bg-emerald-950/40 border border-emerald-900 px-2.5 py-1 rounded-md">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Deterministic Synthesis Active</span>
        </div>
      </header>

      {/* Message Feed */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-red-600/10 border border-red-500/20 flex items-center justify-center text-red-400">
              <Cpu className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-white">Welcome to GeminiGPT</h2>
            <p className="text-sm text-gray-400">
              Ask any question or submit a prompt. GeminiGPT dispatches your request concurrently to multiple frontier AI models, verifies results, and synthesizes a unified, robust answer.
            </p>
          </div>
        ) : (
          messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex space-x-4 max-w-4xl mx-auto ${
                msg.role === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
              {msg.role === 'assistant' && (
                <div className="w-8 h-8 rounded-lg bg-red-600 flex items-center justify-center text-white shrink-0 mt-1 shadow-md shadow-red-900/30">
                  <Bot className="w-5 h-5" />
                </div>
              )}

              <div
                className={`flex-1 rounded-2xl p-5 ${
                  msg.role === 'user'
                    ? 'bg-red-600 text-white max-w-xl rounded-tr-none'
                    : 'bg-black border border-gray-800 text-gray-200 rounded-tl-none shadow-lg'
                }`}
              >
                {msg.role === 'user' ? (
                  <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                ) : (
                  <div className="space-y-4">
                    {/* Synthesis Unified Answer */}
                    <div className="prose prose-invert max-w-none text-gray-200">
                      <div className="text-xs uppercase font-bold tracking-wider text-red-400 mb-1.5 flex items-center space-x-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Unified Synthesis</span>
                      </div>
                      <div className="whitespace-pre-wrap leading-relaxed bg-black p-4 rounded-xl border border-gray-800">
                        {msg.content}
                      </div>
                    </div>

                    {/* Per-Provider Perspective Breakdown */}
                    {msg.synthesis && msg.synthesis.per_provider && msg.synthesis.per_provider.length > 0 && (
                      <div className="mt-4 pt-4 border-t border-gray-800">
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-xs font-semibold text-gray-400 flex items-center space-x-1.5">
                            <Layers className="w-3.5 h-3.5 text-red-400" />
                            <span>Individual Model Perspectives</span>
                          </span>
                          <div className="flex space-x-1 bg-black p-1 rounded-lg border border-gray-800">
                            {msg.synthesis.per_provider.map((p) => {
                              const tabKey = p.provider
                              const currentTab = activeTabPerMessage[idx] || msg.synthesis?.per_provider[0]?.provider
                              const isActive = currentTab === tabKey
                              return (
                                <button
                                  key={p.provider}
                                  onClick={() => setTab(idx, tabKey)}
                                  className={`text-xs px-3 py-1 rounded-md font-medium transition-colors ${
                                    isActive
                                      ? 'bg-red-600 text-white shadow'
                                      : 'text-gray-400 hover:text-gray-200'
                                  }`}
                                >
                                  {p.provider.toUpperCase()} ({p.model})
                                </button>
                              )
                            })}
                          </div>
                        </div>

                        {/* Active Provider Tab Content */}
                        {(() => {
                          const currentTab = activeTabPerMessage[idx] || msg.synthesis?.per_provider[0]?.provider
                          const providerData = msg.synthesis.per_provider.find((p) => p.provider === currentTab)
                          if (!providerData) return null

                          return (
                            <div className="bg-black border border-gray-800/80 rounded-xl p-4 text-sm space-y-2">
                              <div className="flex items-center justify-between text-xs text-gray-400 border-b border-gray-800/60 pb-2">
                                <span className="font-medium text-gray-300 flex items-center space-x-1">
                                  {providerData.success ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                                  ) : (
                                    <AlertCircle className="w-3.5 h-3.5 text-red-400" />
                                  )}
                                  <span>{providerData.provider} / {providerData.model}</span>
                                </span>
                                <span>
                                  Tokens: {providerData.prompt_tokens} in / {providerData.completion_tokens} out
                                </span>
                              </div>
                              <p className="whitespace-pre-wrap text-gray-300 pt-1">
                                {providerData.content || providerData.error || 'No content returned.'}
                              </p>
                            </div>
                          )
                        })()}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {msg.role === 'user' && (
                <div className="w-8 h-8 rounded-lg bg-gray-800 flex items-center justify-center text-gray-300 shrink-0 mt-1 border border-gray-700">
                  <User className="w-5 h-5" />
                </div>
              )}
            </div>
          ))
        )}

        {loading && (
          <div className="flex space-x-4 max-w-4xl mx-auto justify-start animate-pulse">
            <div className="w-8 h-8 rounded-lg bg-red-600/50 flex items-center justify-center text-white shrink-0 mt-1">
              <Bot className="w-5 h-5" />
            </div>
            <div className="bg-black border border-gray-800 p-5 rounded-2xl rounded-tl-none flex items-center space-x-3 text-gray-400">
              <div className="w-4 h-4 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-sm font-medium">Dispatching parallel queries to OpenAI & Gemini, synthesizing results...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Box */}
      <div className="p-4 border-t border-gray-800 bg-black backdrop-blur">
        <form onSubmit={handleSubmit} className="max-w-4xl mx-auto relative flex items-center">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                handleSubmit(e)
              }
            }}
            placeholder="Message GeminiGPT (dispatches to OpenAI + Gemini concurrently)..."
            rows={1}
            className="w-full bg-black border border-gray-800 rounded-xl pl-4 pr-14 py-3.5 text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent resize-none shadow-inner"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            className={`absolute right-3 p-2 rounded-lg transition-colors ${
              !input.trim() || loading
                ? 'bg-gray-800 text-gray-600 cursor-not-allowed'
                : 'bg-red-600 hover:bg-red-500 text-white shadow-md'
            }`}
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
        <div className="text-center mt-2">
          <span className="text-[11px] text-gray-500">
            GeminiGPT uses zero-trust encrypted API keys and deterministic multi-model synthesis. Press Enter to send.
          </span>
        </div>
      </div>
    </div>
  )
}
