import { lazy, Suspense } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import BookAppointmentPage from './pages/BookAppointmentPage';
import MyAppointmentsPage from './pages/MyAppointmentsPage';
import ProtectedRoute from './components/ProtectedRoute';
import NavBar from './components/NavBar';

const DoctorPanel = lazy(() => import('./pages/DoctorPanel'));

export default function App() {
  const location = useLocation();
  return (
    <>
      <NavBar />
      <Routes>
        <Route path="/" element={<LoginPage key={location.pathname} />} />
        <Route
          path="/book"
          element={
            <ProtectedRoute roles={['patient']}>
              <BookAppointmentPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/my-appointments"
          element={
            <ProtectedRoute roles={['patient']}>
              <MyAppointmentsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/doctor"
          element={
            <ProtectedRoute roles={['doctor']}>
              <Suspense fallback={<main className="page">Loading doctor tools…</main>}>
                <DoctorPanel />
              </Suspense>
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<LoginPage />} />
      </Routes>
    </>
  );
}
