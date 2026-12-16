import { EmptyState, ErrorState, LoadingState, PageHeader, Pagination } from "@/components/common/states";
import { RequestCard } from "@/components/requests/RequestCard";
import { RequestFilters } from "@/components/requests/RequestFilters";
import { ButtonLink } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useBloodRequests, useRequestFilters } from "@/hooks/useBloodRequests";

export default function RequestListPage() {
  const { user } = useAuth();
  const { filters, update, clear } = useRequestFilters();
  const query = useBloodRequests(filters);
  if (!user) return null;

  return (
    <>
      <PageHeader
        title="Blood requests"
        subtitle="Open requests across Tunisia, most urgent first."
        actions={user.role !== "donor" && <ButtonLink to="/requests/new">Post new request</ButtonLink>}
      />
      <RequestFilters user={user} total={query.data?.total} />
      {query.isLoading && <LoadingState rows={3} />}
      {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
      {query.data?.items.length === 0 && (
        <EmptyState
          title="No requests match these filters"
          text="Try another governorate or urgency, or clear the filters."
          action={
            <button type="button" onClick={clear} className="min-h-[44px] font-semibold text-blood">
              Clear filters
            </button>
          }
        />
      )}
      {query.data && query.data.items.length > 0 && (
        <section aria-label="Requests" className="grid gap-[18px] [grid-template-columns:repeat(auto-fill,minmax(min(340px,100%),1fr))]">
          {query.data.items.map((r) => (
            <RequestCard key={r.id} request={r} user={user} />
          ))}
        </section>
      )}
      {query.data && (
        <Pagination page={query.data.page} pages={query.data.pages} onChange={(p) => update({ page: String(p) })} />
      )}
    </>
  );
}
