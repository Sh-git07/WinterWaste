import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { HomePlaceholder } from './pages/HomePlaceholder';
import { DonorPage } from './pages/DonorPage';
import { NgoPage } from './pages/NgoPage';

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomePlaceholder title="Landing (preview)" />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/donor" element={<DonorPage />} />
          <Route path="/ngo" element={<NgoPage />} />
          <Route path="/volunteer" element={<HomePlaceholder title="Volunteer Tasks (Phase 2)" />} />
          <Route path="/impact" element={<HomePlaceholder title="Impact Dashboard (Phase 2/4)" />} />
          <Route path="/notifications" element={<HomePlaceholder title="Notifications (Phase 3)" />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
