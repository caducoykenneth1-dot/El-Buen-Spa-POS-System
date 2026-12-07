import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { useAuthStore } from '../../stores/authStore';

export function AppShell() {
  const location = useLocation();
  const { user, logout } = useAuthStore();

  const navigation = [
    { href: '/dashboard', label: 'Dashboard', icon: 'LayoutDashboard' },
    { href: '/live-dashboard', label: 'Live Dashboard', icon: 'Activity' },
    { href: '/calendar', label: 'Calendar', icon: 'Calendar' },
    { href: '/clients', label: 'Clients', icon: 'Users' },
    { href: '/pos', label: 'POS', icon: 'ShoppingCart' },
    { href: '/staff', label: 'Staff', icon: 'UserCog' },
    { href: '/inventory', label: 'Inventory', icon: 'Package' },
    { href: '/reports', label: 'Reports', icon: 'BarChart' },
  ];

  return (
    <div className="min-h-screen bg-neutral-50">
      <Sidebar navigation={navigation} currentPath={location.pathname} />
      <div className="lg:pl-64 flex flex-col min-h-screen">
        <Header user={user} onLogout={logout} />
        <main className="flex-1 p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}