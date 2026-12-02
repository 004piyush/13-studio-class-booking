import { apiClient } from './client';
import type {
  BookingHistoryResponse,
  BookingListParams,
  BookingPageItemDto,
  BookingResponse,
  CreateBookingPayload,
  CreateInstructorPayload,
  CreateSessionPayload,
  DashboardSummaryResponse,
  InstructorSummaryDto,
  LoginRequest,
  LoginResponse,
  MemberPayload,
  MemberResponse,
  MembershipStatus,
  RecurringSessionPayload,
  RecurringSessionResult,
  RenewMembershipPayload,
  SessionFilterParams,
  SessionResponse,
  SpringPage,
  StudioClassPayload,
  StudioClassResponse,
  UpdateSessionPayload,
  UserDto,
} from '../types/api';

export const authApi = {
  login: async (payload: LoginRequest): Promise<LoginResponse> => {
    const { data } = await apiClient.post<LoginResponse>('/api/auth/login', payload);
    return data;
  },
  me: async (): Promise<UserDto> => {
    const { data } = await apiClient.get<UserDto>('/api/auth/me');
    return data;
  },
};

export const usersApi = {
  getInstructors: async (): Promise<InstructorSummaryDto[]> => {
    const { data } = await apiClient.get<InstructorSummaryDto[]>('/api/users/instructors');
    return data;
  },
  createInstructor: async (payload: CreateInstructorPayload): Promise<InstructorSummaryDto> => {
    const { data } = await apiClient.post<InstructorSummaryDto>('/api/users/instructors', payload);
    return data;
  },
};

export const classesApi = {
  list: async (includeArchived = false): Promise<StudioClassResponse[]> => {
    const { data } = await apiClient.get<StudioClassResponse[]>('/api/classes', {
      params: { includeArchived },
    });
    return data;
  },
  create: async (payload: StudioClassPayload): Promise<StudioClassResponse> => {
    const { data } = await apiClient.post<StudioClassResponse>('/api/classes', payload);
    return data;
  },
  update: async (id: number, payload: StudioClassPayload): Promise<StudioClassResponse> => {
    const { data } = await apiClient.put<StudioClassResponse>(`/api/classes/${id}`, payload);
    return data;
  },
  archive: async (id: number): Promise<StudioClassResponse> => {
    const { data } = await apiClient.patch<StudioClassResponse>(`/api/classes/${id}/archive`);
    return data;
  },
  unarchive: async (id: number): Promise<StudioClassResponse> => {
    const { data } = await apiClient.patch<StudioClassResponse>(`/api/classes/${id}/unarchive`);
    return data;
  },
};

export const sessionsApi = {
  list: async (filters: SessionFilterParams = {}): Promise<SessionResponse[]> => {
    const cleanParams: Record<string, string | number | boolean> = {};
    if (filters.date) cleanParams.date = filters.date;
    if (filters.from) cleanParams.from = filters.from;
    if (filters.to) cleanParams.to = filters.to;
    if (filters.classId) cleanParams.classId = filters.classId;
    if (filters.instructorId) cleanParams.instructorId = filters.instructorId;
    if (filters.discipline) cleanParams.discipline = filters.discipline;
    if (filters.onlyAvailable) cleanParams.onlyAvailable = true;

    const { data } = await apiClient.get<SessionResponse[]>('/api/sessions', { params: cleanParams });
    return data;
  },
  getById: async (id: number): Promise<SessionResponse> => {
    const { data } = await apiClient.get<SessionResponse>(`/api/sessions/${id}`);
    return data;
  },
  getBookings: async (id: number): Promise<BookingResponse[]> => {
    const { data } = await apiClient.get<BookingResponse[]>(`/api/sessions/${id}/bookings`);
    return data;
  },
  create: async (payload: CreateSessionPayload): Promise<SessionResponse> => {
    const { data } = await apiClient.post<SessionResponse>('/api/sessions', payload);
    return data;
  },
  update: async (id: number, payload: UpdateSessionPayload): Promise<SessionResponse> => {
    const { data } = await apiClient.put<SessionResponse>(`/api/sessions/${id}`, payload);
    return data;
  },
  delete: async (id: number): Promise<void> => {
    await apiClient.delete(`/api/sessions/${id}`);
  },
  exportAttendanceCsv: async (id: number): Promise<Blob> => {
    const { data } = await apiClient.get<Blob>(`/api/sessions/${id}/attendance/export`, {
      responseType: 'blob',
    });
    return data;
  },
  createRecurring: async (payload: RecurringSessionPayload): Promise<RecurringSessionResult> => {
    const { data } = await apiClient.post<RecurringSessionResult>('/api/sessions/recurring', payload);
    return data;
  },
};

