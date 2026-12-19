import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { HomePlaceholder } from './pages/HomePlaceholder';

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomePlaceholder title="Landing (Phase 0 preview)" />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/donor" element={<HomePlaceholder title="Donor Portal" />} />
          <Route path="/ngo" element={<HomePlaceholder title="NGO Marketplace" />} />
          <Route path="/volunteer" element={<HomePlaceholder title="Volunteer Tasks" />} />
          <Route path="/impact" element={<HomePlaceholder title="Impact Dashboard" />} />
          <Route path="/notifications" element={<HomePlaceholder title="Notifications" />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
