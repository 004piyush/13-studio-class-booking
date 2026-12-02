import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, Info, KeyRound, ShieldCheck, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractErrorMessage } from '../api/client';
import { AtelierLogo } from '../components/AtelierLogo';
import { ThemeToggle } from '../components/ThemeToggle';

const DEMO_ACCOUNTS = [
  {
    roleLabel: 'Staff Coordinator',
    name: 'Alice Jenkins',
    email: 'staff.alice@studio.com',
    password: 'Password123!',
    description: 'Full access: bookings, waitlists, members, classes & audit log.',
    icon: ShieldCheck,
  },
  {
    roleLabel: 'Instructor (Sarah)',
    name: 'Sarah Connor',
    email: 'sarah.instructor@studio.com',
    password: 'Password123!',
    description: 'Scoped to assigned classes (Yoga + Pilates co-instructor) & attendance.',
    icon: UserCheck,
  },
  {
    roleLabel: 'Instructor (Marcus)',
    name: 'Marcus Aurelius',
    email: 'marcus.instructor@studio.com',
    password: 'Password123!',
    description: 'Scoped to assigned classes (Pilates + Vinyasa) & attendance.',
    icon: UserCheck,
  },
];

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  const applyDemoCredentials = (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[#F5F4F0] dark:bg-[#0D0F12] text-[#141518] dark:text-[#F0F2F5] flex flex-col px-4 py-6">
      <div className="max-w-4xl w-full mx-auto flex items-center justify-between gap-4 mb-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF] hover:text-[#141518] dark:hover:text-[#F0F2F5] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Atelier Studio
        </Link>
        <ThemeToggle />
      </div>

      <div className="flex-1 flex flex-col justify-center">
        <div className="max-w-4xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Sign-In Form */}
          <div className="lg:col-span-7 bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] rounded-lg p-6 sm:p-8">
            <div className="mb-6 space-y-2">
              <AtelierLogo />
              <div>
                <h1 className="text-xl font-display font-bold text-[#141518] dark:text-[#F0F2F5] tracking-tight">
                  Sign in to operations portal
                </h1>
                <p className="text-sm text-[#5E626A] dark:text-[#9CA3AF]">
                  Manage class rosters, waitlists, memberships, and attendance.
                </p>
              </div>
            </div>

            {error && (
              <div className="mb-5 px-4 py-3 rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-sm font-medium text-[#141518] dark:text-[#F0F2F5] mb-1.5"
                >
                  Work email
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@studio.com"
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0D0F12] border border-[#E0DDD6] dark:border-[#262B34] rounded-md text-[#141518] dark:text-[#F0F2F5] placeholder:text-[#5E626A]/60 dark:placeholder:text-[#9CA3AF]/60 focus:outline-none focus:ring-2 focus:ring-[#1B3B6F]/25 focus:border-[#1B3B6F] dark:focus:border-[#4F83E3]"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-sm font-medium text-[#141518] dark:text-[#F0F2F5] mb-1.5"
                >
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0D0F12] border border-[#E0DDD6] dark:border-[#262B34] rounded-md text-[#141518] dark:text-[#F0F2F5] placeholder:text-[#5E626A]/60 dark:placeholder:text-[#9CA3AF]/60 focus:outline-none focus:ring-2 focus:ring-[#1B3B6F]/25 focus:border-[#1B3B6F] dark:focus:border-[#4F83E3]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-[#1B3B6F] hover:bg-[#142D57] dark:bg-[#3B6FD4] dark:hover:bg-[#2E5DB8] disabled:opacity-60 text-white text-sm font-medium rounded-md transition-colors cursor-pointer"
              >
                {submitting ? 'Signing in...' : 'Sign in to workspace'}
              </button>
            </form>

            <div className="mt-5 flex items-start gap-2.5 px-3.5 py-2.5 rounded-md bg-[#FAF9F7] dark:bg-[#111419] border border-[#E0DDD6] dark:border-[#262B34] text-xs text-[#5E626A] dark:text-[#9CA3AF]">
              <Info className="w-4 h-4 text-[#1B3B6F] dark:text-[#7BA8F5] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Hosted on Render&apos;s free tier—the first API request after 15 minutes of inactivity may take 30–50 seconds while the server wakes up.
              </p>
            </div>
          </div>

          {/* Quick Demo Credentials */}
          <div className="lg:col-span-5 bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] rounded-lg p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#141518] dark:text-[#F0F2F5] mb-1">
              <KeyRound className="w-4 h-4 text-[#1B3B6F] dark:text-[#7BA8F5]" />
              <span>Demo credentials</span>
            </div>
            <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF] mb-4">
              Click an account below to autofill the sign-in form and test role-based permissions.
            </p>

            <div className="space-y-2.5">
              {DEMO_ACCOUNTS.map((acct) => {
                const Icon = acct.icon;
                const isSelected = email === acct.email;
                return (
                  <button
                    key={acct.email}
                    type="button"
                    onClick={() => applyDemoCredentials(acct.email, acct.password)}
                    className={`w-full text-left p-3.5 rounded-md border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#EAEFF8] dark:bg-[#182438] border-[#1B3B6F] dark:border-[#4F83E3]'
                        : 'bg-[#FAF9F7] dark:bg-[#111419] border-[#E0DDD6] dark:border-[#262B34] hover:border-[#1B3B6F]/50 dark:hover:border-[#4F83E3]/60 hover:bg-white dark:hover:bg-[#1B1F26]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#141518] dark:text-[#F0F2F5]">
                        <Icon className="w-3.5 h-3.5 text-[#1B3B6F] dark:text-[#7BA8F5]" />
                        {acct.roleLabel}
                      </span>
                      <span className="text-[11px] font-medium text-[#1B3B6F] dark:text-[#7BA8F5]">
                        Autofill
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-[#141518] dark:text-[#F0F2F5] font-medium">
                      {acct.name}
                    </div>
                    <div className="text-[11px] text-[#5E626A] dark:text-[#9CA3AF]">{acct.email}</div>
                    <p className="mt-1.5 text-[11px] text-[#5E626A] dark:text-[#9CA3AF] leading-relaxed">
                      {acct.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
