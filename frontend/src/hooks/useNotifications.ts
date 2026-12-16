import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { authApi, notificationsApi, refreshAccessToken } from "@/lib/api";
import type { AppNotification } from "@/lib/types";
import { notificationSocket } from "@/lib/websocket";
import { useAuthStore } from "@/store/authStore";
import { useNotificationStore } from "@/store/notificationStore";

export const notificationKeys = {
  all: ["notifications"] as const,
  list: (page: number, size: number) => ["notifications", "list", page, size] as const,
  unread: ["notifications", "unread"] as const,
};

/**
 * Mounted once in the app layout: opens the WebSocket, keeps the unread badge in sync,
 * refreshes affected queries and calls `onNotification` for each real-time message (toast).
 */
export function useNotificationStream(onNotification: (n: AppNotification) => void): void {
  const status = useAuthStore((s) => s.status);
  const queryClient = useQueryClient();
  const setUnreadCount = useNotificationStore((s) => s.setUnreadCount);
  const increment = useNotificationStore((s) => s.increment);
  const setConnected = useNotificationStore((s) => s.setConnected);

  const unread = useQuery({
    queryKey: notificationKeys.unread,
    queryFn: notificationsApi.unreadCount,
    enabled: status === "authenticated",
    refetchInterval: 60_000,
  });

  useEffect(() => {
    if (unread.data) setUnreadCount(unread.data.count);
  }, [unread.data, setUnreadCount]);

  useEffect(() => {
    if (status !== "authenticated") return;
    notificationSocket.start(async (forceRefresh) =>
      forceRefresh ? refreshAccessToken() : useAuthStore.getState().accessToken,
    );
    const offStatus = notificationSocket.onStatus(setConnected);
    const offMessage = notificationSocket.subscribe((notification) => {
      increment();
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
      void queryClient.invalidateQueries({ queryKey: ["requests"] });
      void queryClient.invalidateQueries({ queryKey: ["donations"] });
      void queryClient.invalidateQueries({ queryKey: ["health-checks"] });
      // Eligibility, health check status, etc. may have changed: refresh the signed-in user.
      authApi
        .me()
        .then((user) => useAuthStore.getState().setUser(user))
        .catch(() => undefined);
      onNotification(notification);
    });
    return () => {
      offStatus();
      offMessage();
      notificationSocket.stop();
    };
  }, [status, queryClient, increment, setConnected, onNotification]);
}

export function useNotificationsPage(page: number, size = 20) {
  return useQuery({
    queryKey: notificationKeys.list(page, size),
    queryFn: () => notificationsApi.list(page, size),
  });
}
