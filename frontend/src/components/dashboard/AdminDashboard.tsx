import { useQuery } from "@tanstack/react-query";
import { ClipboardCheck, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { ErrorState, LoadingState } from "@/components/common/states";
import { adminApi } from "@/lib/api";
import { GovernorateTable } from "./GovernorateTable";

export function AdminDashboard() {
  const stats = useQuery({ queryKey: ["admin", "stats"], queryFn: adminApi.stats });
  if (stats.isLoading) return <LoadingState rows={2} />;
  if (stats.isError || !stats.data) return <ErrorState error={stats.error} onRetry={() => void stats.refetch()} />;
  const t = stats.data.totals;

  const tiles = [
    { to: "/admin/requests", icon: ShieldCheck, value: t.unverified_open_requests, label: "Active requests to verify" },
    { to: "/admin/health-checks", icon: ClipboardCheck, value: t.pending_health_checks, label: "Health checks to review" },
  ];

  return (
    <>
      <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr))]">
        {tiles.map(({ to, icon: Icon, value, label }) => (
          <Link key={to} to={to} className="flex items-center gap-4 rounded-[20px] bg-ink p-6 text-ground hover:bg-ink-soft">
            <span className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-blood text-white">
              <Icon className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="flex flex-col">
              <span className="font-display text-4xl font-extrabold">{value}</span>
              <span className="text-[15px] text-[#C9CBD1]">{label}</span>
            </span>
          </Link>
        ))}
        <div className="card flex flex-col justify-center gap-1 p-6">
          <span className="font-display text-4xl font-extrabold">{t.open_requests}</span>
          <span className="text-[15px] text-ink-subtle">
            Open requests · {t.available_donors} available donors · {t.completed_donations} donations recorded
          </span>
        </div>
      </div>
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-[22px] font-bold">By governorate</h2>
          <Link to="/admin/stats" className="text-[15px] font-semibold">
            Full statistics
          </Link>
        </div>
        <GovernorateTable rows={stats.data.by_governorate.filter((g) => g.donors + g.open_requests > 0).slice(0, 8)} />
      </section>
    </>
  );
}