export const membersApi = {
  list: async (search?: string, status?: MembershipStatus | ''): Promise<MemberResponse[]> => {
    const params: Record<string, string> = {};
    if (search && search.trim()) params.search = search.trim();
    if (status) params.status = status;
    const { data } = await apiClient.get<MemberResponse[]>('/api/members', { params });
    return data;
  },
  getExpiringAlerts: async (): Promise<MemberResponse[]> => {
    const { data } = await apiClient.get<MemberResponse[]>('/api/members/expiring-alerts');
    return data;
  },
  create: async (payload: MemberPayload): Promise<MemberResponse> => {
    const { data } = await apiClient.post<MemberResponse>('/api/members', payload);
    return data;
  },
  update: async (id: number, payload: MemberPayload): Promise<MemberResponse> => {
    const { data } = await apiClient.put<MemberResponse>(`/api/members/${id}`, payload);
    return data;
  },
  renew: async (id: number, payload: RenewMembershipPayload): Promise<MemberResponse> => {
    const { data } = await apiClient.patch<MemberResponse>(`/api/members/${id}/renew`, payload);
    return data;
  },
  dismissExpiryAlert: async (id: number): Promise<MemberResponse> => {
    const { data } = await apiClient.patch<MemberResponse>(`/api/members/${id}/dismiss-expiry-alert`);
    return data;
  },
};

export const bookingsApi = {
  list: async (params: BookingListParams = {}): Promise<SpringPage<BookingPageItemDto>> => {
    const cleanParams: Record<string, string | number> = {};
    if (params.search && params.search.trim()) cleanParams.search = params.search.trim();
    if (params.status) cleanParams.status = params.status;
    if (params.classId) cleanParams.classId = params.classId;
    if (params.page !== undefined) cleanParams.page = params.page;
    if (params.size !== undefined) cleanParams.size = params.size;
    if (params.sort) cleanParams.sort = params.sort;
    const { data } = await apiClient.get<SpringPage<BookingPageItemDto>>('/api/bookings', {
      params: cleanParams,
    });
    return data;
  },
  create: async (payload: CreateBookingPayload): Promise<BookingResponse> => {
    const { data } = await apiClient.post<BookingResponse>('/api/bookings', payload);
    return data;
  },
  cancel: async (id: number, note?: string): Promise<BookingResponse> => {
    const { data } = await apiClient.post<BookingResponse>(`/api/bookings/${id}/cancel`, note ? { note } : {});
    return data;
  },
  markAttendance: async (
    id: number,
    status: 'ATTENDED' | 'NO_SHOW',
    note?: string
  ): Promise<BookingResponse> => {
    const { data } = await apiClient.patch<BookingResponse>(`/api/bookings/${id}/attendance`, {
      status,
      note: note || undefined,
    });
    return data;
  },
  getHistory: async (id: number): Promise<BookingHistoryResponse[]> => {
    const { data } = await apiClient.get<BookingHistoryResponse[]>(`/api/bookings/${id}/history`);
    return data;
  },
  addNote: async (id: number, note: string): Promise<BookingHistoryResponse> => {
    const { data } = await apiClient.post<BookingHistoryResponse>(`/api/bookings/${id}/notes`, { note });
    return data;
  },
  getAuditLog: async (): Promise<BookingHistoryResponse[]> => {
    const { data } = await apiClient.get<BookingHistoryResponse[]>('/api/bookings/audit-log');
    return data;
  },
};

export const dashboardApi = {
  getSummary: async (): Promise<DashboardSummaryResponse> => {
    const { data } = await apiClient.get<DashboardSummaryResponse>('/api/dashboard/summary');
    return data;
  },
};
