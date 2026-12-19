import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DonorPage } from './pages/DonorPage';
import { NgoPage } from './pages/NgoPage';
import { VolunteerPage } from './pages/VolunteerPage';
import { ImpactPage } from './pages/ImpactPage';
import { NotificationsPage } from './pages/NotificationsPage';

function ProtectedRoute({
  children,
  allowed,
}: {
  children: React.ReactNode;
  allowed?: Array<'donor' | 'ngo' | 'volunteer' | 'admin'>;
}) {
  const { user, loading, apiDown, refreshMe, logout } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF6EF] text-sm text-[#52796F]">
        Verifying session...
      </div>
    );
  }
  if (apiDown && !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF6EF] px-4">
        <div className="max-w-md rounded-3xl border border-amber-200 bg-white p-6 text-center shadow-sm">
          <h1 className="font-display text-xl font-semibold text-[#1B4332]">API temporarily unreachable</h1>
          <p className="mt-2 text-sm text-[#5A6760]">
            Could not reach the local WinterWaste SAM API on port 3000. Your session is preserved — start{' '}
            <code className="rounded bg-[#F1E9DC] px-1">sam local start-api</code> and retry.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => void refreshMe()}
              className="rounded-xl bg-[#1B4332] px-4 py-2 text-xs font-semibold text-white"
            >
              Retry connection
            </button>
            <button
              type="button"
              onClick={logout}
              className="rounded-xl border border-[#D8CCB8] px-4 py-2 text-xs font-semibold text-[#1B4332]"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (allowed && !allowed.includes(user.role)) {
    return <Navigate to={user.role === 'admin' ? '/impact' : `/${user.role}`} replace />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/donor"
            element={
              <ProtectedRoute allowed={['donor']}>
                <DonorPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ngo"
            element={
              <ProtectedRoute allowed={['ngo']}>
                <NgoPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/volunteer"
            element={
              <ProtectedRoute allowed={['volunteer']}>
                <VolunteerPage />
              </ProtectedRoute>
            }
          />
          <Route path="/impact" element={<ImpactPage />} />
          <Route
            path="/notifications"
            element={
              <ProtectedRoute>
                <NotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
