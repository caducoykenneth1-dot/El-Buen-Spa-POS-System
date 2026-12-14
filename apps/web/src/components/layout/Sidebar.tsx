import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Calendar,
  Users,
  ShoppingCart,
  UserCog,
  Package,
  BarChart,
  Activity,
  Receipt,
  CalendarCheck,
  Briefcase,
} from 'lucide-react';
import { clsx } from 'clsx';
import { X } from 'lucide-react';

interface NavItem {
  href: string;
  label: string;
  icon: string;
}

const icons = {
  LayoutDashboard,
  Calendar,
  Users,
  ShoppingCart,
  UserCog,
  Package,
  BarChart,
  Activity,
  Receipt,
  CalendarCheck,
  Briefcase,
};

interface SidebarProps {
  navigation: NavItem[];
  currentPath: string;
  isOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ navigation, currentPath, isOpen, onClose }: SidebarProps) {
  return (
    <aside
      data-app-sidebar
      className={clsx(
        'app-sidebar fixed left-0 top-0 z-50 h-[100dvh] w-[min(18rem,85vw)] border-r border-primary-700 bg-primary-600 shadow-xl transition-transform duration-300 lg:z-40 lg:w-64 lg:shadow-none',
        isOpen && 'is-open',
      )}
    >
      <div className="flex h-full flex-col">
        <div className="flex h-16 items-center justify-between border-b border-neutral-200 bg-white px-5">
          <div className="flex items-center gap-2">
            <img src="/el-buen-logo.png" alt="El Buen Spa" className="h-auto max-h-10 w-44 object-contain object-left" />
          </div>
          <button
            type="button"
          className="flex h-11 w-11 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 lg:hidden"
            aria-label="Close navigation"
            onClick={onClose}
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4 sm:px-4">
          {navigation.map((item) => {
            const Icon = icons[item.icon as keyof typeof icons];
            const isActive = currentPath === item.href || currentPath.startsWith(item.href + '/');
            return (
              <NavLink
                key={item.href}
                to={item.href}
                onClick={onClose}
                className={clsx(
                  'flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-white text-primary-700'
                    : 'text-white/75 hover:bg-white/10 hover:text-white'
                )}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>
        <div className="relative z-10 mb-6 p-4 border-t border-white/10">
          <p className="text-xs text-white/50 text-center">v1.0.0</p>
        </div>
      </div>
    </aside>
  );
}