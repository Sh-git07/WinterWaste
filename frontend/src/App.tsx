import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AuthProvider, useAuth } from './context/AuthContext';
import { OfflineBanner } from './components/OfflineBanner';
import { WinterGuide } from './components/WinterGuide';
import { FeedbackModal } from './components/FeedbackModal';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DonorPage } from './pages/DonorPage';
import { NgoPage } from './pages/NgoPage';
import { VolunteerPage } from './pages/VolunteerPage';
import { ImpactPage } from './pages/ImpactPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { AdminFeedbackPage } from './pages/AdminFeedbackPage';

function ProtectedRoute({
  children,
  allowed,
}: {
  children: React.ReactNode;
  allowed?: Array<'donor' | 'ngo' | 'volunteer' | 'admin'>;
}) {
  const { user, loading, apiDown, refreshMe, logout } = useAuth();
  const { t } = useTranslation();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF6EF] text-sm text-[#52796F]">
        {t('common.verifyingSession')}
      </div>
    );
  }
  if (apiDown && !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF6EF] px-4">
        <div className="max-w-md rounded-3xl border border-amber-200 bg-white p-6 text-center shadow-sm">
          <h1 className="font-display text-xl font-semibold text-[#1B4332]">
            {t('common.apiUnreachableTitle')}
          </h1>
          <p className="mt-2 text-sm text-[#5A6760]">{t('common.apiUnreachableBody')}</p>
          <div className="mt-4 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => void refreshMe()}
              className="rounded-xl bg-[#1B4332] px-4 py-2 text-xs font-semibold text-white"
            >
              {t('common.retry')}
            </button>
            <button
              type="button"
              onClick={logout}
              className="rounded-xl border border-[#D8CCB8] px-4 py-2 text-xs font-semibold text-[#1B4332]"
            >
              {t('common.signOut')}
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
      <OfflineBanner />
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
          <Route
            path="/admin/feedback"
            element={
              <ProtectedRoute allowed={['admin']}>
                <AdminFeedbackPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <WinterGuide />
        <FeedbackModal />
      </BrowserRouter>
    </AuthProvider>
  );
}
