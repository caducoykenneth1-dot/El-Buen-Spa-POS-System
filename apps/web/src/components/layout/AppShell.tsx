import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { useAuthStore } from '../../stores/authStore';
import { api } from '../../lib/api';
import { toast } from 'sonner';
import { db } from '../../lib/db';

export function AppShell() {
  const location = useLocation();
  const { user, logout } = useAuthStore();
  const roles = user?.roles.map((role) => role.toLowerCase()) ?? [];
  const isAdmin = roles.some((role) => ['owner', 'manager', 'admin'].includes(role));
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const handleLogout = async () => {
    const queuedCount = await db.syncQueue.count();
    if (queuedCount > 0) {
      toast.info(`${queuedCount} offline item${queuedCount === 1 ? '' : 's'} kept for this account and branch. They will not sync under another account.`);
    }

    try {
      await api.post('/auth/logout');
    } catch {
      toast.error('Could not confirm server logout. Your local session has been cleared.');
    } finally {
      try {
        await logout();
      } catch (cleanupError) {
        console.error('Failed to clear private local data during logout', cleanupError);
        toast.error('Local session ended, but some private offline data could not be cleared.');
      }
    }
  };

  const navigation = [
    ...(isAdmin ? [{ href: '/dashboard', label: 'Dashboard', icon: 'LayoutDashboard' }] : []),
    { href: '/live-dashboard', label: 'Live Dashboard', icon: 'Activity' },
    { href: '/attendance', label: 'Attendance', icon: 'CalendarCheck' },
    { href: '/calendar', label: 'Calendar', icon: 'Calendar' },
    { href: '/clients', label: 'Clients', icon: 'Users' },
    { href: '/pos', label: 'POS', icon: 'ShoppingCart' },
    ...(isAdmin ? [
      { href: '/staff', label: 'Staff', icon: 'UserCog' },
      { href: '/services', label: 'Services', icon: 'Briefcase' },
      { href: '/inventory', label: 'Inventory', icon: 'Package' },
      { href: '/expenses', label: 'Expenses', icon: 'Receipt' },
      { href: '/reports', label: 'Reports', icon: 'BarChart' },
    ] : []),
  ];

  return (
    <div className="min-h-screen min-w-0 bg-neutral-50">
      {isSidebarOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          aria-label="Close navigation"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
      <Sidebar
        navigation={navigation}
        currentPath={location.pathname}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />
      <div className="flex min-h-screen min-w-0 flex-col lg:pl-64">
        <Header
          user={user}
          onLogout={handleLogout}
          onOpenMenu={() => setIsSidebarOpen(true)}
        />
        <main className="min-w-0 flex-1 p-3 pb-24 sm:p-4 lg:p-6 lg:pb-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
