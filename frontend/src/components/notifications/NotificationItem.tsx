import type { AppNotification } from "@/lib/types";
import { cn, timeAgo } from "@/lib/utils";

export function NotificationItem({
  notification,
  onOpen,
  compact = false,
}: {
  notification: AppNotification;
  onOpen: (n: AppNotification) => void;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(notification)}
      className={cn(
        "flex w-full gap-3 rounded-xl text-left transition-colors hover:bg-ground",
        compact ? "p-3" : "p-4",
        !notification.is_read && !compact && "bg-blood-tint/50",
      )}
    >
      <span
        aria-hidden="true"
        className={cn("mt-1.5 h-2.5 w-2.5 flex-none rounded-full", notification.is_read ? "bg-line-strong" : "bg-blood")}
      />
      <span className="flex min-w-0 flex-col gap-1">
        <span className="text-sm font-semibold">
          {notification.title}
          {!notification.is_read && <span className="sr-only"> (unread)</span>}
        </span>
        <span className={cn("text-sm leading-relaxed text-ink-muted", compact && "line-clamp-2")}>
          {notification.message}
        </span>
        <span className="text-[13px] text-ink-subtle">{timeAgo(notification.created_at)}</span>
      </span>
    </button>
  );
}
