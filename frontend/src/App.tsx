import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { Layout } from './components/Layout';
import { ProtectedRoute, PublicOnlyRoute, RoleRoute } from './components/Routes';
import { LoginPage } from './pages/LoginPage';
import { BugFormPage } from './pages/BugFormPage';
import { BugListPage } from './pages/BugListPage';
import { BugDetailPage } from './pages/BugDetailPage';
import { DashboardPage } from './pages/DashboardPage';
import { UserAdminPage } from './pages/UserAdminPage';

function NotFoundPage() {
  return (
    <div className="mx-auto max-w-lg rounded-lg border border-gray-200 bg-white p-8 text-center">
      <h1 className="text-2xl font-semibold">Página no encontrada</h1>
      <p className="mt-2 text-gray-600">La dirección que buscas no existe.</p>
      <a
        href="/"
        className="mt-5 inline-block rounded-md bg-blue-700 px-4 py-2 text-white hover:bg-blue-800"
      >
        Ir al dashboard
      </a>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route element={<PublicOnlyRoute />}>
              <Route path="/login" element={<LoginPage />} />
            </Route>
            <Route element={<ProtectedRoute />}>
              <Route element={<Layout />}>
                <Route index element={<DashboardPage />} />
                <Route path="bugs" element={<BugListPage />} />
                <Route path="bugs/new" element={<BugFormPage />} />
                <Route path="bugs/:id" element={<BugDetailPage />} />
                <Route element={<RoleRoute roles={['ADMIN']} />}>
                  <Route path="admin/users" element={<UserAdminPage />} />
                </Route>
              </Route>
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
