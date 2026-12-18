import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ThemeProvider } from './context/ThemeContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import AdminDashboard from './pages/AdminDashboard';
import Employees from './pages/Employees';
import RegimeCompare from './pages/RegimeCompare';
import PayrollRuns from './pages/PayrollRuns';
import MyPayslips from './pages/MyPayslips';
import Declarations from './pages/Declarations';
import Form16 from './pages/Form16';

function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-500">
        Loading...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/me/payslips'} replace />;
  }

  return <Layout>{children}</Layout>;
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'admin' ? '/admin' : '/me/payslips'} replace />;
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<HomeRedirect />} />
              <Route path="/login" element={<Login />} />

              {/* Admin Routes */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/employees"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <Employees />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/regime-compare"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <RegimeCompare />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/payroll"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <PayrollRuns />
                  </ProtectedRoute>
                }
              />

              {/* Employee Routes */}
              <Route
                path="/me/payslips"
                element={
                  <ProtectedRoute allowedRoles={['employee', 'admin']}>
                    <MyPayslips />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/me/regime-compare"
                element={
                  <ProtectedRoute allowedRoles={['employee', 'admin']}>
                    <RegimeCompare />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/me/declarations"
                element={
                  <ProtectedRoute allowedRoles={['employee', 'admin']}>
                    <Declarations />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/me/form16"
                element={
                  <ProtectedRoute allowedRoles={['employee', 'admin']}>
                    <Form16 />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<HomeRedirect />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
