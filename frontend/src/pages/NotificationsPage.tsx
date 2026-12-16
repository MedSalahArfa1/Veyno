import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";
import { EmptyState, ErrorState, LoadingState, PageHeader, Pagination } from "@/components/common/states";
import { useOpenNotification } from "@/components/notifications/NotificationDropdown";
import { NotificationItem } from "@/components/notifications/NotificationItem";
import { Button } from "@/components/ui/button";
import { notificationKeys, useNotificationsPage } from "@/hooks/useNotifications";
import { notificationsApi } from "@/lib/api";
import { errorMessage } from "@/lib/utils";
import { useNotificationStore } from "@/store/notificationStore";

export default function NotificationsPage() {
  const [page, setPage] = useState(1);
  const query = useNotificationsPage(page);
  const open = useOpenNotification();
  const unread = useNotificationStore((s) => s.unreadCount);
  const setUnread = useNotificationStore((s) => s.setUnreadCount);
  const queryClient = useQueryClient();
  const readAll = useMutation({
    mutationFn: notificationsApi.readAll,
    onSuccess: () => {
      setUnread(0);
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <>
      <PageHeader
        title="Notifications"
        subtitle={unread > 0 ? `${unread} unread` : "You are all caught up."}
        actions={
          <Button variant="outline" disabled={unread === 0} loading={readAll.isPending} onClick={() => readAll.mutate()}>
            Mark all as read
          </Button>
        }
      />
      {query.isLoading && <LoadingState rows={4} />}
      {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
      {query.data?.items.length === 0 && (
        <EmptyState title="No notifications yet" text="New requests, confirmations and reviews will appear here." />
      )}
      {query.data && query.data.items.length > 0 && (
        <section className="card flex flex-col gap-1 p-2">
          {query.data.items.map((n) => (
            <NotificationItem key={n.id} notification={n} onOpen={open} />
          ))}
        </section>
      )}
      {query.data && <Pagination page={page} pages={query.data.pages} onChange={setPage} />}
    </>
  );
}
