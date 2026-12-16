import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { ErrorState, LoadingState } from "@/components/common/states";
import { RequestDetail } from "@/components/requests/RequestDetail";
import { useAuth } from "@/hooks/useAuth";
import { requestKeys } from "@/hooks/useBloodRequests";
import { requestsApi } from "@/lib/api";

export default function RequestDetailPage() {
  const { id } = useParams();
  const requestId = Number(id);
  const { user } = useAuth();
  const query = useQuery({
    queryKey: requestKeys.detail(requestId),
    queryFn: () => requestsApi.get(requestId),
    enabled: Number.isInteger(requestId) && requestId > 0,
  });

  return (
    <>
      <Link to="/requests" className="inline-flex min-h-[44px] items-center gap-2 self-start text-[15px] font-semibold">
        <ArrowLeft className="h-[18px] w-[18px]" aria-hidden="true" />
        All requests
      </Link>
      {query.isLoading && <LoadingState rows={2} />}
      {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
      {query.data && user && <RequestDetail request={query.data} user={user} />}
    </>
  );
}
