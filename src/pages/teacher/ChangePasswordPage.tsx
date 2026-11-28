import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Eye, EyeOff, AlertCircle, KeyRound, LogOut } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

export default function ChangePasswordPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    if (newPassword === currentPassword) {
      setError('New password must be different from your temporary password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error ?? 'Failed to update password.');
      }

      // Clear local session state and require fresh login with the new password
      await logout();
      navigate('/teacher/login', {
        replace: true,
        state: { message: 'Password updated successfully. Please sign in with your new password.' },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-ivory flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-7">
          <Link to="/" className="inline-block mb-5">
            <div className="bg-navy-900 px-4 py-2.5 rounded-2xl shadow-sm inline-block">
              <img src="/assets/cmr-logo.png" alt="CMR College of Engineering & Technology" className="h-11 w-auto object-contain block" />
            </div>
          </Link>
          <div>
            <span className="inline-flex items-center gap-1.5 bg-cmr-orange-50 text-cmr-orange-600 border border-cmr-orange/25 text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full mb-3">
              <KeyRound size={12} /> Security Setup Required
            </span>
          </div>
          <h1 className="text-2xl font-extrabold font-display text-navy-950">Set Your New Password</h1>
          <p className="text-sm text-slate-600 mt-1">
            Welcome, <strong>{user?.name ?? user?.username}</strong>. Please replace your temporary password before accessing your dashboard.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl p-3 text-sm text-red-700">
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="currentPassword">
              Temporary / Current Password *
            </label>
            <div className="relative">
              <input
                id="currentPassword"
                type={showCurrent ? 'text' : 'password'}
                value={currentPassword}
                onChange={e => setCurrentPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="w-full px-3.5 py-2.5 pr-10 text-sm border border-slate-200 rounded-xl bg-ivory focus:bg-white focus:outline-none focus:ring-2 focus:ring-cmr-orange/25 focus:border-cmr-orange"
                placeholder="Enter temporary password"
              />
              <button
                type="button"
                onClick={() => setShowCurrent(s => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                tabIndex={-1}
              >
                {showCurrent ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="newPassword">
              New Password * (min 8 characters)
            </label>
            <div className="relative">
              <input
                id="newPassword"
                type={showNew ? 'text' : 'password'}
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
                className="w-full px-3.5 py-2.5 pr-10 text-sm border border-slate-200 rounded-xl bg-ivory focus:bg-white focus:outline-none focus:ring-2 focus:ring-cmr-green/25 focus:border-cmr-green"
                placeholder="Min 8 characters"
              />
              <button
                type="button"
                onClick={() => setShowNew(s => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                tabIndex={-1}
              >
                {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="confirmPassword">
              Confirm New Password *
            </label>
            <input
              id="confirmPassword"
              type={showNew ? 'text' : 'password'}
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-ivory focus:bg-white focus:outline-none focus:ring-2 focus:ring-cmr-green/25 focus:border-cmr-green"
              placeholder="Re-enter new password"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-cmr-green-700 text-white font-semibold py-2.5 rounded-xl hover:bg-cmr-green transition-colors text-sm disabled:opacity-50"
          >
            {submitting ? 'Updating Password…' : 'Update Password & Continue'}
          </button>
        </form>

        <div className="mt-5 text-center">
          <button
            type="button"
            onClick={async () => { await logout(); navigate('/teacher/login', { replace: true }); }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-cmr-orange-600 transition-colors"
          >
            <LogOut size={13} /> Sign out and use another account
          </button>
        </div>
      </div>
    </div>
  );
}
