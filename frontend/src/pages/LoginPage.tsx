import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Flame, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../api/client';

export function LoginPage() {
  const { login, sessionMessage, clearSessionMessage } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    clearSessionMessage();
    setSubmitting(true);
    try {
      const user = await login(email, password);
      navigate(user.role === 'admin' ? '/impact' : `/${user.role}`, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to sign in.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF6EF] px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-[#E5DAC8] bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#1B4332] text-[#FAF6EF]">
            <Flame className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-semibold text-[#1B4332]">WinterWaste</h1>
            <p className="text-xs text-[#52796F]">Rescue warm meals on cold winter nights</p>
          </div>
        </div>

        <h2 className="font-display mb-1 text-xl font-semibold text-[#1A261F]">Sign in</h2>
        <p className="mb-6 text-sm text-[#5A6760]">Use your donor, NGO, volunteer, or admin account.</p>

        {(error || sessionMessage) && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error || sessionMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-sm font-medium text-[#1A261F]">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.org"
              className="w-full rounded-xl border border-[#D8CCB8] bg-[#FAF6EF]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/15"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="mb-1.5 block text-sm font-medium text-[#1A261F]">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-[#D8CCB8] bg-[#FAF6EF]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/15"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1B4332] px-4 py-2.5 text-sm font-semibold text-[#FAF6EF] transition hover:bg-[#2D6A4F] disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#5A6760]">
          New to WinterWaste?{' '}
          <Link to="/register" className="font-semibold text-[#1B4332] hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
