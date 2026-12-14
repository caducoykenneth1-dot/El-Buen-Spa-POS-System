import { lazy, Suspense, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Toaster, toast } from 'sonner';
import { useAuthStore } from './stores/authStore';
import { AppShell } from './components/layout/AppShell';
import { WebSocketProvider } from './components/WebSocketProvider';

const LoginPage = lazy(() => import('./features/auth/LoginPage').then(({ LoginPage }) => ({ default: LoginPage })));
const DashboardPage = lazy(() => import('./features/dashboard/DashboardPage').then(({ DashboardPage }) => ({ default: DashboardPage })));
const LiveDashboardPage = lazy(() => import('./features/live-dashboard/LiveDashboardPage').then(({ LiveDashboardPage }) => ({ default: LiveDashboardPage })));
const AttendancePage = lazy(() => import('./features/attendance/AttendancePage').then(({ AttendancePage }) => ({ default: AttendancePage })));
const CalendarPage = lazy(() => import('./features/calendar/CalendarPage').then(({ CalendarPage }) => ({ default: CalendarPage })));
const ClientsPage = lazy(() => import('./features/clients/ClientsPage').then(({ ClientsPage }) => ({ default: ClientsPage })));
const ClientDetailPage = lazy(() => import('./features/clients/ClientDetailPage').then(({ ClientDetailPage }) => ({ default: ClientDetailPage })));
const POSPage = lazy(() => import('./features/pos/POSPage').then(({ POSPage }) => ({ default: POSPage })));
const ServicesPage = lazy(() => import('./features/services/ServicesPage').then(({ ServicesPage }) => ({ default: ServicesPage })));
const StaffPage = lazy(() => import('./features/staff/StaffPage').then(({ StaffPage }) => ({ default: StaffPage })));
const StaffDetailPage = lazy(() => import('./features/staff/StaffDetailPage').then(({ StaffDetailPage }) => ({ default: StaffDetailPage })));
const TherapistProfilePage = lazy(() => import('./features/therapist-profile/TherapistProfilePage').then(({ TherapistProfilePage }) => ({ default: TherapistProfilePage })));
const InventoryPage = lazy(() => import('./features/inventory/InventoryPage').then(({ InventoryPage }) => ({ default: InventoryPage })));
const ExpenseLogPage = lazy(() => import('./features/inventory/ExpenseLogPage').then(({ ExpenseLogPage }) => ({ default: ExpenseLogPage })));
const ReportsPage = lazy(() => import('./features/reports/ReportsPage').then(({ ReportsPage }) => ({ default: ReportsPage })));

function PageLoadingFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center" role="status" aria-label="Loading page">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary-600 border-t-transparent" />
    </div>
  );
}

function LazyPage({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<PageLoadingFallback />}>{children}</Suspense>;
}

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, user } = useAuthStore();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-600 border-t-transparent"></div>
      </div>
    );
  }

  const roles = user?.roles.map((role) => role.toLowerCase()) ?? [];
  const supported = roles.some((role) => ['owner', 'manager', 'admin', 'receptionist', 'front_desk'].includes(role));
  return isAuthenticated && supported ? <>{children}</> : <Navigate to="/login" replace />;
}

function RoleRoute({ children, adminOnly = false }: { children: React.ReactNode; adminOnly?: boolean }) {
  const user = useAuthStore((state) => state.user);
  const roles = user?.roles.map((role) => role.toLowerCase()) ?? [];
  const isAdmin = roles.some((role) => ['owner', 'manager', 'admin'].includes(role));
  const isReceptionist = roles.some((role) => ['receptionist', 'front_desk'].includes(role));
  return (isAdmin || (!adminOnly && isReceptionist))
    ? <>{children}</>
    : <Navigate to={isAdmin ? '/dashboard' : '/live-dashboard'} replace />;
}

function App() {
  useEffect(() => {
    const onForbidden = (event: Event) => {
      const detail = (event as CustomEvent<{ method?: string; url?: string }>).detail;
      if (detail?.method?.toUpperCase() === 'GET' && detail.url?.includes('/products')) return;
      toast.error('You do not have permission to do that.', { id: 'api-forbidden' });
    };
    window.addEventListener('api-forbidden', onForbidden);
    return () => window.removeEventListener('api-forbidden', onForbidden);
  }, []);

  return (
    <WebSocketProvider>
      <Toaster
        position="top-right"
        toastOptions={{
          className: 'bg-white border-neutral-200',
          style: { boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' },
        }}
      />
      <Routes>
        <Route path="/login" element={<LazyPage><LoginPage /></LazyPage>} />
        <Route element={<PrivateRoute><AppShell /></PrivateRoute>}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<RoleRoute adminOnly><LazyPage><DashboardPage /></LazyPage></RoleRoute>} />
          <Route path="live-dashboard" element={<RoleRoute><LazyPage><LiveDashboardPage /></LazyPage></RoleRoute>} />
          <Route path="attendance" element={<RoleRoute><LazyPage><AttendancePage /></LazyPage></RoleRoute>} />
          <Route path="calendar" element={<RoleRoute><LazyPage><CalendarPage /></LazyPage></RoleRoute>} />
          <Route path="clients" element={<RoleRoute><LazyPage><ClientsPage /></LazyPage></RoleRoute>} />
          <Route path="clients/:id" element={<RoleRoute><LazyPage><ClientDetailPage /></LazyPage></RoleRoute>} />
          <Route path="pos" element={<RoleRoute><LazyPage><POSPage /></LazyPage></RoleRoute>} />
          <Route path="services" element={<RoleRoute adminOnly><LazyPage><ServicesPage /></LazyPage></RoleRoute>} />
          <Route path="staff" element={<RoleRoute adminOnly><LazyPage><StaffPage /></LazyPage></RoleRoute>} />
          <Route path="staff/:id" element={<RoleRoute adminOnly><LazyPage><StaffDetailPage /></LazyPage></RoleRoute>} />
          <Route path="therapists/:id" element={<RoleRoute adminOnly><LazyPage><TherapistProfilePage /></LazyPage></RoleRoute>} />
          <Route path="inventory" element={<RoleRoute adminOnly><LazyPage><InventoryPage /></LazyPage></RoleRoute>} />
          <Route path="expenses" element={<RoleRoute adminOnly><LazyPage><ExpenseLogPage /></LazyPage></RoleRoute>} />
          <Route path="reports" element={<RoleRoute adminOnly><LazyPage><ReportsPage /></LazyPage></RoleRoute>} />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </WebSocketProvider>
  );
}

export default App;
