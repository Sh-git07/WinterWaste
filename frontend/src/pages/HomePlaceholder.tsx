import { Link } from 'react-router-dom';
import { Flame, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function HomePlaceholder({ title }: { title: string }) {
  const { user, loading, logout } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF6EF] text-sm text-[#52796F]">
        Verifying session with local SAM API...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF6EF] px-4 py-12">
      <div className="mx-auto max-w-2xl rounded-3xl border border-[#E5DAC8] bg-white p-8 shadow-sm">
        <div className="flex items-center justify-between gap-4 border-b border-[#EFE6D8] pb-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#1B4332] text-[#FAF6EF]">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-semibold text-[#1B4332]">WinterWaste</h1>
              <p className="text-xs text-[#52796F]">{title}</p>
            </div>
          </div>

          {user ? (
            <button
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8CCB8] px-3 py-2 text-xs font-semibold text-[#1B4332] hover:bg-[#FAF6EF]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          ) : (
            <div className="flex gap-2">
              <Link
                to="/login"
                className="rounded-xl border border-[#1B4332] px-3.5 py-2 text-xs font-semibold text-[#1B4332]"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="rounded-xl bg-[#1B4332] px-3.5 py-2 text-xs font-semibold text-[#FAF6EF]"
              >
                Register
              </Link>
            </div>
          )}
        </div>

        <div className="pt-6">
          {user ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#2D6A4F]">
                <ShieldCheck className="h-4 w-4" />
                Authenticated via AWS SAM Local (`GET /api/auth/me`)
              </div>
              <div className="rounded-2xl bg-[#FAF6EF] p-4 text-sm">
                <p>
                  <span className="font-semibold">Name:</span> {user.name}
                </p>
                <p>
                  <span className="font-semibold">Role:</span>{' '}
                  <span className="uppercase tracking-wide text-[#1B4332]">{user.role}</span>
                </p>
                <p>
                  <span className="font-semibold">Email:</span> {user.email}
                </p>
                <p>
                  <span className="font-semibold">Area:</span> {user.area}
                </p>
                {user.role === 'ngo' && (
                  <p>
                    <span className="font-semibold">Night Shelter:</span>{' '}
                    {user.nightShelter ? 'Yes (hot-meal boost enabled)' : 'No'}
                  </p>
                )}
              </div>
              <p className="text-xs text-[#5A6760]">
                Phase 0 checkpoint: registration, login, and `/api/auth/me` are wired end-to-end through Vite proxy →
                SAM Local Lambda → DynamoDB Local.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <h2 className="font-display text-xl font-semibold text-[#1A261F]">
                Keep surplus festive food warm for cold nights.
              </h2>
              <p className="text-sm text-[#5A6760]">
                Full landing page, donor form, NGO marketplace, volunteer dispatch, and impact dashboard arrive in
                Phases 1–4. Sign in or register to verify Checkpoint 1.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
