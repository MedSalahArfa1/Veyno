import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { Skeleton } from "@/components/common/states";
import { notificationKeys, useNotificationsPage } from "@/hooks/useNotifications";
import { notificationsApi } from "@/lib/api";
import type { AppNotification } from "@/lib/types";
import { useNotificationStore } from "@/store/notificationStore";
import { NotificationItem } from "./NotificationItem";

export function useOpenNotification() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const setUnread = useNotificationStore((s) => s.setUnreadCount);
  const markRead = useMutation({
    mutationFn: notificationsApi.markRead,
    onSuccess: async () => {
      const { count } = await notificationsApi.unreadCount();
      setUnread(count);
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
  return (n: AppNotification) => {
    if (!n.is_read) markRead.mutate(n.id);
    if (n.blood_request_id) navigate(`/requests/${n.blood_request_id}`);
    else if (n.type === "health_check_reviewed" || n.type === "health_check_required") navigate("/health-check");
    else navigate("/notifications");
  };
}

export function NotificationDropdown({ onClose }: { onClose: () => void }) {
  const { data, isLoading } = useNotificationsPage(1, 5);
  const open = useOpenNotification();
  return (
    <div className="absolute right-0 top-[calc(100%+8px)] z-30 w-[min(380px,calc(100vw-32px))] rounded-[18px] border border-line bg-white p-2 shadow-[0_12px_32px_rgba(23,25,30,0.12)]">
      <div className="flex items-center justify-between px-3 py-2">
        <h2 className="font-display text-lg font-bold">Notifications</h2>
      </div>
      <div className="flex max-h-[420px] flex-col overflow-y-auto">
        {isLoading && (
          <div className="flex flex-col gap-2 p-3">
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
          </div>
        )}
        {data?.items.length === 0 && <p className="px-3 py-6 text-center text-sm text-ink-subtle">No notifications yet.</p>}
        {data?.items.map((n) => (
          <NotificationItem
            key={n.id}
            notification={n}
            compact
            onOpen={(item) => {
              onClose();
              open(item);
            }}
          />
        ))}
      </div>
      <Link
        to="/notifications"
        onClick={onClose}
        className="mt-1 flex min-h-[44px] items-center justify-center rounded-[10px] text-[15px] font-semibold text-blood hover:bg-ground"
      >
        View all notifications
      </Link>
    </div>
  );
}
