import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import { BloodTypeTile, RequestStatusBadge, UrgencyBadge, VerifiedBadge } from "@/components/common/badges";
import { EmptyState, ErrorState, LoadingState, PageHeader, Pagination } from "@/components/common/states";
import { RequestProgress } from "@/components/requests/RequestProgress";
import { ButtonLink } from "@/components/ui/button";
import { requestKeys } from "@/hooks/useBloodRequests";
import { requestsApi } from "@/lib/api";
import { formatDateTime } from "@/lib/utils";

export default function MyRequestsPage() {
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: requestKeys.mine(page),
    queryFn: () => requestsApi.mine(page),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader
        title="My requests"
        subtitle="Every request you posted, with its progress."
        actions={<ButtonLink to="/requests/new">Post new request</ButtonLink>}
      />
      {query.isLoading && <LoadingState rows={3} />}
      {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
      {query.data?.items.length === 0 && (
        <EmptyState
          title="You have not posted a request yet"
          action={<ButtonLink to="/requests/new">Post a request</ButtonLink>}
        />
      )}
      <ul className="flex flex-col gap-3.5">
        {query.data?.items.map((r) => (
          <li key={r.id}>
            <Link to={`/requests/${r.id}`} className="card flex flex-wrap items-center gap-5 p-5 text-ink hover:border-line-strong">
              <BloodTypeTile type={r.blood_type_needed} urgency={r.urgency} />
              <div className="flex min-w-0 flex-[1_1_260px] flex-col gap-2">
                <div className="flex flex-wrap gap-1.5">
                  <RequestStatusBadge status={r.status} />
                  <UrgencyBadge urgency={r.urgency} />
                  <VerifiedBadge verified={r.is_verified} />
                </div>
                <span className="text-[17px] font-bold">{r.hospital_name}</span>
                <span className="text-sm text-ink-subtle">
                  {r.city}, {r.governorate} · needed before {formatDateTime(r.expires_at)}
                </span>
              </div>
              <div className="w-full sm:w-56">
                <RequestProgress fulfilled={r.units_fulfilled} needed={r.units_needed} />
              </div>
            </Link>
          </li>
        ))}
      </ul>
      {query.data && <Pagination page={page} pages={query.data.pages} onChange={setPage} />}
    </>
  );
}
