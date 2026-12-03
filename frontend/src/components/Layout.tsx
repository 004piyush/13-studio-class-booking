import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  BookOpen,
  CalendarDays,
  ClipboardList,
  ListChecks,
  LogOut,
  Menu,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AtelierLogo } from './AtelierLogo';
import { ThemeToggle } from './ThemeToggle';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
}

export function Layout() {
  const { user, isStaff, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: NavItem[] = isStaff
    ? [
        { to: '/dashboard', label: "Today's Ops", icon: Activity, end: true },
        { to: '/schedule', label: 'Schedule', icon: CalendarDays },
        { to: '/bookings', label: 'All Bookings', icon: ListChecks },
        { to: '/classes', label: 'Classes', icon: BookOpen },
        { to: '/instructors', label: 'Instructors', icon: UserCheck },
        { to: '/members', label: 'Members', icon: Users },
        { to: '/audit-log', label: 'Audit Log', icon: ClipboardList },
      ]
    : [
        { to: '/dashboard', label: "My Sessions & Today's Ops", icon: Activity, end: true },
        { to: '/schedule', label: 'Schedule', icon: CalendarDays },
      ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav className="space-y-1">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-[#FDF3F0] dark:bg-[#2E1A15] text-[#C2593F] dark:text-[#E07A5F]'
                  : 'text-[#57534E] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#F5F5F4] hover:bg-[#FAF9F6] dark:hover:bg-[#24201E]'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FAF9F6] dark:bg-[#0C0A09] text-[#1C1917] dark:text-[#F5F5F4]">
      {/* Desktop Left Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white dark:bg-[#1C1917] border-r border-[#E7E5E4] dark:border-[#292524] lg:sticky lg:top-0 lg:h-screen">
        <div className="px-5 py-5 border-b border-[#E7E5E4] dark:border-[#292524]">
          <Link to="/dashboard">
            <AtelierLogo showSubtext />
          </Link>
        </div>

        <div className="flex-1 px-3 py-4 overflow-y-auto">{renderNavLinks()}</div>

        <div className="p-4 border-t border-[#E7E5E4] dark:border-[#292524] bg-[#F5F2EB] dark:bg-[#141210] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] truncate">
                {user?.name}
              </p>
              <p className="text-xs text-[#57534E] dark:text-[#A8A29E] truncate">{user?.email}</p>
            </div>
            <span
              className={`shrink-0 px-2 py-0.5 text-[11px] font-medium rounded border ${
                isStaff
                  ? 'bg-[#FDF3F0] text-[#C2593F] border-[#F0D5CC] dark:bg-[#2E1A15] dark:text-[#E07A5F] dark:border-[#4D2B22]'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
              }`}
            >
              {isStaff ? 'Staff' : 'Instructor'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleLogout}
              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#57534E] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#F5F5F4] bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-md hover:bg-[#F5F2EB] dark:hover:bg-[#24201E] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
            <ThemeToggle compact />
          </div>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="lg:hidden sticky top-0 z-30 bg-white dark:bg-[#1C1917] border-b border-[#E7E5E4] dark:border-[#292524] px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Link to="/dashboard">
            <AtelierLogo compact />
          </Link>
          <span
            className={`px-1.5 py-0.5 text-[11px] font-medium rounded border ${
              isStaff
                ? 'bg-[#FDF3F0] text-[#C2593F] border-[#F0D5CC] dark:bg-[#2E1A15] dark:text-[#E07A5F] dark:border-[#4D2B22]'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
            }`}
          >
            {isStaff ? 'Staff' : 'Instructor'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle compact />
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="p-2 rounded-md text-[#57534E] dark:text-[#A8A29E] hover:bg-[#FAF9F6] dark:hover:bg-[#24201E]"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="lg:hidden bg-white dark:bg-[#1C1917] border-b border-[#E7E5E4] dark:border-[#292524] px-4 py-3 space-y-3">
          {renderNavLinks(() => setMobileMenuOpen(false))}
          <div className="pt-3 border-t border-[#E7E5E4] dark:border-[#292524] flex items-center justify-between">
            <div className="text-xs">
              <div className="font-medium text-[#1C1917] dark:text-[#F5F5F4]">{user?.name}</div>
              <div className="text-[#57534E] dark:text-[#A8A29E]">{user?.email}</div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#E7E5E4] dark:border-[#292524] rounded-md text-[#57534E] dark:text-[#A8A29E]"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 min-w-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
