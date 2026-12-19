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
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF6EF] text-sm text-[#52796F]">
        Verifying session...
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
