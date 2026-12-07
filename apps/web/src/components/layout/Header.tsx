import { LogOut, Bell } from 'lucide-react';
import { Button } from '../ui/Button';
import { InlineNetworkStatus } from '../ui/NetworkStatusIndicator';

interface HeaderProps {
  user: { fullName: string; email: string } | null;
  onLogout: () => void;
}

export function Header({ user, onLogout }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-white border-b border-neutral-200">
      <div className="flex h-16 items-center justify-between px-4 lg:px-6">
        <div className="flex items-center gap-4">
          <h2 className="text-lg font-semibold text-neutral-900 hidden sm:block">
            Spa POS
          </h2>
        </div>
        <div className="flex items-center gap-4">
          <InlineNetworkStatus />
          <button className="p-2 text-neutral-400 hover:text-neutral-600 rounded-lg hover:bg-neutral-100 transition-colors">
            <Bell className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-3 pl-4 border-l border-neutral-200">
            <div className="hidden md:block text-right">
              <p className="text-sm font-medium text-neutral-900">{user?.fullName}</p>
              <p className="text-xs text-neutral-500">{user?.email}</p>
            </div>
            <Button variant="ghost" size="sm" onClick={onLogout} className="gap-1">
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Logout</span>
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}