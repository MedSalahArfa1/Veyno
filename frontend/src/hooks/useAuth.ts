import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { authApi, refreshAccessToken } from "@/lib/api";
import { notificationSocket } from "@/lib/websocket";
import { useAuthStore } from "@/store/authStore";
import { useNotificationStore } from "@/store/notificationStore";

/** Restore the session from the refresh cookie (called once at app start). */
export async function restoreSession(): Promise<void> {
  const store = useAuthStore.getState();
  try {
    const access = await refreshAccessToken();
    store.setAccessToken(access);
    const user = await authApi.me();
    store.setSession(access, user);
  } catch {
    store.clear();
  }
}

export function useAuth() {
  const user = useAuthStore((s) => s.user);
  const status = useAuthStore((s) => s.status);
  const queryClient = useQueryClient();

  const login = useCallback(async (email: string, password: string) => {
    const { access, user: loggedIn } = await authApi.login(email, password);
    useAuthStore.getState().setSession(access, loggedIn);
    return loggedIn;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      notificationSocket.stop();
      useAuthStore.getState().clear();
      useNotificationStore.getState().reset();
      queryClient.clear();
    }
  }, [queryClient]);

  const refreshUser = useCallback(async () => {
    const fresh = await authApi.me();
    useAuthStore.getState().setUser(fresh);
    return fresh;
  }, []);

  return {
    user,
    status,
    isAuthenticated: status === "authenticated" && user !== null,
    login,
    logout,
    refreshUser,
  };
}
