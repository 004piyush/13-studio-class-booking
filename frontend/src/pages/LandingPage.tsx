import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  BellRing,
  ClipboardList,
  Clock,
  Mail,
  MapPin,
  Phone,
  RotateCcw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import reformerImg from '../assets/studio-reformer-room.jpg';
import receptionImg from '../assets/studio-reception.jpg';
import { AtelierLogo } from '../components/AtelierLogo';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';

const PLATFORM_FEATURES = [
  {
    title: 'Automated Waitlist & Capacity Control',
    description:
      'Instant waitlist placement when classes hit capacity and automatic #1 spot promotion the moment a reservation cancels.',
    icon: Users,
    metric: 'Zero overbooking',
  },
  {
    title: 'Dedicated Front-Desk & Instructor Views',
    description:
      'Front-desk coordinators manage schedules, memberships, and bookings, while instructors get focused class rosters for fast attendance check-ins.',
    icon: ShieldCheck,
    metric: 'Role-scoped views',
  },
  {
    title: 'Proactive Membership Renewal Alerts',
    description:
      'Surface memberships expiring within 7 days right on the daily desk view, with smart alert dismissal that resets automatically upon renewal.',
    icon: BellRing,
    metric: '7-day expiry window',
  },
  {
    title: 'Complete Reservation History',
    description:
      'Every booking, cancellation, waitlist promotion, and check-in is logged with timestamps and staff attribution.',
    icon: ClipboardList,
    metric: 'Append-only log',
  },
];

const WORKFLOW_STAGES = [
  {
    phase: 'Morning Desk Prep',
    summary: 'Open the studio with zero blind spots.',
    detail:
      'Review memberships entering the 7-day expiry window, renew passes at the desk in two clicks, or dismiss alerts for the current billing cycle.',
  },
  {
    phase: 'Midday Turnover',
    summary: 'Fill every mat and reformer automatically.',
    detail:
      'When a reserved member cancels before class, the earliest waitlisted guest steps straight into the roster and remaining queue positions re-index.',
  },
  {
    phase: 'Post-Class Close',
    summary: 'Settle attendance accurately after start time.',
    detail:
      'Instructors see only the classes they teach or co-teach and record Attended or No-Show outcomes with every transition captured on the timeline.',
  },
];

const TEAM_PROFILES = {
  coordinator: {
    label: 'Front-Desk Coordinators',
    headline: 'Full studio control across schedules, memberships, and waitlists.',
    items: [
      {
        title: 'Live Operations Desk',
        detail: 'Monitor daily room capacities, book members, and process cancellations in one modal.',
      },
      {
        title: 'Recurring Schedule Blocks',
        detail: 'Generate multi-week class series while automatically skipping studio holidays and conflicts.',
      },
      {
        title: 'Membership Lifecycle',
        detail: 'Track active, expiring-soon, and expired passes and block new bookings on lapsed plans.',
      },
      {
        title: 'Studio-Wide Audit Log',
        detail: 'Inspect every booking change, promotion, and staff note across all sessions.',
      },
    ],
  },
  instructor: {
    label: 'Studio Instructors',
    headline: 'A quiet, distraction-free roster built for the teaching floor.',
    items: [
      {
        title: 'Assigned Class Schedule',
        detail: 'View only the classes where you are scheduled as primary instructor or co-instructor.',
      },
      {
        title: 'Co-Teaching Visibility',
        detail: 'Coordinate shared reformer labs and dual-led workshops from a single roster.',
      },
      {
        title: 'One-Tap Attendance',
        detail: 'Mark Attended and No-Show check-ins as soon as the session start time arrives.',
      },
      {
        title: 'Per-Booking History',
        detail: 'Check when a guest was booked or promoted from the waitlist without leaving the roster.',
      },
    ],
  },
} as const;

