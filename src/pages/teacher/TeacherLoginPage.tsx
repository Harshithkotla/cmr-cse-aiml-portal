import { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Eye, EyeOff, AlertCircle, CheckCircle2, GraduationCap } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

export default function TeacherLoginPage() {
  const { user, login, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const flashMessage = (location.state as { message?: string } | null)?.message ?? '';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user?.role === 'teacher') {
      navigate(user.mustChangePassword ? '/teacher/change-password' : '/teacher', { replace: true });
    }
    if (user?.role === 'admin') navigate('/admin', { replace: true });
  }, [user, navigate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await login(username.trim(), password, 'teacher');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed. Check your credentials.');
    }
  }

  return (
    <div className="min-h-screen bg-ivory flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <Link to="/" className="inline-block mb-5">
            <div className="bg-navy-900 px-4 py-2.5 rounded-2xl shadow-sm inline-block">
              <img src="/assets/cmr-logo.png" alt="CMR College of Engineering & Technology" className="h-11 w-auto object-contain block" />
            </div>
          </Link>
          <div>
            <span className="inline-flex items-center gap-1.5 bg-cmr-green-50 text-cmr-green-700 border border-cmr-green/25 text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full mb-3">
              <GraduationCap size={12} /> Teacher Access
            </span>
          </div>
          <h1 className="text-2xl font-extrabold font-display text-navy-950">Teacher Login</h1>
          <p className="text-sm text-slate-500 mt-1">CMR CSE (AI &amp; ML) Faculty Portal</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 space-y-4">
          {flashMessage && !error && (
            <div className="flex items-start gap-2 bg-cmr-green-50 border border-cmr-green/30 rounded-xl p-3 text-sm text-cmr-green-700">
              <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
              {flashMessage}
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl p-3 text-sm text-red-700">
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="username">
              Username
            </label>
            <input
              id="username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={e => setUsername(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-ivory focus:bg-white focus:outline-none focus:ring-2 focus:ring-cmr-green/25 focus:border-cmr-green"
              placeholder="Your username"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="password">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPw ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 pr-10 text-sm border border-slate-200 rounded-xl bg-ivory focus:bg-white focus:outline-none focus:ring-2 focus:ring-cmr-green/25 focus:border-cmr-green"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPw(s => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                tabIndex={-1}
                aria-label={showPw ? 'Hide password' : 'Show password'}
              >
                {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-cmr-green-700 text-white font-semibold py-2.5 rounded-xl hover:bg-cmr-green transition-colors text-sm disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        <div className="mt-5 text-center space-y-1.5">
          <p className="text-xs text-slate-400">
            Teacher accounts are created and assigned by the portal administrator.
          </p>
          <Link to="/" className="text-xs font-medium text-slate-500 hover:text-cmr-orange-600 transition-colors inline-block">
            ← Back to public portal
          </Link>
        </div>
      </div>
    </div>
  );
}
