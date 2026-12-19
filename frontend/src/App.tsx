import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { HomePlaceholder } from './pages/HomePlaceholder';
import { DonorPage } from './pages/DonorPage';
import { NgoPage } from './pages/NgoPage';
import { VolunteerPage } from './pages/VolunteerPage';
import { ImpactPage } from './pages/ImpactPage';
import { NotificationsPage } from './pages/NotificationsPage';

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
          <Route path="/volunteer" element={<VolunteerPage />} />
          <Route path="/impact" element={<ImpactPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
