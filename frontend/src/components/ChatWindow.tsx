import React, { useEffect, useRef, useState } from 'react'
import { AlertCircle, Bot, CheckCircle2, Cpu, Layers, Menu, Send, Sparkles, User } from 'lucide-react'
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

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    const content = input.trim()
    if (!content || loading) return
    onSendMessage(content)
    setInput('')
  }

  const setTab = (messageIndex: number, provider: string) => {
    setActiveTabPerMessage((previous) => ({ ...previous, [messageIndex]: provider }))
  }

  return (
    <div className="flex h-screen min-w-0 flex-1 flex-col overflow-hidden bg-[#08090b] text-gray-100">
      <a
        href="#composer"
        className="sr-only z-50 rounded-md bg-white px-3 py-2 text-sm font-medium text-black focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to message composer
      </a>

      <header
        data-tauri-drag-region
        className="flex h-16 shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#0c0e11]/95 px-4 sm:px-6"
      >
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label="Open conversations"
            title="Open conversations"
            className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 md:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-500/10 text-red-400 ring-1 ring-inset ring-red-400/20">
              <Cpu className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold tracking-tight text-white">GeminiGPT</p>
              <p className="truncate text-xs text-gray-500">OpenAI + Gemini in parallel</p>
            </div>
          </div>
        </div>
        <div
          role="status"
          className="flex shrink-0 items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/[0.07] px-2.5 py-1.5 text-xs text-emerald-300"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
          <span className="hidden sm:inline">Synthesis ready</span>
          <span className="sm:hidden">Ready</span>
        </div>
      </header>

      <main id="main-content" className="flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto flex min-h-full w-full max-w-5xl flex-col gap-7 px-4 py-8 sm:px-6 lg:px-10">
          {messages.length === 0 ? (
            <section className="flex flex-1 flex-col justify-center py-10">
              <div className="max-w-2xl animate-fade-up">
                <div className="inline-flex items-center gap-2 rounded-full border border-red-400/20 bg-red-400/[0.07] px-3 py-1.5 text-xs font-medium text-red-300">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Two answers, one clearer answer
                </div>
                <h1 className="mt-6 max-w-xl text-3xl font-semibold tracking-[-0.03em] text-pretty text-white sm:text-5xl">
                  A second opinion for every prompt.
                </h1>
                <p className="mt-5 max-w-xl text-base leading-7 text-gray-400 text-pretty">
                  Ask a question once. GeminiGPT compares OpenAI and Gemini in parallel, then surfaces what they agree on and where they differ.
                </p>
                <div className="mt-8 grid max-w-xl grid-cols-3 divide-x divide-white/[0.08] rounded-2xl border border-white/[0.08] bg-white/[0.025] py-4">
                  <div className="px-4">
                    <p className="text-sm font-medium text-white">2 models</p>
                    <p className="mt-1 text-xs text-gray-500">Independent views</p>
                  </div>
                  <div className="px-4">
                    <p className="text-sm font-medium text-white">1 answer</p>
                    <p className="mt-1 text-xs text-gray-500">Deterministic merge</p>
                  </div>
                  <div className="px-4">
                    <p className="text-sm font-medium text-white">Clear gaps</p>
                    <p className="mt-1 text-xs text-gray-500">Disagreement stays visible</p>
                  </div>
                </div>
              </div>
            </section>
          ) : (
            messages.map((message, index) => (
              <div
                key={index}
                className={`flex min-w-0 gap-3 animate-fade-up ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {message.role === 'assistant' && (
                  <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-red-500 text-white shadow-lg shadow-red-950/40">
                    <Bot className="h-4 w-4" aria-hidden="true" />
                  </div>
                )}

                <article
                  className={`min-w-0 ${
                    message.role === 'user'
                      ? 'max-w-2xl rounded-2xl rounded-tr-md bg-red-500 px-5 py-4 text-white shadow-lg shadow-red-950/20'
                      : 'w-full max-w-4xl rounded-2xl rounded-tl-md border border-white/[0.08] bg-[#101317] px-5 py-5 shadow-xl shadow-black/10 sm:px-6'
                  }`}
                >
                  {message.role === 'user' ? (
                    <p className="whitespace-pre-wrap break-words text-[15px] leading-7">{message.content}</p>
                  ) : (
                    <div className="space-y-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 text-sm font-semibold text-white">
                            <Sparkles className="h-4 w-4 text-red-400" aria-hidden="true" />
                            Unified answer
                          </div>
                          <p className="mt-1 text-xs text-gray-500">Synthesized from independent model responses</p>
                        </div>
                        {message.synthesis?.degraded && (
                          <div className="flex items-center gap-1.5 rounded-full border border-amber-400/20 bg-amber-400/[0.07] px-2.5 py-1 text-xs text-amber-300">
                            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            One model unavailable
                          </div>
                        )}
                      </div>

                      <div className="whitespace-pre-wrap break-words text-[15px] leading-7 text-gray-200">
                        {message.content}
                      </div>

                      {message.synthesis?.failed_providers.length ? (
                        <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.07] pt-4 text-xs text-gray-500" role="status">
                          <AlertCircle className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                          <span>
                            Unavailable: {message.synthesis.failed_providers.map((provider) => provider.provider).join(', ')}
                          </span>
                        </div>
                      ) : null}

                      {message.synthesis?.per_provider.length ? (
                        <div className="border-t border-white/[0.07] pt-5">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2 text-xs font-medium text-gray-400">
                              <Layers className="h-3.5 w-3.5 text-gray-500" aria-hidden="true" />
                              Model perspectives
                            </div>
                            <div className="flex max-w-full gap-1 overflow-x-auto rounded-lg border border-white/[0.08] bg-black/20 p-1" role="tablist" aria-label="Model perspectives">
                              {message.synthesis.per_provider.map((provider) => {
                                const currentTab = activeTabPerMessage[index] || message.synthesis?.per_provider[0]?.provider
                                const isActive = currentTab === provider.provider
                                const tabId = `provider-tab-${index}-${provider.provider}`
                                return (
                                  <button
                                    key={provider.provider}
                                    type="button"
                                    role="tab"
                                    aria-selected={isActive}
                                    aria-controls={`provider-panel-${index}`}
                                    id={tabId}
                                    onClick={() => setTab(index, provider.provider)}
                                    className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
                                      isActive
                                        ? 'bg-white/[0.1] text-white shadow-sm'
                                        : 'text-gray-500 hover:bg-white/[0.05] hover:text-gray-300'
                                    }`}
                                  >
                                    {provider.provider}
                                  </button>
                                )
                              })}
                            </div>
                          </div>

                          {(() => {
                            const currentTab = activeTabPerMessage[index] || message.synthesis?.per_provider[0]?.provider
                            const providerData = message.synthesis?.per_provider.find((provider) => provider.provider === currentTab)
                            if (!providerData) return null
                            const tabId = `provider-tab-${index}-${providerData.provider}`

                            return (
                              <div
                                key={currentTab}
                                id={`provider-panel-${index}`}
                                role="tabpanel"
                                aria-labelledby={tabId}
                                className="mt-3 rounded-xl border border-white/[0.07] bg-black/20 p-4 animate-fade-in"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-3 text-xs text-gray-500">
                                  <span className="flex items-center gap-1.5 font-medium text-gray-300">
                                    {providerData.success ? (
                                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                                    ) : (
                                      <AlertCircle className="h-3.5 w-3.5 text-red-400" aria-hidden="true" />
                                    )}
                                    {providerData.provider} · {providerData.model}
                                  </span>
                                  <span className="tabular-nums">
                                    {providerData.prompt_tokens} in · {providerData.completion_tokens} out
                                  </span>
                                </div>
                                <p className="whitespace-pre-wrap break-words pt-3 text-sm leading-6 text-gray-300">
                                  {providerData.content || providerData.error || 'No content returned.'}
                                </p>
                              </div>
                            )
                          })()}
                        </div>
                      ) : null}
                    </div>
                  )}
                </article>

                {message.role === 'user' && (
                  <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.06] text-gray-300">
                    <User className="h-4 w-4" aria-hidden="true" />
                  </div>
                )}
              </div>
            ))
          )}

          {loading && (
            <div className="flex gap-3 animate-fade-up" role="status" aria-live="polite">
              <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-red-500/70 text-white">
                <Bot className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="flex items-center gap-3 rounded-2xl rounded-tl-md border border-white/[0.08] bg-[#101317] px-5 py-4 text-sm text-gray-400">
                <span className="flex items-center gap-1" aria-hidden="true">
                  <span className="typing-dot h-1.5 w-1.5 rounded-full bg-red-400" style={{ animationDelay: '0ms' }} />
                  <span className="typing-dot h-1.5 w-1.5 rounded-full bg-red-400" style={{ animationDelay: '160ms' }} />
                  <span className="typing-dot h-1.5 w-1.5 rounded-full bg-red-400" style={{ animationDelay: '320ms' }} />
                </span>
                Comparing responses…
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </main>

      <footer className="shrink-0 border-t border-white/[0.08] bg-[#0c0e11] px-4 py-4 sm:px-6">
        <form id="composer" onSubmit={handleSubmit} className="mx-auto max-w-4xl" aria-label="Send a message">
          <div className="relative rounded-2xl border border-white/[0.12] bg-[#15181d] shadow-2xl shadow-black/20 transition-colors focus-within:border-red-400/50 focus-within:ring-2 focus-within:ring-red-500/15">
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  handleSubmit(event)
                }
              }}
              aria-label="Message GeminiGPT"
              placeholder="Ask something worth comparing…"
              rows={2}
              className="w-full resize-none bg-transparent px-4 pb-12 pt-4 text-[15px] leading-6 text-gray-100 placeholder-gray-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              aria-label="Send message"
              title="Send message"
              className={`absolute bottom-3 right-3 rounded-xl p-2.5 transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#15181d] ${
                !input.trim() || loading
                  ? 'cursor-not-allowed bg-white/[0.06] text-gray-600'
                  : 'bg-red-500 text-white shadow-lg shadow-red-950/30 hover:bg-red-400 hover:-translate-y-0.5 active:scale-95 active:translate-y-0'
              }`}
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="absolute bottom-3 left-4 text-[11px] text-gray-600">
              Enter to send · Shift+Enter for a new line
            </div>
          </div>
          <p className="mt-2 text-center text-[11px] text-gray-600">
            Your keys stay on this device and go only to OpenAI and Google. Responses are compared, not silently merged.
          </p>
        </form>
      </footer>
    </div>
  )
}
