import React, { useState } from 'react'
import { PlusCircle, MessageSquare, Key, Shield, Cpu, X, MoreVertical, Edit2, Trash2 } from 'lucide-react'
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
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 md:hidden"
        />
      )}

      <aside
        className={`fixed md:relative inset-y-0 left-0 z-40 w-72 bg-gray-900 text-gray-100 flex flex-col h-screen border-r border-gray-800 transition-all duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full md:-ml-72 md:translate-x-0'
        }`}
      >
      {/* App Header */}
      <div className="p-4 border-b border-gray-800 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Cpu className="w-6 h-6 text-red-500" />
          <span className="font-bold text-lg tracking-wide bg-gradient-to-r from-red-500 to-rose-400 bg-clip-text text-transparent">
            GeminiGPT
          </span>
        </div>
        <div className="flex items-center space-x-2">
          <span className="text-xs bg-red-950 text-red-300 px-2 py-0.5 rounded-full border border-red-800">
            v0.1.0
          </span>
          <button
            onClick={onClose}
            className="md:hidden text-gray-400 hover:text-white p-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* New Chat Button */}
      <div className="p-3">
        <button
          onClick={() => {
            onNewChat()
            onClose()
          }}
          className="w-full flex items-center justify-center space-x-2 bg-red-600 hover:bg-red-500 text-white py-2.5 px-4 rounded-lg font-medium transition-colors shadow-sm"
        >
          <PlusCircle className="w-5 h-5" />
          <span>New Conversation</span>
        </button>
      </div>

      {/* Conversations List */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
        <div className="text-xs font-semibold text-gray-500 uppercase px-3 py-2 tracking-wider">
          Recent Chats
        </div>
        {conversations.length === 0 ? (
          <div className="text-sm text-gray-500 px-3 py-4 text-center">
            No conversations yet. Start one above!
          </div>
        ) : (
          conversations.map((c) => (
            <div key={c.id} className="relative group flex items-center">
              <button
                onClick={() => {
                  onSelect(c.id)
                  onClose()
                }}
                className={`flex-1 flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm transition-colors text-left truncate ${
                  activeId === c.id
                    ? 'bg-gray-800 text-white font-medium'
                    : 'text-gray-400 hover:bg-gray-800/50 hover:text-gray-200'
                }`}
              >
                <MessageSquare className="w-4 h-4 shrink-0 text-red-500" />
                <span className="truncate">{c.title || `Chat #${c.id}`}</span>
              </button>

              <div className="relative">
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    setActiveMenuId(activeMenuId === c.id ? null : c.id)
                  }}
                  className="p-1.5 rounded-lg text-gray-500 hover:text-gray-200 hover:bg-gray-800 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>

                {activeMenuId === c.id && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setActiveMenuId(null)}
                    />
                    <div className="absolute right-0 mt-1 w-36 bg-gray-950 border border-gray-800 rounded-lg shadow-xl z-20 py-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          setActiveMenuId(null)
                          const newTitle = prompt('Enter new chat title:', c.title)
                          if (newTitle && newTitle.trim()) {
                            onRenameChat(c.id, newTitle.trim())
                          }
                        }}
                        className="w-full flex items-center space-x-2 px-3 py-2 text-xs text-gray-300 hover:bg-gray-800 hover:text-white"
                      >
                        <Edit2 className="w-3.5 h-3.5 text-blue-400" />
                        <span>Rename</span>
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          setActiveMenuId(null)
                          if (confirm('Are you sure you want to delete this conversation?')) {
                            onDeleteChat(c.id)
                          }
                        }}
                        className="w-full flex items-center space-x-2 px-3 py-2 text-xs text-red-400 hover:bg-red-950/50 hover:text-red-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Footer / Settings & Security info */}
      <div className="p-3 border-t border-gray-800 bg-gray-950/50 space-y-2">
        <div className="flex items-center space-x-2 text-xs text-emerald-400 px-2 py-1 bg-emerald-950/30 border border-emerald-900/50 rounded">
          <Shield className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Zero-Trust AES Encrypted</span>
        </div>
        <button
          onClick={() => {
            onOpenSettings()
            onClose()
          }}
          className="w-full flex items-center space-x-2 text-gray-400 hover:text-gray-200 hover:bg-gray-800/50 py-2 px-3 rounded-lg text-sm transition-colors"
        >
          <Key className="w-4 h-4 text-amber-400" />
          <span>API Credentials</span>
        </button>
      </div>
      </aside>
    </>
  )
}

