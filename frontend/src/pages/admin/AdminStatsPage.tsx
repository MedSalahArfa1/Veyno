import { useQuery } from "@tanstack/react-query";
import { ErrorState, LoadingState, PageHeader } from "@/components/common/states";
import { GovernorateTable } from "@/components/dashboard/GovernorateTable";
import { adminApi } from "@/lib/api";

export default function AdminStatsPage() {
  const stats = useQuery({ queryKey: ["admin", "stats"], queryFn: adminApi.stats });
  const t = stats.data?.totals;
  const tiles = t
    ? [
        ["Donors", t.donors],
        ["Available donors", t.available_donors],
        ["Recipients", t.recipients],
        ["Open requests", t.open_requests],
        ["Verified open requests", t.verified_open_requests],
        ["Donations recorded", t.completed_donations],
        ["Health checks to review", t.pending_health_checks],
      ]
    : [];

  return (
    <>
      <PageHeader title="Statistics" subtitle="Donors, requests and donations across the 24 governorates." />
      {stats.isLoading && <LoadingState rows={2} />}
      {stats.isError && <ErrorState error={stats.error} onRetry={() => void stats.refetch()} />}
      {stats.data && (
        <>
          <dl className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(200px,100%),1fr))]">
            {tiles.map(([label, value]) => (
              <div key={label} className="card flex flex-col gap-1 p-5">
                <dt className="text-sm text-ink-subtle">{label}</dt>
                <dd className="font-display text-3xl font-extrabold">{value}</dd>
              </div>
            ))}
          </dl>
          <GovernorateTable rows={stats.data.by_governorate} />
        </>
      )}
    </>
  );
}
