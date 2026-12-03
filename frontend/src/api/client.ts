import axios, { AxiosError } from 'axios';
import type { ApiErrorResponse } from '../types/api';

export const AUTH_TOKEN_KEY = 'studio_booking_token';
export const AUTH_USER_KEY = 'studio_booking_user';

const baseURL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || 'http://localhost:8080';

export const apiClient = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (timeZone) {
    config.headers['X-Timezone'] = timeZone;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorResponse>) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url ?? '';
    const isLoginRequest = requestUrl.includes('/api/auth/login');

    if (status === 401 && !isLoginRequest) {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      localStorage.removeItem(AUTH_USER_KEY);
      window.dispatchEvent(new Event('studio-auth-expired'));
      if (window.location.pathname !== '/login') {
        window.location.assign('/login');
      }
    }

    return Promise.reject(error);
  }
);

export function extractErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as Partial<ApiErrorResponse> | undefined;
    if (data?.message && typeof data.message === 'string') {
      return data.message;
    }
    if (err.response?.status === 403) {
      return 'You do not have permission to perform this action.';
    }
    if (!err.response) {
      return `Cannot reach the API server at ${baseURL}. Verify the backend is running.`;
    }
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export async function extractBlobErrorMessage(
  err: unknown,
  fallback = 'Something went wrong. Please try again.'
): Promise<string> {
  if (axios.isAxiosError(err) && err.response?.data instanceof Blob) {
    try {
      const text = await err.response.data.text();
      const parsed = JSON.parse(text) as Partial<ApiErrorResponse>;
      if (parsed?.message && typeof parsed.message === 'string') {
        return parsed.message;
      }
    } catch {
      // Fallback to standard error extractor below
    }
  }
  return extractErrorMessage(err, fallback);
}
