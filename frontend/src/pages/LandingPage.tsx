import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Clock, Mail, MapPin, Phone, RotateCcw } from 'lucide-react';
import reformerImg from '../assets/studio-reformer-room.jpg';
import receptionImg from '../assets/studio-reception.jpg';
import { AtelierLogo } from '../components/AtelierLogo';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';

const CORE_WORKFLOWS = [
  {
    title: 'Roster & FIFO Waitlists',
    tag: 'Capacity control',
    description:
      'Bookings beyond room capacity route directly into an ordered waitlist. When a confirmed reservation cancels, the first queued guest promotes automatically and remaining positions re-index.',
  },
  {
    title: 'Instructor Check-In & CSV Export',
    tag: 'Floor operations',
    description:
      'Instructors see only sessions where they teach or co-teach, record Attended and No-Show outcomes after start time, and download UTF-8 roster sheets in one click.',
  },
  {
    title: 'Membership Expiry Tracking',
    tag: 'Renewal lifecycle',
    description:
      'Expired memberships are blocked on new bookings at the API boundary. Passes within seven days surface on the desk alert strip, and dismissals reset automatically after renewal.',
  },
  {
    title: '8-Week Attendance Analytics',
    tag: 'Reporting & audit',
    description:
      'Monitor active members, weekly session volume, class-by-class attendance rates, and an 8-week trend alongside searchable bookings and append-only staff notes.',
  },
];

const TEAM_VIEWS = {
  coordinator: {
    label: 'Front-Desk Coordinators',
    headline: 'Full studio control across schedules, memberships, bookings, and waitlists.',
    items: [
      {
        title: 'Live Operations Desk',
        detail: 'Track room capacities, book members, process cancellations, and handle 7-day renewals from one view.',
      },
      {
        title: 'Single & Recurring Scheduling',
        detail: 'Create or edit sessions, assign co-instructors anytime, and generate multi-week blocks with conflict detection.',
      },
      {
        title: 'Searchable Bookings & Notes',
        detail: 'Filter bookings across every class and member with server-side pagination and append-only staff timeline notes.',
      },
      {
        title: 'Studio-Wide Audit Trail',
        detail: 'Inspect every booking creation, waitlist promotion, and attendance check with actor attribution.',
      },
    ],
  },
  instructor: {
    label: 'Studio Instructors',
    headline: 'A focused roster built for the teaching floor with zero administrative noise.',
    items: [
      {
        title: 'Assigned Class Schedule',
        detail: 'View only the classes where you are scheduled as primary instructor or co-instructor.',
      },
      {
        title: 'Co-Teaching Visibility',
        detail: 'Coordinate shared reformer labs and dual-led workshops from one synchronized roster.',
      },
      {
        title: 'Post-Start Attendance',
        detail: 'Settle Attended and No-Show check-ins once the session start time arrives.',
      },
      {
        title: 'CSV Roster Export',
        detail: 'Export attendance sheets for any assigned session directly from the roster header.',
      },
    ],
  },
} as const;

