import { useQuery } from "@tanstack/react-query";
import { Info } from "lucide-react";
import { ErrorState, LoadingState, PageHeader } from "@/components/common/states";
import { HealthCheckForm } from "@/components/health-check/HealthCheckForm";
import { HealthCheckHistory } from "@/components/health-check/HealthCheckHistory";
import { healthChecksApi } from "@/lib/api";

export default function HealthCheckPage() {
  const history = useQuery({ queryKey: ["health-checks", "mine"], queryFn: healthChecksApi.mine });
  const pending = history.data?.some((h) => h.status === "pending");

  return (
    <>
      <PageHeader title="Health check" subtitle="Required before your first response. Reviewed by a hospital admin." />
      <div className="flex items-start gap-3 rounded-[14px] bg-info-bg px-[18px] py-4 text-info-fg">
        <Info className="mt-0.5 h-5 w-5 flex-none" aria-hidden="true" />
        <p className="text-[15px] leading-relaxed">
          This is a pre-screening only. Medical staff at the blood bank make the final decision on the day of donation.
        </p>
      </div>
      <div className="flex flex-wrap items-start gap-6">
        <div className="min-w-0 flex-[999_1_560px]">
          <HealthCheckForm
            disabledReason={pending ? "You already have a health check waiting for review." : undefined}
          />
        </div>
        <div className="min-w-0 flex-[1_1_320px]">
          {history.isLoading && <LoadingState rows={1} />}
          {history.isError && <ErrorState error={history.error} onRetry={() => void history.refetch()} />}
          {history.data && <HealthCheckHistory items={history.data} />}
        </div>
      </div>
    </>
  );
}
