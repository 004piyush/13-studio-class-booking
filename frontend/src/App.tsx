import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuditLogPage } from './pages/AuditLogPage';
import { BookingsPage } from './pages/BookingsPage';
import { ClassesPage } from './pages/ClassesPage';
import { InstructorsPage } from './pages/InstructorsPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { MembersPage } from './pages/MembersPage';
import { SchedulePage } from './pages/SchedulePage';
import { TodayOpsPage } from './pages/TodayOpsPage';

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />

              <Route element={<ProtectedRoute />}>
                <Route element={<Layout />}>
                  <Route path="/dashboard" element={<TodayOpsPage />} />
                  <Route path="/schedule" element={<SchedulePage />} />

                  <Route element={<ProtectedRoute allowedRoles={['STAFF']} />}>
                    <Route path="/bookings" element={<BookingsPage />} />
                    <Route path="/classes" element={<ClassesPage />} />
                    <Route path="/instructors" element={<InstructorsPage />} />
                    <Route path="/members" element={<MembersPage />} />
                    <Route path="/audit-log" element={<AuditLogPage />} />
                  </Route>
                </Route>
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
