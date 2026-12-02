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
                  ? 'bg-[#EAEFF8] dark:bg-[#182438] text-[#1B3B6F] dark:text-[#7BA8F5]'
                  : 'text-[#5E626A] dark:text-[#9CA3AF] hover:text-[#141518] dark:hover:text-[#F0F2F5] hover:bg-[#F5F4F0] dark:hover:bg-[#1E222A]'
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
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F5F4F0] dark:bg-[#0D0F12] text-[#141518] dark:text-[#F0F2F5]">
      {/* Desktop Left Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white dark:bg-[#15181D] border-r border-[#E0DDD6] dark:border-[#262B34] lg:sticky lg:top-0 lg:h-screen">
        <div className="px-5 py-5 border-b border-[#E0DDD6] dark:border-[#262B34]">
          <Link to="/dashboard">
            <AtelierLogo showSubtext />
          </Link>
        </div>

        <div className="flex-1 px-3 py-4 overflow-y-auto">{renderNavLinks()}</div>

        <div className="p-4 border-t border-[#E0DDD6] dark:border-[#262B34] bg-[#FAF9F7] dark:bg-[#111419] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#141518] dark:text-[#F0F2F5] truncate">
                {user?.name}
              </p>
              <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF] truncate">{user?.email}</p>
            </div>
            <span
              className={`shrink-0 px-2 py-0.5 text-[11px] font-medium rounded border ${
                isStaff
                  ? 'bg-[#EAEFF8] text-[#1B3B6F] border-[#C8D6EE] dark:bg-[#182438] dark:text-[#7BA8F5] dark:border-[#2A3F63]'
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
              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF] hover:text-[#141518] dark:hover:text-[#F0F2F5] bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] rounded-md hover:bg-[#FAF9F7] dark:hover:bg-[#1E222A] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
            <ThemeToggle compact />
          </div>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="lg:hidden sticky top-0 z-30 bg-white dark:bg-[#15181D] border-b border-[#E0DDD6] dark:border-[#262B34] px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Link to="/dashboard">
            <AtelierLogo compact />
          </Link>
          <span
            className={`px-1.5 py-0.5 text-[11px] font-medium rounded border ${
              isStaff
                ? 'bg-[#EAEFF8] text-[#1B3B6F] border-[#C8D6EE] dark:bg-[#182438] dark:text-[#7BA8F5] dark:border-[#2A3F63]'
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
            className="p-2 rounded-md text-[#5E626A] dark:text-[#9CA3AF] hover:bg-[#F5F4F0] dark:hover:bg-[#1E222A]"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="lg:hidden bg-white dark:bg-[#15181D] border-b border-[#E0DDD6] dark:border-[#262B34] px-4 py-3 space-y-3">
          {renderNavLinks(() => setMobileMenuOpen(false))}
          <div className="pt-3 border-t border-[#E0DDD6] dark:border-[#262B34] flex items-center justify-between">
            <div className="text-xs">
              <div className="font-medium text-[#141518] dark:text-[#F0F2F5]">{user?.name}</div>
              <div className="text-[#5E626A] dark:text-[#9CA3AF]">{user?.email}</div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#E0DDD6] dark:border-[#262B34] rounded-md text-[#5E626A] dark:text-[#9CA3AF]"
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
