import React, { useState } from 'react'
import { Cpu, Edit2, Key, MessageSquare, MoreVertical, Plus, Shield, Trash2, X } from 'lucide-react'
import type { Conversation } from '../types'

interface SidebarProps {
  conversations: Conversation[]
  activeId: number | null
  onSelect: (id: number) => void
  onNewChat: () => void
  onOpenSettings: () => void
  isOpen: boolean
  onClose: () => void
  onRenameChat: (id: number, newTitle: string) => void
  onDeleteChat: (id: number) => void
}

export const Sidebar: React.FC<SidebarProps> = ({
  conversations,
  activeId,
  onSelect,
  onNewChat,
  onOpenSettings,
  isOpen,
  onClose,
  onRenameChat,
  onDeleteChat,
}) => {
  const [activeMenuId, setActiveMenuId] = useState<number | null>(null)

  return (
    <>
      {isOpen && (
        <div
          aria-hidden="true"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm md:hidden"
        />
      )}

      <aside
        aria-label="Conversation navigation"
        className={`fixed inset-y-0 left-0 z-40 flex h-screen w-72 flex-col border-r border-white/[0.08] bg-[#0d0f12] text-gray-100 transition-all duration-300 ease-in-out md:relative ${
          isOpen ? 'translate-x-0' : '-translate-x-full md:-ml-72 md:translate-x-0'
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/[0.08] px-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-500/10 text-red-400 ring-1 ring-inset ring-red-400/20">
              <Cpu className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold tracking-tight text-white">GeminiGPT</p>
              <p className="text-[11px] text-gray-600">Dual-model synthesis</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close conversations"
            title="Close conversations"
            className="rounded-lg p-2 text-gray-500 transition-colors hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 md:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-3">
          <button
            type="button"
            onClick={() => {
              onNewChat()
              onClose()
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-red-950/25 transition duration-150 hover:bg-red-400 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d0f12]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New chat
          </button>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-2" aria-label="Recent conversations">
          <div className="mb-2 flex items-center justify-between px-3 py-2">
            <span className="text-xs font-medium text-gray-500">Conversations</span>
            <span className="tabular-nums text-[11px] text-gray-700">{conversations.length}</span>
          </div>
          {conversations.length === 0 ? (
            <p className="px-3 py-5 text-sm leading-6 text-gray-600">
              Your conversations will appear here after you start a chat.
            </p>
          ) : (
            <div className="space-y-1">
              {conversations.map((conversation) => {
                const title = conversation.title || `Chat ${conversation.id}`
                const isActive = activeId === conversation.id
                return (
                  <div key={conversation.id} className="group relative flex min-w-0 items-center">
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(conversation.id)
                        onClose()
                      }}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex min-w-0 flex-1 items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
                        isActive
                          ? 'border-red-400/20 bg-red-400/[0.08] font-medium text-white'
                          : 'border-transparent text-gray-500 hover:border-white/[0.06] hover:bg-white/[0.04] hover:text-gray-200'
                      }`}
                    >
                      <MessageSquare className={`h-4 w-4 shrink-0 ${isActive ? 'text-red-400' : 'text-gray-600'}`} aria-hidden="true" />
                      <span className="min-w-0 truncate">{title}</span>
                    </button>

                    <div className="relative">
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation()
                          setActiveMenuId(activeMenuId === conversation.id ? null : conversation.id)
                        }}
                        aria-label={`More options for ${title}`}
                        aria-expanded={activeMenuId === conversation.id}
                        aria-haspopup="menu"
                        className="rounded-lg p-1.5 text-gray-600 opacity-0 transition-opacity hover:bg-white/[0.06] hover:text-gray-200 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 group-hover:opacity-100"
                      >
                        <MoreVertical className="h-4 w-4" aria-hidden="true" />
                      </button>

                      {activeMenuId === conversation.id && (
                        <>
                          <div aria-hidden="true" className="fixed inset-0 z-10" onClick={() => setActiveMenuId(null)} />
                          <div role="menu" className="absolute right-0 z-20 mt-1 w-36 rounded-xl border border-white/[0.1] bg-[#171a1f] py-1 shadow-2xl shadow-black/40">
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setActiveMenuId(null)
                                const newTitle = prompt('Enter a new chat title:', title)
                                if (newTitle?.trim()) onRenameChat(conversation.id, newTitle.trim())
                              }}
                              className="flex w-full items-center gap-2 px-3 py-2 text-xs text-gray-300 transition-colors hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-red-500"
                            >
                              <Edit2 className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
                              Rename
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setActiveMenuId(null)
                                if (confirm('Delete this conversation?')) onDeleteChat(conversation.id)
                              }}
                              className="flex w-full items-center gap-2 px-3 py-2 text-xs text-red-400 transition-colors hover:bg-red-500/10 hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-red-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Delete
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </nav>

        <div className="space-y-2 border-t border-white/[0.08] bg-black/10 p-3">
          <div className="flex items-center gap-2 rounded-lg border border-emerald-400/15 bg-emerald-400/[0.05] px-3 py-2 text-xs text-emerald-300" role="status">
            <Shield className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Keys stored on this device</span>
          </div>
          <button
            type="button"
            onClick={() => {
              onOpenSettings()
              onClose()
            }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-gray-500 transition-colors hover:bg-white/[0.04] hover:text-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <Key className="h-4 w-4 text-amber-400" aria-hidden="true" />
            API credentials
          </button>
        </div>
      </aside>
    </>
  )
}
