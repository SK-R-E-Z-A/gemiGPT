import React, { useEffect, useState } from 'react'
import { Key, Save, X } from 'lucide-react'

interface SettingsModalProps {
  onClose: () => void
  onSave: (credentials: { openai_key: string; gemini_key: string }) => void
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ onClose, onSave }) => {
  const [openaiKey, setOpenaiKey] = useState('')
  const [geminiKey, setGeminiKey] = useState('')

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [onClose])

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    onSave({ openai_key: openaiKey, gemini_key: geminiKey })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-black/75 p-4 backdrop-blur-sm animate-fade-in" role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="credentials-title"
        aria-describedby="credentials-description"
        className="w-full max-w-lg rounded-2xl border border-white/[0.1] bg-[#15181d] shadow-2xl shadow-black/50 animate-scale-in"
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400/10 text-amber-300 ring-1 ring-inset ring-amber-300/20">
              <Key className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 id="credentials-title" className="text-base font-semibold text-white">API credentials</h2>
              <p className="text-xs text-gray-500">Connect the models you want to compare</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close API credentials"
            title="Close"
            className="rounded-lg p-2 text-gray-500 transition-colors hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-5 p-5 sm:p-6">
          <p id="credentials-description" className="text-sm leading-6 text-gray-400">
            Keys are stored locally on this device and sent only to the provider they belong to. Add one or both providers. Leave a field blank to keep a previously saved key.
          </p>
          <div>
            <label htmlFor="openai-key" className="mb-2 block text-sm font-medium text-gray-300">OpenAI API key</label>
            <input
              id="openai-key"
              name="openai_key"
              type="password"
              value={openaiKey}
              onChange={(event) => setOpenaiKey(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              placeholder="sk-proj-…"
              className="w-full rounded-xl border border-white/[0.1] bg-[#0d0f12] px-3.5 py-3 text-sm text-white placeholder-gray-600 transition-colors focus:border-red-400/60 focus:outline-none focus:ring-2 focus:ring-red-500/20"
            />
          </div>
          <div>
            <label htmlFor="gemini-key" className="mb-2 block text-sm font-medium text-gray-300">Google Gemini API key</label>
            <input
              id="gemini-key"
              name="gemini_key"
              type="password"
              value={geminiKey}
              onChange={(event) => setGeminiKey(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              placeholder="AIza…"
              className="w-full rounded-xl border border-white/[0.1] bg-[#0d0f12] px-3.5 py-3 text-sm text-white placeholder-gray-600 transition-colors focus:border-red-400/60 focus:outline-none focus:ring-2 focus:ring-red-500/20"
            />
          </div>
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-500 py-3 text-sm font-semibold text-white shadow-lg shadow-red-950/25 transition duration-150 hover:bg-red-400 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#15181d]"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            Save credentials
          </button>
        </form>
      </div>
    </div>
  )
}
