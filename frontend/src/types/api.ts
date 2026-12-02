export type Role = 'STAFF' | 'INSTRUCTOR';

export interface UserDto {
  id: number;
  name: string;
  email: string;
  role: Role;
}

export interface InstructorNextSessionDto {
  id: number;
  classTitle: string;
  discipline: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  durationMinutes?: number;
  room: string;
  assignmentRole: 'PRIMARY' | 'CO_INSTRUCTOR';
}

export interface InstructorSummaryDto extends UserDto {
  fullName: string;
  upcomingCount: number;
  primaryCount: number;
  coTaughtCount: number;
  disciplines: string[];
  nextSession: InstructorNextSessionDto | null;
}

export interface CreateInstructorPayload {
  fullName: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: UserDto;
}

export interface ApiErrorResponse {
  timestamp?: string;
  status?: number;
  error?: string;
  message: string;
}

export interface StudioClassResponse {
  id: number;
  title: string;
  description: string | null;
  discipline: string;
  defaultDurationMinutes: number;
  defaultCapacity: number;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StudioClassPayload {
  title: string;
  description?: string;
  discipline: string;
  defaultDurationMinutes: number;
  defaultCapacity: number;
}

export type MembershipStatus = 'ACTIVE' | 'EXPIRING_SOON' | 'EXPIRED';

export interface MemberResponse {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  membershipExpiryDate: string;
  dismissedForExpiryDate: string | null;
  membershipStatus: MembershipStatus;
  isAlertVisible: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MemberPayload {
  name: string;
  email: string;
  phone?: string;
  membershipExpiryDate: string;
}

export interface RenewMembershipPayload {
  newExpiryDate?: string;
  monthsToAdd?: number;
}

export type BookingStatus = 'BOOKED' | 'WAITLISTED' | 'ATTENDED' | 'NO_SHOW' | 'CANCELLED';

export interface RosterEntryDto {
  bookingId: number;
  memberId: number;
  memberName: string;
  memberEmail: string;
  status: BookingStatus;
  waitlistPosition: number | null;
  bookedAt: string;
}

export interface SessionResponse {
  id: number;
  classId: number;
  classTitle: string;
  discipline: string;
  studioClass: StudioClassResponse;
  sessionDate: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  capacity: number;
  room: string;
  primaryInstructor: UserDto;
  coInstructors: UserDto[];
  bookedCount: number;
  waitlistedCount: number;
  availableSpots: number;
  isFull: boolean;
  bookedRoster: RosterEntryDto[];
  waitlistedRoster: RosterEntryDto[];
  createdAt: string;
  updatedAt: string;
}

export type DayOfWeek =
  | 'MONDAY'
  | 'TUESDAY'
  | 'WEDNESDAY'
  | 'THURSDAY'
  | 'FRIDAY'
  | 'SATURDAY'
  | 'SUNDAY';

export interface CreateSessionPayload {
  classId: number;
  sessionDate: string;
  startTime: string;
  durationMinutes?: number;
  capacity?: number;
  room: string;
  primaryInstructorId: number;
  coInstructorIds?: number[];
}

export interface UpdateSessionPayload {
  sessionDate: string;
  startTime: string;
  durationMinutes: number;
  capacity: number;
  room: string;
  primaryInstructorId: number;
  coInstructorIds: number[];
}

export interface RecurringSessionPayload {
  classId: number;
  startDate: string;
  endDate: string;
  daysOfWeek: DayOfWeek[];
  startTime: string;
  durationMinutes?: number;
  capacity?: number;
  room: string;
  primaryInstructorId: number;
  coInstructorIds?: number[];
  skipDates?: string[];
}

export interface RecurringSessionResult {
  createdCount: number;
  skippedCount: number;
  createdSessions: SessionResponse[];
  skippedDates: { date: string; reason: string }[];
}

export interface SessionFilterParams {
  date?: string;
  from?: string;
  to?: string;
  classId?: number;
  instructorId?: number;
  discipline?: string;
  onlyAvailable?: boolean;
}

export interface BookingMemberSummary {
  id: number;
  name: string;
  email: string;
  membershipExpiryDate: string;
}

export interface BookingSessionSummary {
  id: number;
  classId: number;
  classTitle: string;
  sessionDate: string;
  startTime: string;
  room: string;
  primaryInstructorName: string | null;
}

export interface BookingResponse {
  id: number;
  member: BookingMemberSummary;
  session: BookingSessionSummary;
  status: BookingStatus;
  waitlistPosition: number | null;
  bookedAt: string;
  updatedAt: string;
}

export interface CreateBookingPayload {
  sessionId: number;
  memberId: number;
  note?: string;
}

export interface BookingHistoryResponse {
  id: number;
  bookingId: number;
  oldStatus: BookingStatus | null;
  newStatus: BookingStatus;
  changedByName: string;
  changedByRole: string;
  note: string | null;
  createdAt: string;
}

export interface BookingPageItemDto {
  bookingId: number;
  memberId: number;
  memberName: string;
  memberEmail: string;
  sessionId: number;
  classTitle: string;
  sessionDate: string;
  startTime: string;
  status: BookingStatus;
  waitlistPosition: number | null;
  createdAt: string;
}

export interface SpringPage<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  first: boolean;
  last: boolean;
  empty: boolean;
}

export interface BookingListParams {
  search?: string;
  status?: BookingStatus | '';
  classId?: number;
  page?: number;
  size?: number;
  sort?: string;
}

export interface DashboardHeadlineMetrics {
  activeMembersCount: number;
  sessionsThisWeekCount: number;
  overallAttendanceRate: number;
  activeWaitlistedCount: number;
}

export interface StatusCountItem {
  status: BookingStatus;
  count: number;
}

export interface ClassPerformanceItem {
  classId: number;
  classTitle: string;
  totalBookings: number;
  attendedCount: number;
  noShowCount: number;
  attendanceRate: number;
}

export interface WeeklyAttendanceItem {
  weekLabel: string;
  weekStart: string;
  attendedCount: number;
  noShowCount: number;
  attendanceRate: number;
}

export interface DashboardSummaryResponse {
  headline: DashboardHeadlineMetrics;
  byStatus: StatusCountItem[];
  byClass: ClassPerformanceItem[];
  weeklyAttendance: WeeklyAttendanceItem[];
}