export function LandingPage() {
  const { isAuthenticated, isInitializing } = useAuth();
  const [waitlistPromoted, setWaitlistPromoted] = useState(true);
  const [selectedTeam, setSelectedTeam] = useState<'coordinator' | 'instructor'>('coordinator');

  if (isInitializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F4F0] dark:bg-[#0D0F12] text-[#5E626A] dark:text-[#9CA3AF] text-sm">
        Loading Atelier Studio...
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const activeTeam = TEAM_PROFILES[selectedTeam];

  return (
    <div className="min-h-screen bg-[#F5F4F0] dark:bg-[#0D0F12] text-[#141518] dark:text-[#F0F2F5] flex flex-col">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-[#F5F4F0]/90 dark:bg-[#0D0F12]/90 backdrop-blur-md border-b border-[#E0DDD6] dark:border-[#262B34]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="shrink-0">
            <AtelierLogo />
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-[#5E626A] dark:text-[#9CA3AF]">
            <a
              href="#platform"
              className="hover:text-[#141518] dark:hover:text-[#F0F2F5] transition-colors"
            >
              Platform
            </a>
            <a
              href="#workflows"
              className="hover:text-[#141518] dark:hover:text-[#F0F2F5] transition-colors"
            >
              Workflows
            </a>
            <a
              href="#built-for-teams"
              className="hover:text-[#141518] dark:hover:text-[#F0F2F5] transition-colors"
            >
              Built for Teams
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <Link
              to="/login"
              className="px-4 py-1.5 text-sm font-medium text-white bg-[#1B3B6F] hover:bg-[#142D57] dark:bg-[#3B6FD4] dark:hover:bg-[#2E5DB8] rounded-md transition-colors"
            >
              Sign In
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-12 lg:pt-20 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-6 space-y-6 lg:pt-2">
              <div className="inline-flex items-center px-2.5 py-1 rounded-sm bg-[#EAEFF8] dark:bg-[#182438] border border-[#C8D6EE] dark:border-[#2A3F63] text-[11px] font-semibold tracking-[0.09em] text-[#1B3B6F] dark:text-[#7BA8F5]">
                STUDIO OPERATIONS PLATFORM
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-[46px] font-display font-bold text-[#141518] dark:text-[#F0F2F5] tracking-[-0.03em] leading-[1.09]">
                Run every class, waitlist, and front-desk shift without friction.
              </h1>

              <p className="text-base sm:text-[17px] text-[#5E626A] dark:text-[#9CA3AF] leading-relaxed max-w-xl">
                One calm workspace for boutique fitness studios—automating live session capacity,
                instant waitlist promotions, instructor rosters, and member renewals.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/login"
                  className="px-5 py-2.5 text-sm font-medium text-white bg-[#1B3B6F] hover:bg-[#142D57] dark:bg-[#3B6FD4] dark:hover:bg-[#2E5DB8] rounded-md transition-colors"
                >
                  Open Studio Portal
                </Link>
                <a
                  href="#platform"
                  className="px-5 py-2.5 text-sm font-medium text-[#141518] dark:text-[#F0F2F5] bg-white dark:bg-[#15181D] hover:bg-[#FAF9F7] dark:hover:bg-[#1E222A] border border-[#E0DDD6] dark:border-[#262B34] rounded-md transition-colors"
                >
                  Explore Workflows
                </a>
              </div>
            </div>

            {/* Interactive-Style Product Preview Ledger */}
            <div className="lg:col-span-6">
              <div className="bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] rounded-lg overflow-hidden">
                <div className="px-5 py-3 border-b border-[#E0DDD6] dark:border-[#262B34] bg-[#FAF9F7] dark:bg-[#111419] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#1B3B6F] dark:bg-[#5B8DEF]" />
                    <span className="text-xs font-semibold text-[#141518] dark:text-[#F0F2F5]">
                      Today&apos;s Operations Desk
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setWaitlistPromoted((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1B3B6F] dark:text-[#7BA8F5] hover:underline cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    {waitlistPromoted ? 'Preview pre-cancel state' : 'Simulate cancellation'}
                  </button>
                </div>

                {/* Alert Strip */}
                <div className="px-5 py-3 border-b border-[#E0DDD6] dark:border-[#262B34] bg-amber-50/70 dark:bg-amber-950/25 flex items-center justify-between gap-3">
                  <div className="text-xs text-amber-950 dark:text-amber-200">
                    <span className="font-semibold">7-Day Renewal Alert:</span>{' '}
                    <span className="text-amber-900 dark:text-amber-300">
                      Hannah Abbott expires in 3 days
                    </span>
                  </div>
                  <span className="shrink-0 text-[11px] font-medium text-[#1B3B6F] dark:text-[#7BA8F5]">
                    Renew / Dismiss
                  </span>
                </div>

                {/* Session Rows */}
                <div className="divide-y divide-[#E0DDD6] dark:divide-[#262B34]">
                  <div className="p-5 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs text-[#5E626A] dark:text-[#9CA3AF] tabular-nums">
                          8:00 AM – 9:00 AM
                        </div>
                        <h3 className="text-sm font-display font-bold text-[#141518] dark:text-[#F0F2F5] mt-0.5">
                          Morning Vinyasa Flow
                        </h3>
                        <div className="text-xs text-[#5E626A] dark:text-[#9CA3AF] mt-0.5">
                          Lotus Room, Sarah Connor
                        </div>
                      </div>
                      <span className="inline-block px-2 py-0.5 text-[11px] font-medium rounded border bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800 tabular-nums">
                        14 / 15 Booked
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[#ECEAE4] dark:bg-[#232830] rounded-full overflow-hidden">
                      <div className="h-full bg-[#1B3B6F] dark:bg-[#4F83E3] w-[93%]" />
                    </div>
                  </div>

                  <div className="p-5 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs text-[#5E626A] dark:text-[#9CA3AF] tabular-nums">
                            2:00 PM – 2:50 PM
                          </span>
                          {waitlistPromoted ? (
                            <span className="px-2 py-0.5 text-[11px] font-medium rounded border bg-[#EAEFF8] text-[#1B3B6F] border-[#C8D6EE] dark:bg-[#182438] dark:text-[#7BA8F5] dark:border-[#2A3F63]">
                              Waitlist #1 Promoted
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 text-[11px] font-medium rounded border bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800 tabular-nums">
                              2 on Waitlist
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-display font-bold text-[#141518] dark:text-[#F0F2F5] mt-1">
                          Power Pilates Reformer
                        </h3>
                        <div className="text-xs text-[#5E626A] dark:text-[#9CA3AF] mt-0.5">
                          Reformer Lab 1, Marcus Aurelius + Sarah Connor
                        </div>
                      </div>
                      <span className="px-2 py-0.5 text-[11px] font-medium rounded border bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800 tabular-nums shrink-0">
                        12 / 12 Full
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[#ECEAE4] dark:bg-[#232830] rounded-full overflow-hidden">
                      <div className="h-full bg-amber-600 dark:bg-amber-500 w-full" />
                    </div>
                    <div className="text-[11px] text-[#5E626A] dark:text-[#9CA3AF]">
                      {waitlistPromoted
                        ? 'Laura Croft moved from Waitlist #1 into confirmed roster; remaining queue updated.'
                        : 'Session at capacity. New reservations join the FIFO waitlist automatically.'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Studio Spaces Photographic Pair */}
          <div className="mt-14 grid grid-cols-1 md:grid-cols-12 gap-5">
            <figure className="md:col-span-7 bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] rounded-lg overflow-hidden">
              <div className="aspect-[16/9] overflow-hidden bg-[#ECEAE4] dark:bg-[#1B1F26]">
                <img
                  src={reformerImg}
                  alt="Atelier Studio sunlit reformer Pilates room with oak reformers and linen mats"
                  className="w-full h-full object-cover"
                />
              </div>
              <figcaption className="px-4 py-3 border-t border-[#E0DDD6] dark:border-[#262B34] flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#141518] dark:text-[#F0F2F5]">
                  Reformer Lab 1 &amp; Lotus Studio
                </span>
                <span className="text-[#5E626A] dark:text-[#9CA3AF]">
                  Small-group apparatus &amp; mat scheduling
                </span>
              </figcaption>
            </figure>

            <figure className="md:col-span-5 bg-white dark:bg-[#15181D] border border-[#E0DDD6] dark:border-[#262B34] rounded-lg overflow-hidden">
              <div className="aspect-[16/9] md:aspect-auto md:h-[calc(100%-41px)] overflow-hidden bg-[#ECEAE4] dark:bg-[#1B1F26]">
                <img
                  src={receptionImg}
                  alt="Atelier Studio minimalist travertine reception desk and lounge seating"
                  className="w-full h-full object-cover"
                />
              </div>
              <figcaption className="px-4 py-3 border-t border-[#E0DDD6] dark:border-[#262B34] flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#141518] dark:text-[#F0F2F5]">
                  Front-Desk Reception
                </span>
                <span className="text-[#5E626A] dark:text-[#9CA3AF]">
                  Check-ins, passes &amp; renewals
                </span>
              </figcaption>
            </figure>
          </div>
        </section>

        {/* Platform Capabilities Section */}
        <section
          id="platform"
          className="border-t border-[#E0DDD6] dark:border-[#262B34] bg-white dark:bg-[#121419]"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
            <div className="max-w-2xl mb-10">
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#141518] dark:text-[#F0F2F5] tracking-tight">
                Engineered for busy studio desks
              </h2>
              <p className="mt-2.5 text-sm sm:text-base text-[#5E626A] dark:text-[#9CA3AF]">
                Strict capacity rules, clean role boundaries, and complete reservation auditability
                across every shift.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 border-t border-l border-[#E0DDD6] dark:border-[#262B34]">
              {PLATFORM_FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <div
                    key={feature.title}
                    className="p-6 sm:p-8 border-r border-b border-[#E0DDD6] dark:border-[#262B34] flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <Icon className="w-4 h-4 text-[#1B3B6F] dark:text-[#7BA8F5]" />
                        <span className="text-[11px] font-medium text-[#5E626A] dark:text-[#9CA3AF]">
                          {feature.metric}
                        </span>
                      </div>
                      <h3 className="text-base font-display font-bold text-[#141518] dark:text-[#F0F2F5]">
                        {feature.title}
                      </h3>
                      <p className="text-sm text-[#5E626A] dark:text-[#9CA3AF] leading-relaxed">
                        {feature.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Daily Workflows Rhythm */}
        <section
          id="workflows"
          className="border-t border-[#E0DDD6] dark:border-[#262B34] bg-[#F5F4F0] dark:bg-[#0D0F12]"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
              <h2 className="text-2xl font-display font-bold text-[#141518] dark:text-[#F0F2F5] tracking-tight">
                How a studio day runs in Atelier
              </h2>
              <p className="text-sm text-[#5E626A] dark:text-[#9CA3AF] max-w-md">
                From early-morning desk check-ins to final evening attendance settlement.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {WORKFLOW_STAGES.map((stage) => (
                <div
                  key={stage.phase}
                  className="pt-4 border-t-2 border-[#1B3B6F] dark:border-[#4F83E3] space-y-2"
                >
                  <div className="text-xs font-semibold text-[#1B3B6F] dark:text-[#7BA8F5]">
                    {stage.phase}
                  </div>
                  <h3 className="text-base font-display font-bold text-[#141518] dark:text-[#F0F2F5]">
                    {stage.summary}
                  </h3>
                  <p className="text-sm text-[#5E626A] dark:text-[#9CA3AF] leading-relaxed">
                    {stage.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Built for Teams (Interactive Role Switcher + Bottom CTA) */}
        <section
          id="built-for-teams"
          className="border-t border-[#E0DDD6] dark:border-[#262B34] bg-white dark:bg-[#121419]"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div>
                <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#141518] dark:text-[#F0F2F5] tracking-tight">
                  Built for front-desk teams and instructors
                </h2>
                <p className="mt-2 text-sm sm:text-base text-[#5E626A] dark:text-[#9CA3AF]">
                  Switch between roles to see how each workspace adapts automatically.
                </p>
              </div>

              <div className="inline-flex p-1 rounded-md bg-[#F5F4F0] dark:bg-[#0D0F12] border border-[#E0DDD6] dark:border-[#262B34] self-start">
                <button
                  type="button"
                  onClick={() => setSelectedTeam('coordinator')}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                    selectedTeam === 'coordinator'
                      ? 'bg-[#1B3B6F] dark:bg-[#3B6FD4] text-white'
                      : 'text-[#5E626A] dark:text-[#9CA3AF] hover:text-[#141518] dark:hover:text-[#F0F2F5]'
                  }`}
                >
                  Front-Desk Coordinators
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTeam('instructor')}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                    selectedTeam === 'instructor'
                      ? 'bg-[#1B3B6F] dark:bg-[#3B6FD4] text-white'
                      : 'text-[#5E626A] dark:text-[#9CA3AF] hover:text-[#141518] dark:hover:text-[#F0F2F5]'
                  }`}
                >
                  Studio Instructors
                </button>
              </div>
            </div>

            <div className="border border-[#E0DDD6] dark:border-[#262B34] rounded-lg bg-[#FAF9F7] dark:bg-[#15181D] p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-[#E0DDD6] dark:border-[#262B34]">
                <div>
                  <div className="text-xs font-semibold text-[#1B3B6F] dark:text-[#7BA8F5]">
                    {activeTeam.label}
                  </div>
                  <h3 className="mt-1 text-lg font-display font-bold text-[#141518] dark:text-[#F0F2F5]">
                    {activeTeam.headline}
                  </h3>
                </div>
                <Link
                  to="/login"
                  className="shrink-0 text-xs font-semibold text-[#1B3B6F] dark:text-[#7BA8F5] hover:underline"
                >
                  Open this view in portal
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {activeTeam.items.map((item) => (
                  <div key={item.title} className="space-y-1">
                    <div className="text-sm font-semibold text-[#141518] dark:text-[#F0F2F5]">
                      {item.title}
                    </div>
                    <p className="text-sm text-[#5E626A] dark:text-[#9CA3AF] leading-relaxed">
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom CTA Banner */}
            <div className="p-6 sm:p-8 rounded-lg bg-[#1B3B6F] dark:bg-[#182438] border border-[#142D57] dark:border-[#2A3F63] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div>
                <h3 className="text-xl font-display font-bold text-white tracking-tight">
                  Ready to run today&apos;s schedule?
                </h3>
                <p className="mt-1 text-sm text-white/80">
                  Sign in to manage class rosters, waitlists, memberships, and attendance.
                </p>
              </div>
              <Link
                to="/login"
                className="shrink-0 inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium text-[#141518] bg-white hover:bg-[#EAEFF8] rounded-md transition-colors"
              >
                Sign In to Atelier Studio
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Structured Studio Product Footer */}
      <footer className="border-t border-[#E0DDD6] dark:border-[#262B34] bg-[#F5F4F0] dark:bg-[#0D0F12]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-[#E0DDD6] dark:border-[#262B34]">
            {/* Brand & Operating Hours */}
            <div className="space-y-3">
              <AtelierLogo />
              <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF] leading-relaxed">
                Calm, accurate scheduling and roster operations for boutique movement, Pilates,
                yoga, and conditioning studios.
              </p>
              <div className="flex items-start gap-2 text-xs text-[#5E626A] dark:text-[#9CA3AF] pt-1">
                <Clock className="w-3.5 h-3.5 text-[#1B3B6F] dark:text-[#7BA8F5] shrink-0 mt-0.5" />
                <div className="tabular-nums">
                  <div>Mon–Fri: 6:00 AM – 9:30 PM</div>
                  <div>Sat–Sun: 7:30 AM – 7:00 PM</div>
                </div>
              </div>
            </div>

            {/* Platform Links */}
            <div className="space-y-3">
              <h4 className="text-xs font-semibold text-[#141518] dark:text-[#F0F2F5]">
                Platform
              </h4>
              <ul className="space-y-2 text-xs text-[#5E626A] dark:text-[#9CA3AF]">
                <li>
                  <a href="#platform" className="hover:text-[#141518] dark:hover:text-[#F0F2F5]">
                    Capacity &amp; Waitlists
                  </a>
                </li>
                <li>
                  <a href="#workflows" className="hover:text-[#141518] dark:hover:text-[#F0F2F5]">
                    Daily Studio Workflows
                  </a>
                </li>
                <li>
                  <a
                    href="#built-for-teams"
                    className="hover:text-[#141518] dark:hover:text-[#F0F2F5]"
                  >
                    Coordinator &amp; Instructor Views
                  </a>
                </li>
                <li>
                  <Link
                    to="/login"
                    className="font-medium text-[#1B3B6F] dark:text-[#7BA8F5] hover:underline"
                  >
                    Open Studio Portal
                  </Link>
                </li>
              </ul>
            </div>

            {/* Support & Front Desk */}
            <div className="space-y-3">
              <h4 className="text-xs font-semibold text-[#141518] dark:text-[#F0F2F5]">
                Support &amp; Desk
              </h4>
              <ul className="space-y-2.5 text-xs text-[#5E626A] dark:text-[#9CA3AF]">
                <li className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-[#1B3B6F] dark:text-[#7BA8F5] shrink-0" />
                  <a
                    href="mailto:support@atelierstudio.app"
                    className="hover:text-[#141518] dark:hover:text-[#F0F2F5]"
                  >
                    support@atelierstudio.app
                  </a>
                </li>
                <li className="flex items-center gap-2 tabular-nums">
                  <Phone className="w-3.5 h-3.5 text-[#1B3B6F] dark:text-[#7BA8F5] shrink-0" />
                  <a
                    href="tel:+12125550148"
                    className="hover:text-[#141518] dark:hover:text-[#F0F2F5]"
                  >
                    +1 (212) 555-0148
                  </a>
                </li>
                <li className="text-[11px] leading-relaxed">
                  Coordinator support available daily from 6:00 AM – 8:00 PM EST.
                </li>
              </ul>
            </div>

            {/* Flagship Address */}
            <div className="space-y-3">
              <h4 className="text-xs font-semibold text-[#141518] dark:text-[#F0F2F5]">
                Flagship Studio
              </h4>
              <div className="flex items-start gap-2 text-xs text-[#5E626A] dark:text-[#9CA3AF]">
                <MapPin className="w-3.5 h-3.5 text-[#1B3B6F] dark:text-[#7BA8F5] shrink-0 mt-0.5" />
                <address className="not-italic leading-relaxed">
                  <div>418 Mercer Street, Suite 3B</div>
                  <div>SoHo, New York, NY 10013</div>
                </address>
              </div>
              <div className="text-[11px] text-[#5E626A] dark:text-[#9CA3AF] leading-relaxed">
                Rooms: Lotus Room, Reformer Lab 1, Cycling Dome, Main Arena
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#5E626A] dark:text-[#9CA3AF]">
            <span>© {new Date().getFullYear()} Atelier Studio. All rights reserved.</span>
            <div className="flex items-center gap-5">
              <a href="mailto:support@atelierstudio.app" className="hover:text-[#141518] dark:hover:text-[#F0F2F5]">
                Contact Support
              </a>
              <Link
                to="/login"
                className="font-medium text-[#1B3B6F] dark:text-[#7BA8F5] hover:underline"
              >
                Sign In
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
