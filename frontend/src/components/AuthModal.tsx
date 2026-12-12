import React, { useState } from 'react';
import { X, Key, Save } from 'lucide-react';

interface AuthModalProps {
  onClose: () => void;
  onLoginSuccess: (userId: number, token: string) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ onClose, onLoginSuccess }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleAuthSuccess = (token: string, userId: number) => {
    localStorage.setItem('authToken', token);
    localStorage.setItem('userId', String(userId));
    onLoginSuccess(userId, token);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      let loginData: any;
      if (mode === 'register') {
        const res = await fetch('http://localhost:8000/api/v1/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password, display_name: displayName || undefined }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.detail || 'Registration failed');
        }
        // Register returns the user; log in immediately to obtain a token.
        const loginRes = await fetch('http://localhost:8000/api/v1/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        if (!loginRes.ok) throw new Error('Login failed after registration');
        loginData = await loginRes.json();
      } else {
        const res = await fetch('http://localhost:8000/api/v1/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.detail || 'Login failed');
        }
        loginData = await res.json();
      }
      // data: { access_token: string, token_type: 'bearer', user: { id, email, display_name } }
      handleAuthSuccess(loginData.access_token, loginData.user.id);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-gray-900 border border-gray-800 rounded-2xl w-full max-w-lg shadow-2xl">
        <div className="flex items-center justify-between p-4 border-b border-gray-800">
          <h3 className="text-lg font-semibold text-white flex items-center space-x-2">
            {mode === 'login' ? <Key className="w-5 h-5 text-amber-400" /> : <Save className="w-5 h-5 text-amber-400" />}
            <span>{mode === 'login' ? 'Login' : 'Register'}</span>
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-gray-950 border border-gray-800 rounded-lg p-3 text-white focus:ring-2 focus:ring-red-500 outline-none"
              placeholder="you@example.com"
            />
          </div>
          {mode === 'register' && (
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1">Display Name (optional)</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full bg-gray-950 border border-gray-800 rounded-lg p-3 text-white focus:ring-2 focus:ring-red-500 outline-none"
                placeholder="Ada Lovelace"
              />
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-gray-950 border border-gray-800 rounded-lg p-3 text-white focus:ring-2 focus:ring-red-500 outline-none"
              placeholder={mode === 'register' ? 'Min 8 characters' : '••••••••'}
            />
          </div>
          <div className="pt-4">
            <button
              type="submit"
              className="w-full flex items-center justify-center space-x-2 bg-red-600 hover:bg-red-500 text-white font-medium py-3 rounded-lg transition-colors"
              disabled={loading}
            >
              <Save className="w-4 h-4" />
              <span>{loading ? 'Please wait...' : mode === 'login' ? 'Login' : 'Register'}</span>
            </button>
          </div>
          {error && <p className="text-red-500 mt-2">{error}</p>}
          <p className="text-sm text-gray-500 mt-2">
            {mode === 'login' ? (
              <>
                No account?{' '}
                <button
                  type="button"
                  className="text-gray-400 hover:text-white underline"
                  onClick={() => setMode('register')}
                >
                  Register here.
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  className="text-gray-400 hover:text-white underline"
                  onClick={() => setMode('login')}
                >
                  Login.
                </button>
              </>
            )}
          </p>
        </form>
      </div>
    </div>
  );
};
