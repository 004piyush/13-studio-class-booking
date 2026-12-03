import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Info, KeyRound, ShieldCheck, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractErrorMessage } from '../api/client';
import { AtelierLogo } from '../components/AtelierLogo';
import { ThemeToggle } from '../components/ThemeToggle';

const DEMO_ACCOUNTS = [
  {
    key: 'staff',
    roleLabel: 'Staff Coordinator',
    badgeLabel: 'Staff',
    name: 'Alice Jenkins',
    email: 'staff.alice@studio.com',
    password: 'Password123!',
    description: 'Full access across bookings, waitlists, members, classes, analytics, and audit logs.',
    icon: ShieldCheck,
  },
  {
    key: 'instructor',
    roleLabel: 'Instructor (Sarah)',
    badgeLabel: 'Instructor',
    name: 'Sarah Connor',
    email: 'sarah.instructor@studio.com',
    password: 'Password123!',
    description: 'Scoped to assigned classes (Yoga + Pilates co-instructor), CSV export, and check-ins.',
    icon: UserCheck,
  },
  {
    key: 'instructor-marcus',
    roleLabel: 'Instructor (Marcus)',
    badgeLabel: 'Instructor',
    name: 'Marcus Aurelius',
    email: 'marcus.instructor@studio.com',
    password: 'Password123!',
    description: 'Scoped to assigned classes (Pilates + Vinyasa), CSV export, and check-ins.',
    icon: UserCheck,
  },
];

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const demo = searchParams.get('demo');
    if (!demo) return;
    const match = DEMO_ACCOUNTS.find((acct) => acct.key === demo);
    if (match) {
      setEmail(match.email);
      setPassword(match.password);
    }
  }, [searchParams]);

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
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-stone-950 text-stone-900 dark:text-stone-100 flex flex-col px-4 py-6">
      <div className="max-w-4xl w-full mx-auto flex items-center justify-between gap-4 mb-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Atelier Studio
        </Link>
        <ThemeToggle />
      </div>

      <div className="flex-1 flex flex-col justify-center">
        <div className="max-w-4xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Sign-In Card */}
          <div className="lg:col-span-7 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-lg p-6 sm:p-8">
            <div className="mb-6 space-y-3">
              <AtelierLogo />
              <div>
                <h1 className="text-xl font-display font-bold text-stone-900 dark:text-stone-100 tracking-tight">
                  Sign in to studio workspace
                </h1>
                <p className="text-sm text-stone-600 dark:text-stone-400 mt-0.5">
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
                  className="block text-sm font-medium text-stone-900 dark:text-stone-100 mb-1.5"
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
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-stone-950 border border-stone-200 dark:border-stone-800 rounded-md text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-[#C2593F]/20 focus:border-[#C2593F]"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-sm font-medium text-stone-900 dark:text-stone-100 mb-1.5"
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
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-stone-950 border border-stone-200 dark:border-stone-800 rounded-md text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-[#C2593F]/20 focus:border-[#C2593F]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-[#C2593F] hover:bg-[#A84830] disabled:opacity-60 text-white text-sm font-medium rounded-md transition-colors cursor-pointer"
              >
                {submitting ? 'Signing in...' : 'Sign in to workspace'}
              </button>
            </form>

            <div className="mt-5 flex items-start gap-2.5 px-3.5 py-2.5 rounded-md bg-[#FAF9F6] dark:bg-stone-950 border border-stone-200 dark:border-stone-800 text-xs text-stone-600 dark:text-stone-400">
              <Info className="w-4 h-4 text-stone-500 dark:text-stone-400 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Hosted on Render&apos;s free tier—the first API request after 15 minutes of
                inactivity may take 30–50 seconds while the server wakes up.
              </p>
            </div>
          </div>

          {/* Demo Credentials Card */}
          <div className="lg:col-span-5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-lg p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-stone-900 dark:text-stone-100 mb-1">
              <KeyRound className="w-4 h-4 text-[#C2593F] dark:text-[#E07A5F]" />
              <span>Demo credentials</span>
            </div>
            <p className="text-xs text-stone-600 dark:text-stone-400 mb-4">
              Select a Staff or Instructor pill to autofill the sign-in form.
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
                        ? 'bg-[#FDF3F0] dark:bg-[#2E1A15] border-[#C2593F] dark:border-[#D96F54]'
                        : 'bg-[#FAF9F6] dark:bg-stone-950 border-stone-200 dark:border-stone-800 hover:border-stone-300 dark:hover:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-900 dark:text-stone-100">
                        <Icon className="w-3.5 h-3.5 text-[#C2593F] dark:text-[#E07A5F]" />
                        {acct.roleLabel}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[11px] font-medium rounded-full border ${
                          isSelected
                            ? 'bg-[#C2593F] text-white border-[#C2593F]'
                            : 'bg-white dark:bg-stone-900 text-[#C2593F] dark:text-[#E07A5F] border-[#F0D5CC] dark:border-[#4D2B22]'
                        }`}
                      >
                        {acct.badgeLabel}
                      </span>
                    </div>
                    <div className="mt-1.5 text-xs text-stone-900 dark:text-stone-100 font-medium">
                      {acct.name}
                    </div>
                    <div className="text-[11px] text-stone-500 dark:text-stone-400">
                      {acct.email}
                    </div>
                    <p className="mt-1.5 text-[11px] text-stone-600 dark:text-stone-400 leading-relaxed">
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