export function LandingPage() {
  const { isAuthenticated, isInitializing } = useAuth();
  const [waitlistPromoted, setWaitlistPromoted] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState<'coordinator' | 'instructor'>('coordinator');

  if (isInitializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] dark:bg-stone-950 text-stone-600 dark:text-stone-400 text-sm">
        Loading Atelier Studio...
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const activeTeam = TEAM_VIEWS[selectedTeam];

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-stone-950 text-stone-900 dark:text-stone-100 flex flex-col">
      {/* Editorial Top Navbar */}
      <header className="sticky top-0 z-30 bg-[#FAF9F6]/95 dark:bg-stone-950/95 backdrop-blur-sm border-b border-stone-200 dark:border-stone-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="shrink-0">
            <AtelierLogo />
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-stone-600 dark:text-stone-400">
            <a
              href="#workflows"
              className="hover:text-stone-900 dark:hover:text-stone-100 transition-colors"
            >
              Workflows
            </a>
            <a
              href="#spaces"
              className="hover:text-stone-900 dark:hover:text-stone-100 transition-colors"
            >
              Studios
            </a>
            <a
              href="#roles"
              className="hover:text-stone-900 dark:hover:text-stone-100 transition-colors"
            >
              Roles
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link
              to="/login"
              className="hidden sm:inline-block px-2.5 py-1.5 text-sm font-medium text-stone-700 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100 transition-colors"
            >
              Sign In
            </Link>
            <Link
              to="/login"
              className="px-4 py-2 text-sm font-medium text-white bg-[#C2593F] hover:bg-[#A84830] rounded-md transition-colors"
            >
              Open Workspace
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Split Hero Section */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-14 lg:pt-20 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-6 space-y-6 lg:pt-3">
              <h1 className="text-4xl sm:text-5xl lg:text-[52px] font-editorial font-medium text-stone-900 dark:text-stone-100 tracking-[-0.02em] leading-[1.06] max-w-xl">
                Studio scheduling, rosters, and waitlists—built for daily operations.
              </h1>

              <p className="text-base sm:text-[17px] text-stone-600 dark:text-stone-400 leading-relaxed max-w-lg">
                Manage class capacities, automatic waitlist promotions, instructor check-ins, and
                member renewals from one calm, role-scoped front-desk workspace.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/login"
                  className="px-5 py-2.5 text-sm font-medium text-white bg-[#C2593F] hover:bg-[#A84830] rounded-md transition-colors"
                >
                  Open Studio Workspace
                </Link>
                <a
                  href="#workflows"
                  className="px-5 py-2.5 text-sm font-medium text-stone-900 dark:text-stone-100 bg-white dark:bg-stone-900 hover:bg-stone-100 dark:hover:bg-stone-800 border border-stone-200 dark:border-stone-800 rounded-md transition-colors"
                >
                  Explore Workflows
                </a>
              </div>

              <div className="pt-3 border-t border-stone-200 dark:border-stone-800 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-stone-600 dark:text-stone-400">
                <span className="font-medium text-stone-800 dark:text-stone-200">
                  Quick Demo Access:
                </span>
                <Link
                  to="/login?demo=staff"
                  className="font-medium text-[#C2593F] dark:text-[#E07A5F] hover:underline"
                >
                  Staff Coordinator (Alice Jenkins)
                </Link>
                <Link
                  to="/login?demo=instructor"
                  className="font-medium text-[#C2593F] dark:text-[#E07A5F] hover:underline"
                >
                  Studio Instructor (Sarah Connor)
                </Link>
              </div>
            </div>

            {/* Live Studio Schedule Preview Card */}
            <div className="lg:col-span-6">
              <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-stone-200 dark:border-stone-800 bg-[#F5F2EB] dark:bg-stone-950/60 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                      Live Studio Schedule Preview
                    </div>
                    <div className="text-[11px] text-stone-500 dark:text-stone-400">
                      Today&apos;s active sessions and capacity state
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setWaitlistPromoted((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-[#C2593F] dark:text-[#E07A5F] bg-[#FDF3F0] dark:bg-[#2E1A15] border border-[#F0D5CC] dark:border-[#4D2B22] rounded-md hover:bg-[#FAE7E1] dark:hover:bg-[#3A221C] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    {waitlistPromoted ? 'Reset preview' : 'Simulate cancellation'}
                  </button>
                </div>

                {/* Session 1: Power Pilates Reformer */}
                <div className="divide-y divide-stone-200 dark:divide-stone-800">
                  <div className="p-5 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                          2:00 PM – 2:50 PM
                        </div>
                        <h2 className="text-sm font-display font-bold text-stone-900 dark:text-stone-100 mt-0.5">
                          Power Pilates Reformer
                        </h2>
                        <div className="text-xs text-stone-600 dark:text-stone-400 mt-0.5">
                          Reformer Lab 1, Marcus Aurelius + Sarah Connor
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                        <span className="px-2 py-0.5 text-[11px] font-medium rounded border bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800 tabular-nums">
                          3/3 Full
                        </span>
                        <span className="px-2 py-0.5 text-[11px] font-medium rounded border bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800 tabular-nums">
                          {waitlistPromoted ? '1 Waitlisted' : '2 Waitlisted'}
                        </span>
                      </div>
                    </div>

                    <div className="w-full h-1.5 bg-stone-200 dark:bg-stone-800 rounded-full overflow-hidden">
                      <div className="h-full bg-amber-600 dark:bg-amber-500 w-full" />
                    </div>

                    <div className="text-[11px] text-stone-600 dark:text-stone-400">
                      {waitlistPromoted ? (
                        <span className="text-emerald-800 dark:text-emerald-300 font-medium">
                          Booked cancellation detected: Laura Croft promoted from Waitlist #1 to
                          Booked; Michael Scott moved to #1.
                        </span>
                      ) : (
                        <span>
                          Apparatus at capacity. New requests join the FIFO queue automatically.
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Session 2: Vinyasa Flow Yoga */}
                  <div className="p-5 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                          7:00 AM – 8:00 AM
                        </div>
                        <h2 className="text-sm font-display font-bold text-stone-900 dark:text-stone-100 mt-0.5">
                          Vinyasa Flow Yoga
                        </h2>
                        <div className="text-xs text-stone-600 dark:text-stone-400 mt-0.5">
                          Studio A - Lotus Room, Sarah Connor
                        </div>
                      </div>
                      <span className="px-2 py-0.5 text-[11px] font-medium rounded border bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800 tabular-nums shrink-0">
                        11/15 Open
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-stone-200 dark:bg-stone-800 rounded-full overflow-hidden">
                      <div className="h-full bg-[#C2593F] dark:bg-[#D96F54] w-[73%]" />
                    </div>
                  </div>

                  {/* Session 3: HIIT Circuit Blaze */}
                  <div className="p-5 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                          6:00 PM – 6:45 PM
                        </div>
                        <h2 className="text-sm font-display font-bold text-stone-900 dark:text-stone-100 mt-0.5">
                          HIIT Circuit Blaze
                        </h2>
                        <div className="text-xs text-stone-600 dark:text-stone-400 mt-0.5">
                          Main Arena, Elena Rostova
                        </div>
                      </div>
                      <span className="px-2 py-0.5 text-[11px] font-medium rounded border bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800 tabular-nums shrink-0">
                        14/20 Open
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-stone-200 dark:bg-stone-800 rounded-full overflow-hidden">
                      <div className="h-full bg-[#C2593F] dark:bg-[#D96F54] w-[70%]" />
                    </div>
                  </div>
                </div>

                {/* Quiet Alert Strip */}
                <div className="px-5 py-3 border-t border-stone-200 dark:border-stone-800 bg-amber-50/70 dark:bg-amber-950/25 flex items-center justify-between gap-3 text-xs">
                  <div className="text-amber-950 dark:text-amber-200">
                    <span className="font-semibold">7-Day Renewal Alert:</span>{' '}
                    <span className="text-amber-900 dark:text-amber-300">
                      Hannah Abbott expires in 3 days
                    </span>
                  </div>
                  <span className="shrink-0 font-medium text-[#C2593F] dark:text-[#E07A5F]">
                    Renew / Dismiss
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Studio Spaces Photographic Pair */}
          <div id="spaces" className="mt-14 grid grid-cols-1 md:grid-cols-12 gap-5">
            <figure className="md:col-span-7 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-lg overflow-hidden">
              <div className="aspect-[16/9] overflow-hidden bg-stone-200 dark:bg-stone-800">
                <img
                  src={reformerImg}
                  alt="Atelier Studio sunlit reformer Pilates room with oak reformers and linen mats"
                  className="w-full h-full object-cover"
                />
              </div>
              <figcaption className="px-4 py-3 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-stone-900 dark:text-stone-100">
                  Reformer Lab 1 &amp; Lotus Studio
                </span>
                <span className="text-stone-600 dark:text-stone-400">
                  Small-group apparatus &amp; mat scheduling
                </span>
              </figcaption>
            </figure>

            <figure className="md:col-span-5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-lg overflow-hidden">
              <div className="aspect-[16/9] md:aspect-auto md:h-[calc(100%-41px)] overflow-hidden bg-stone-200 dark:bg-stone-800">
                <img
                  src={receptionImg}
                  alt="Atelier Studio minimalist travertine reception desk and lounge seating"
                  className="w-full h-full object-cover"
                />
              </div>
              <figcaption className="px-4 py-3 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-stone-900 dark:text-stone-100">
                  Front-Desk Reception
                </span>
                <span className="text-stone-600 dark:text-stone-400">
                  Check-ins, passes &amp; renewals
                </span>
              </figcaption>
            </figure>
          </div>
        </section>

        {/* Core Workflows Architectural Ledger */}
        <section
          id="workflows"
          className="border-t border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/50"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
            <div className="max-w-2xl mb-10">
              <h2 className="text-3xl sm:text-4xl font-editorial font-medium text-stone-900 dark:text-stone-100 tracking-[-0.02em]">
                Core Workflows
              </h2>
              <p className="mt-2.5 text-sm sm:text-base text-stone-600 dark:text-stone-400 leading-relaxed">
                Every shift relies on predictable booking state transitions, strict role boundaries,
                and an immutable record of what changed.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 border-t border-l border-stone-200 dark:border-stone-800">
              {CORE_WORKFLOWS.map((workflow) => (
                <div
                  key={workflow.title}
                  className="p-6 sm:p-8 border-r border-b border-stone-200 dark:border-stone-800 space-y-2.5 bg-white dark:bg-stone-900"
                >
                  <div className="text-xs font-medium text-[#C2593F] dark:text-[#E07A5F]">
                    {workflow.tag}
                  </div>
                  <h3 className="text-lg font-display font-bold text-stone-900 dark:text-stone-100">
                    {workflow.title}
                  </h3>
                  <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                    {workflow.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Role Views Section */}
        <section
          id="roles"
          className="border-t border-stone-200 dark:border-stone-800 bg-[#FAF9F6] dark:bg-stone-950"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div>
                <h2 className="text-3xl sm:text-4xl font-editorial font-medium text-stone-900 dark:text-stone-100 tracking-[-0.02em]">
                  Built for front-desk teams and instructors
                </h2>
                <p className="mt-2 text-sm sm:text-base text-stone-600 dark:text-stone-400">
                  Permissions and views adapt to each role at the server boundary.
                </p>
              </div>

              <div className="inline-flex p-1 rounded-md bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 self-start">
                <button
                  type="button"
                  onClick={() => setSelectedTeam('coordinator')}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                    selectedTeam === 'coordinator'
                      ? 'bg-[#C2593F] text-white'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                  }`}
                >
                  Front-Desk Coordinators
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTeam('instructor')}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                    selectedTeam === 'instructor'
                      ? 'bg-[#C2593F] text-white'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                  }`}
                >
                  Studio Instructors
                </button>
              </div>
            </div>

            <div className="border border-stone-200 dark:border-stone-800 rounded-lg bg-white dark:bg-stone-900 p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-stone-200 dark:border-stone-800">
                <div>
                  <div className="text-xs font-semibold text-[#C2593F] dark:text-[#E07A5F]">
                    {activeTeam.label}
                  </div>
                  <h3 className="mt-1 text-lg font-display font-bold text-stone-900 dark:text-stone-100">
                    {activeTeam.headline}
                  </h3>
                </div>
                <Link
                  to={selectedTeam === 'coordinator' ? '/login?demo=staff' : '/login?demo=instructor'}
                  className="shrink-0 text-xs font-semibold text-[#C2593F] dark:text-[#E07A5F] hover:underline"
                >
                  Try this role in workspace
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {activeTeam.items.map((item) => (
                  <div key={item.title} className="space-y-1">
                    <div className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                      {item.title}
                    </div>
                    <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom Callout */}
            <div className="p-6 sm:p-8 rounded-lg bg-stone-900 dark:bg-stone-900 border border-stone-800 text-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div>
                <h3 className="text-2xl font-editorial font-medium text-white tracking-[-0.015em]">
                  Ready to open today&apos;s schedule?
                </h3>
                <p className="mt-1 text-sm text-stone-300">
                  Sign in with seeded staff or instructor credentials to test rosters, waitlists, and
                  analytics.
                </p>
              </div>
              <Link
                to="/login"
                className="shrink-0 inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium text-white bg-[#C2593F] hover:bg-[#A84830] rounded-md transition-colors"
              >
                Open Studio Workspace
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Studio Footer */}
      <footer className="border-t border-stone-200 dark:border-stone-800 bg-[#FAF9F6] dark:bg-stone-950">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-stone-200 dark:border-stone-800">
            <div className="space-y-3">
              <AtelierLogo />
              <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                Scheduling, roster control, and attendance operations for boutique Pilates, yoga,
                cycling, and conditioning studios.
              </p>
              <div className="flex items-start gap-2 text-xs text-stone-600 dark:text-stone-400 pt-1">
                <Clock className="w-3.5 h-3.5 text-[#C2593F] dark:text-[#E07A5F] shrink-0 mt-0.5" />
                <div className="tabular-nums">
                  <div>Mon–Fri: 6:00 AM – 9:30 PM</div>
                  <div>Sat–Sun: 7:30 AM – 7:00 PM</div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                Workspace
              </h4>
              <ul className="space-y-2 text-xs text-stone-600 dark:text-stone-400">
                <li>
                  <a href="#workflows" className="hover:text-stone-900 dark:hover:text-stone-100">
                    Core Workflows
                  </a>
                </li>
                <li>
                  <a href="#spaces" className="hover:text-stone-900 dark:hover:text-stone-100">
                    Studio Rooms
                  </a>
                </li>
                <li>
                  <a href="#roles" className="hover:text-stone-900 dark:hover:text-stone-100">
                    Staff &amp; Instructor Views
                  </a>
                </li>
                <li>
                  <Link
                    to="/login"
                    className="font-medium text-[#C2593F] dark:text-[#E07A5F] hover:underline"
                  >
                    Open Studio Workspace
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                Front Desk Support
              </h4>
              <ul className="space-y-2.5 text-xs text-stone-600 dark:text-stone-400">
                <li className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-[#C2593F] dark:text-[#E07A5F] shrink-0" />
                  <a
                    href="mailto:support@atelierstudio.app"
                    className="hover:text-stone-900 dark:hover:text-stone-100"
                  >
                    support@atelierstudio.app
                  </a>
                </li>
                <li className="flex items-center gap-2 tabular-nums">
                  <Phone className="w-3.5 h-3.5 text-[#C2593F] dark:text-[#E07A5F] shrink-0" />
                  <a
                    href="tel:+12125550148"
                    className="hover:text-stone-900 dark:hover:text-stone-100"
                  >
                    +1 (212) 555-0148
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                Flagship Studio
              </h4>
              <div className="flex items-start gap-2 text-xs text-stone-600 dark:text-stone-400">
                <MapPin className="w-3.5 h-3.5 text-[#C2593F] dark:text-[#E07A5F] shrink-0 mt-0.5" />
                <address className="not-italic leading-relaxed">
                  <div>418 Mercer Street, Suite 3B</div>
                  <div>SoHo, New York, NY 10013</div>
                </address>
              </div>
              <div className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed">
                Lotus Room, Reformer Lab 1, Cycling Dome, Main Arena
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-600 dark:text-stone-400">
            <span>© {new Date().getFullYear()} Atelier Studio</span>
            <div className="flex items-center gap-5">
              <Link to="/login" className="font-medium text-[#C2593F] dark:text-[#E07A5F] hover:underline">
                Sign In
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
