import React, { useEffect, useState } from 'react'
import { LogIn, UserPlus, X } from 'lucide-react'

interface AuthModalProps {
  onClose: () => void
  onLoginSuccess: (userId: number, token: string) => void
}

interface AuthResponse {
  access_token: string
  user: { id: number }
}

const API_BASE = import.meta.env.VITE_API_BASE ?? 'http://localhost:8000'

export const AuthModal: React.FC<AuthModalProps> = ({ onClose, onLoginSuccess }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [onClose])

  const handleAuthSuccess = (token: string, userId: number) => {
    localStorage.setItem('authToken', token)
    localStorage.setItem('userId', String(userId))
    onLoginSuccess(userId, token)
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const normalizedEmail = email.trim().toLowerCase()
      if (mode === 'register') {
        const registerResponse = await fetch(`${API_BASE}/api/v1/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: normalizedEmail, password, display_name: displayName.trim() || undefined }),
        })
        if (!registerResponse.ok) {
          const data = await registerResponse.json().catch(() => ({}))
          throw new Error(data.detail || 'Registration failed')
        }
      }

      const loginResponse = await fetch(`${API_BASE}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizedEmail, password }),
      })
      if (!loginResponse.ok) {
        const data = await loginResponse.json().catch(() => ({}))
        throw new Error(data.detail || (mode === 'register' ? 'Login failed after registration' : 'Login failed'))
      }

      const loginData = await loginResponse.json() as AuthResponse
      handleAuthSuccess(loginData.access_token, loginData.user.id)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed')
    } finally {
      setLoading(false)
    }
  }

  const isLogin = mode === 'login'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-black/75 p-4 backdrop-blur-sm animate-fade-in" role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        aria-describedby="auth-description"
        className="w-full max-w-md rounded-2xl border border-white/[0.1] bg-[#15181d] shadow-2xl shadow-black/50 animate-scale-in"
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-500/10 text-red-400 ring-1 ring-inset ring-red-400/20">
              {isLogin ? <LogIn className="h-4 w-4" aria-hidden="true" /> : <UserPlus className="h-4 w-4" aria-hidden="true" />}
            </div>
            <div>
              <h2 id="auth-title" className="text-base font-semibold text-white">{isLogin ? 'Welcome back' : 'Create your account'}</h2>
              <p id="auth-description" className="text-xs text-gray-500">{isLogin ? 'Continue to your model workspace' : 'Save your workspace and credentials securely'}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign-in"
            title="Close"
            className="rounded-lg p-2 text-gray-500 transition-colors hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-5 sm:p-6">
          <div>
            <label htmlFor="auth-email" className="mb-2 block text-sm font-medium text-gray-300">Email</label>
            <input
              id="auth-email"
              name="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              spellCheck={false}
              required
              placeholder="you@example.com"
              className="w-full rounded-xl border border-white/[0.1] bg-[#0d0f12] px-3.5 py-3 text-sm text-white placeholder-gray-600 transition-colors focus:border-red-400/60 focus:outline-none focus:ring-2 focus:ring-red-500/20"
            />
          </div>
          {!isLogin && (
            <div>
              <label htmlFor="auth-display-name" className="mb-2 block text-sm font-medium text-gray-300">Display name <span className="font-normal text-gray-600">(optional)</span></label>
              <input
                id="auth-display-name"
                name="display_name"
                type="text"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                autoComplete="name"
                placeholder="Ada Lovelace"
                className="w-full rounded-xl border border-white/[0.1] bg-[#0d0f12] px-3.5 py-3 text-sm text-white placeholder-gray-600 transition-colors focus:border-red-400/60 focus:outline-none focus:ring-2 focus:ring-red-500/20"
              />
            </div>
          )}
          <div>
            <label htmlFor="auth-password" className="mb-2 block text-sm font-medium text-gray-300">Password</label>
            <input
              id="auth-password"
              name="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              minLength={isLogin ? undefined : 8}
              required
              placeholder={isLogin ? 'Your password' : 'At least 8 characters'}
              className="w-full rounded-xl border border-white/[0.1] bg-[#0d0f12] px-3.5 py-3 text-sm text-white placeholder-gray-600 transition-colors focus:border-red-400/60 focus:outline-none focus:ring-2 focus:ring-red-500/20"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-500 py-3 text-sm font-semibold text-white shadow-lg shadow-red-950/25 transition duration-150 hover:bg-red-400 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#15181d] disabled:cursor-wait disabled:opacity-60 disabled:active:scale-100"
          >
            {isLogin ? <LogIn className="h-4 w-4" aria-hidden="true" /> : <UserPlus className="h-4 w-4" aria-hidden="true" />}
            {loading ? 'Please wait…' : isLogin ? 'Sign in' : 'Create account'}
          </button>

          {error && <p role="alert" className="rounded-lg border border-red-400/20 bg-red-400/[0.07] px-3 py-2.5 text-sm leading-5 text-red-300">{error}</p>}

          <p className="text-center text-sm text-gray-500">
            {isLogin ? 'New here? ' : 'Already have an account? '}
            <button
              type="button"
              onClick={() => {
                setMode(isLogin ? 'register' : 'login')
                setError(null)
              }}
              className="font-medium text-gray-300 underline decoration-gray-600 underline-offset-4 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
            >
              {isLogin ? 'Create an account' : 'Sign in'}
            </button>
          </p>
        </form>
      </div>
    </div>
  )
}
