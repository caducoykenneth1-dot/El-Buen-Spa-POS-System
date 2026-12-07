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
} from 'lucide-react';
import { clsx } from 'clsx';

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
};

interface SidebarProps {
  navigation: NavItem[];
  currentPath: string;
}

export function Sidebar({ navigation, currentPath }: SidebarProps) {
  return (
    <aside className="fixed top-0 left-0 z-40 h-screen w-64 bg-white border-r border-neutral-200 lg:translate-x-0 transform transition-transform duration-300">
      <div className="flex h-full flex-col">
        <div className="flex h-16 items-center px-6 border-b border-neutral-200">
          <h1 className="text-xl font-bold text-primary-600">Spa POS</h1>
        </div>
        <nav className="flex-1 overflow-y-auto px-4 py-4 space-y-1">
          {navigation.map((item) => {
            const Icon = icons[item.icon as keyof typeof icons];
            const isActive = currentPath === item.href || currentPath.startsWith(item.href + '/');
            return (
              <NavLink
                key={item.href}
                to={item.href}
                className={clsx(
                  'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-primary-50 text-primary-700'
                    : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
                )}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>
        <div className="p-4 border-t border-neutral-200">
          <p className="text-xs text-neutral-500 text-center">v1.0.0</p>
        </div>
      </div>
    </aside>
  );
}