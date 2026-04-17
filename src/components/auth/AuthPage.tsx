import { useState } from 'react';
import { Shield, Lock, Eye, EyeOff, Phone, Mail, User, AtSign } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

type Mode = 'login' | 'register';

export default function AuthPage() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (mode === 'login') {
        const { error: err } = await signIn({ email, password });
        if (err) setError(err);
      } else {
        if (username.length < 3) {
          setError('Username must be at least 3 characters');
          return;
        }
        if (!/^[a-zA-Z0-9_]+$/.test(username)) {
          setError('Username can only contain letters, numbers, and underscores');
          return;
        }
        const { error: err } = await signUp({ email, password, username, displayName, phoneNumber: phoneNumber || undefined });
        if (err) setError(err);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#050507] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="flex flex-col items-center mb-10">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#00c9a7] to-[#007acc] flex items-center justify-center mb-4 shadow-lg shadow-[#00c9a7]/20">
            <Shield className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Ephemeral</h1>
          <p className="text-[#6b6b80] text-sm mt-1">Read once. Gone forever.</p>
        </div>

        <div className="bg-[#0d0d0f] border border-[#1e1e22] rounded-2xl p-8 shadow-2xl">
          <div className="flex rounded-xl bg-[#141416] p-1 mb-8">
            {(['login', 'register'] as Mode[]).map((m) => (
              <button
                key={m}
                onClick={() => { setMode(m); setError(''); }}
                className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all duration-200 capitalize ${
                  mode === m
                    ? 'bg-[#00c9a7] text-black shadow-sm'
                    : 'text-[#6b6b80] hover:text-white'
                }`}
              >
                {m === 'login' ? 'Sign In' : 'Register'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="text-xs font-medium text-[#8888a0] uppercase tracking-wider mb-1.5 block">Username</label>
                  <div className="relative">
                    <AtSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4a4a5a]" />
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value.replace(/\s/g, ''))}
                      placeholder="unique_username"
                      required
                      className="w-full bg-[#141416] border border-[#1e1e22] rounded-xl pl-10 pr-4 py-3 text-white placeholder-[#3a3a4a] focus:outline-none focus:border-[#00c9a7] transition-colors text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-medium text-[#8888a0] uppercase tracking-wider mb-1.5 block">Display Name</label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4a4a5a]" />
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Your Name"
                      required
                      className="w-full bg-[#141416] border border-[#1e1e22] rounded-xl pl-10 pr-4 py-3 text-white placeholder-[#3a3a4a] focus:outline-none focus:border-[#00c9a7] transition-colors text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-medium text-[#8888a0] uppercase tracking-wider mb-1.5 block">Phone Number <span className="text-[#4a4a5a] normal-case font-normal">(optional)</span></label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4a4a5a]" />
                    <input
                      type="tel"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="+1 234 567 8900"
                      className="w-full bg-[#141416] border border-[#1e1e22] rounded-xl pl-10 pr-4 py-3 text-white placeholder-[#3a3a4a] focus:outline-none focus:border-[#00c9a7] transition-colors text-sm"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="text-xs font-medium text-[#8888a0] uppercase tracking-wider mb-1.5 block">Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4a4a5a]" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="w-full bg-[#141416] border border-[#1e1e22] rounded-xl pl-10 pr-4 py-3 text-white placeholder-[#3a3a4a] focus:outline-none focus:border-[#00c9a7] transition-colors text-sm"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-[#8888a0] uppercase tracking-wider mb-1.5 block">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4a4a5a]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  minLength={6}
                  className="w-full bg-[#141416] border border-[#1e1e22] rounded-xl pl-10 pr-12 py-3 text-white placeholder-[#3a3a4a] focus:outline-none focus:border-[#00c9a7] transition-colors text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#4a4a5a] hover:text-white transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
                <p className="text-red-400 text-sm">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-[#00c9a7] to-[#007acc] text-white font-semibold py-3 rounded-xl hover:opacity-90 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed mt-2 shadow-lg shadow-[#00c9a7]/20"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  {mode === 'login' ? 'Signing in...' : 'Creating account...'}
                </span>
              ) : (
                mode === 'login' ? 'Sign In' : 'Create Account'
              )}
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-[#1e1e22]">
            <div className="flex items-center gap-2 text-xs text-[#5a5a6a]">
              <Shield className="w-3.5 h-3.5 text-[#00c9a7]" />
              <span>End-to-end encrypted. Zero message retention.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
