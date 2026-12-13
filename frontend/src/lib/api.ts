import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";
import { useAuthStore } from "@/store/authStore";
import type {
  AppNotification,
  BloodRequest,
  BloodRequestDetail,
  Donation,
  DonationAction,
  HealthCheck,
  HealthCheckStatus,
  LoginResponse,
  Page,
  Role,
  Stats,
  User,
} from "./types";
import type { HealthCheckValues, RegisterValues, RequestValues } from "./schemas";
import type { BloodType, Governorate, Urgency } from "./constants";

/** All calls are relative: the Vite proxy (dev) or Nginx (production) routes /api to the backend. */
export const api = axios.create({ baseURL: "/api", withCredentials: true });

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let refreshPromise: Promise<string> | null = null;

/** Exchange the httpOnly refresh cookie for a new access token. Concurrent callers share one request. */
export function refreshAccessToken(): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = axios
      .post<{ access: string }>("/api/auth/refresh", null, { withCredentials: true })
      .then((res) => {
        useAuthStore.getState().setAccessToken(res.data.access);
        return res.data.access;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean };

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RetriableConfig | undefined;
    const isAuthCall = original?.url?.startsWith("/auth/login") || original?.url?.startsWith("/auth/refresh");
    if (error.response?.status === 401 && original && !original._retried && !isAuthCall) {
      original._retried = true;
      try {
        const token = await refreshAccessToken();
        original.headers.Authorization = `Bearer ${token}`;
        return api(original);
      } catch {
        useAuthStore.getState().clear();
      }
    }
    return Promise.reject(error);
  },
);

const data = <T>(promise: Promise<{ data: T }>): Promise<T> => promise.then((r) => r.data);

export interface RequestFiltersParams {
  governorate?: Governorate;
  blood_type?: BloodType;
  urgency?: Urgency;
  compatible_with_me?: boolean;
  verified_only?: boolean;
  page?: number;
  size?: number;
}

export const authApi = {
  login: (email: string, password: string) => data(api.post<LoginResponse>("/auth/login", { email, password })),
  register: (values: Omit<RegisterValues, "confirm_password">) => data(api.post<User>("/auth/register", values)),
  logout: () => api.post("/auth/logout"),
  me: () => data(api.get<User>("/auth/me")),
  updateMe: (values: Partial<Pick<User, "phone_number" | "governorate" | "city" | "is_available">>) =>
    data(api.patch<User>("/auth/me", values)),
};

export const requestsApi = {
  list: (params: RequestFiltersParams) => data(api.get<Page<BloodRequest>>("/requests", { params })),
  mine: (page = 1) => data(api.get<Page<BloodRequest>>("/requests/my", { params: { page } })),
  get: (id: number) => data(api.get<BloodRequestDetail>(`/requests/${id}`)),
  create: (values: RequestValues) =>
    data(api.post<BloodRequest>("/requests", { ...values, expires_at: new Date(values.expires_at).toISOString() })),
  update: (id: number, values: Partial<Pick<BloodRequest, "description" | "units_needed" | "expires_at">>) =>
    data(api.patch<BloodRequest>(`/requests/${id}`, values)),
  cancel: (id: number) => data(api.delete<BloodRequest>(`/requests/${id}`)),
};

export const donationsApi = {
  respond: (requestId: number) => data(api.post<Donation>(`/donations/respond/${requestId}`)),
  mine: (page = 1) => data(api.get<Page<Donation>>("/donations/my", { params: { page } })),
  act: (id: number, action: DonationAction) => data(api.patch<Donation>(`/donations/${id}/status`, { action })),
};

export const healthChecksApi = {
  submit: (values: HealthCheckValues) => data(api.post<HealthCheck>("/health-checks", values)),
  mine: () => data(api.get<HealthCheck[]>("/health-checks/my")),
  list: (status: HealthCheckStatus | undefined, page = 1) =>
    data(api.get<Page<HealthCheck>>("/health-checks", { params: { status, page } })),
  review: (id: number, approved: boolean, rejection_reason?: string) =>
    data(api.patch<HealthCheck>(`/health-checks/${id}/review`, { approved, rejection_reason })),
};

export const notificationsApi = {
  list: (page = 1, size = 20) => data(api.get<Page<AppNotification>>("/notifications", { params: { page, size } })),
  unreadCount: () => data(api.get<{ count: number }>("/notifications/unread-count")),
  markRead: (id: number) => data(api.patch<AppNotification>(`/notifications/${id}/read`)),
  readAll: () => data(api.post<{ count: number }>("/notifications/read-all")),
};

export const adminApi = {
  users: (params: { search?: string; role?: Role; governorate?: Governorate; page?: number }) =>
    data(api.get<Page<User>>("/admin/users", { params })),
  updateUser: (id: number, values: { role?: Role; is_active?: boolean; eligibility_override?: boolean | null }) =>
    data(api.patch<User>(`/admin/users/${id}`, values)),
  requests: (params: { is_verified?: boolean; governorate?: Governorate; urgency?: Urgency; page?: number }) =>
    data(api.get<Page<BloodRequest>>("/admin/requests", { params })),
  verify: (id: number, verified: boolean) =>
    data(api.patch<BloodRequest>(`/admin/requests/${id}/verify`, { verified })),
  stats: () => data(api.get<Stats>("/admin/stats")),
};
