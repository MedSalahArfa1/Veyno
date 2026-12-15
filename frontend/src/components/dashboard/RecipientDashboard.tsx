import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { BloodTypeTile, RequestStatusBadge, UrgencyBadge, VerifiedBadge } from "@/components/common/badges";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { RequestProgress } from "@/components/requests/RequestProgress";
import { ButtonLink } from "@/components/ui/button";
import { requestKeys } from "@/hooks/useBloodRequests";
import { requestsApi } from "@/lib/api";
import { expiresLabel } from "@/lib/utils";

export function RecipientDashboard() {
  const mine = useQuery({ queryKey: requestKeys.mine(1), queryFn: () => requestsApi.mine(1) });
  const open = mine.data?.items.filter((r) => r.status === "open" || r.status === "partially_fulfilled") ?? [];

  return (
    <section aria-labelledby="open-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="open-title" className="text-[22px] font-bold">
          Your open requests
        </h2>
        <ButtonLink to="/requests/new">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Post new request
        </ButtonLink>
      </div>
      {mine.isLoading && <LoadingState rows={2} />}
      {mine.isError && <ErrorState error={mine.error} onRetry={() => void mine.refetch()} />}
      {mine.data && open.length === 0 && (
        <EmptyState
          title="No open requests"
          text="Post a request and compatible, available donors in the same governorate are notified right away."
          action={<ButtonLink to="/requests/new">Post a request</ButtonLink>}
        />
      )}
      <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(340px,100%),1fr))]">
        {open.map((r) => (
          <Link key={r.id} to={`/requests/${r.id}`} className="card flex flex-col gap-4 p-5 text-ink hover:border-line-strong">
            <div className="flex items-start gap-3.5">
              <BloodTypeTile type={r.blood_type_needed} urgency={r.urgency} />
              <div className="flex min-w-0 flex-col gap-2">
                <div className="flex flex-wrap gap-1.5">
                  <UrgencyBadge urgency={r.urgency} />
                  <VerifiedBadge verified={r.is_verified} />
                  <RequestStatusBadge status={r.status} />
                </div>
                <span className="text-[17px] font-bold">{r.hospital_name}</span>
                <span className="text-sm text-ink-subtle">{expiresLabel(r.expires_at)}</span>
              </div>
            </div>
            <RequestProgress fulfilled={r.units_fulfilled} needed={r.units_needed} />
          </Link>
        ))}
      </div>
      {mine.data && mine.data.total > open.length && (
        <Link to="/requests/my" className="text-[15px] font-semibold">
          See all your requests
        </Link>
      )}
    </section>
  );
}
