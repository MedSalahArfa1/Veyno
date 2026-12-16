import { useQuery } from "@tanstack/react-query";
import { ClipboardCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { HealthCheckStatusBadge } from "@/components/common/badges";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { useOpenNotification } from "@/components/notifications/NotificationDropdown";
import { NotificationItem } from "@/components/notifications/NotificationItem";
import { RequestCard } from "@/components/requests/RequestCard";
import { useBloodRequests } from "@/hooks/useBloodRequests";
import { useNotificationsPage } from "@/hooks/useNotifications";
import { healthChecksApi } from "@/lib/api";
import type { User } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { EligibilityCard } from "./EligibilityCard";

export function DonorDashboard({ user }: { user: User }) {
  const matching = useBloodRequests({ governorate: user.governorate, compatible_with_me: true, size: 4, page: 1 });
  const history = useQuery({ queryKey: ["health-checks", "mine"], queryFn: healthChecksApi.mine });
  const notifications = useNotificationsPage(1, 3);
  const openNotification = useOpenNotification();
  const latest = history.data?.[0];

  return (
    <>
      <div className="flex flex-wrap gap-5">
        <EligibilityCard user={user} />
        <section className="card flex min-w-0 flex-[1_1_280px] flex-col gap-3.5 p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ok-bg text-ok-fg">
              <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="text-lg font-bold">Health check</h2>
          </div>
          {latest ? (
            <>
              <HealthCheckStatusBadge status={latest.status} />
              <p className="text-[15px] leading-relaxed text-ink-muted">
                {latest.status === "approved" && `Approved on ${formatDate(latest.reviewed_at)}. You can respond to compatible requests.`}
                {latest.status === "pending" && `Submitted on ${formatDate(latest.submitted_at)}. Waiting for review.`}
                {latest.status === "rejected" && `Not approved: ${latest.rejection_reason}. You can submit a new one.`}
              </p>
            </>
          ) : (
            <p className="text-[15px] leading-relaxed text-ink-muted">
              Submit a health check before your first response. A hospital admin reviews it.
            </p>
          )}
          <Link to="/health-check" className="mt-auto text-[15px] font-semibold">
            {latest ? "View history" : "Start health check"}
          </Link>
        </section>
      </div>

      <div className="flex flex-wrap items-start gap-6">
        <section aria-labelledby="match-title" className="flex min-w-0 flex-[999_1_520px] flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="match-title" className="text-[22px] font-bold">
              Requests you can answer in {user.governorate}
            </h2>
            <Link to={`/requests?compatible=1&governorate=${encodeURIComponent(user.governorate)}`} className="text-[15px] font-semibold">
              See all
            </Link>
          </div>
          {matching.isLoading && <LoadingState rows={2} />}
          {matching.isError && <ErrorState error={matching.error} onRetry={() => void matching.refetch()} />}
          {matching.data?.items.length === 0 && (
            <EmptyState
              title="No matching requests right now"
              text="When someone near you needs a blood type you can give, you will be notified here and in real time."
            />
          )}
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(320px,100%),1fr))]">
            {matching.data?.items.map((r) => <RequestCard key={r.id} request={r} user={user} />)}
          </div>
        </section>

        <aside aria-labelledby="notif-title" className="card flex min-w-0 flex-[1_1_300px] flex-col gap-2 p-5">
          <h2 id="notif-title" className="px-1 text-xl font-bold">
            Latest notifications
          </h2>
          {notifications.data?.items.length === 0 && <p className="px-1 text-[15px] text-ink-subtle">Nothing yet.</p>}
          {notifications.data?.items.map((n) => (
            <NotificationItem key={n.id} notification={n} compact onOpen={openNotification} />
          ))}
          <Link to="/notifications" className="px-1 pt-1 text-[15px] font-semibold">
            View all notifications
          </Link>
        </aside>
      </div>
    </>
  );
}
