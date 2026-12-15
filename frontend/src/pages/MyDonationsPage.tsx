import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";
import { EmptyState, ErrorState, LoadingState, PageHeader, Pagination } from "@/components/common/states";
import { DonationResponseCard } from "@/components/donations/DonationResponseCard";
import { ButtonLink } from "@/components/ui/button";
import { donationsApi } from "@/lib/api";
import { errorMessage } from "@/lib/utils";

export default function MyDonationsPage() {
  const [page, setPage] = useState(1);
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["donations", "mine", page],
    queryFn: () => donationsApi.mine(page),
    placeholderData: keepPreviousData,
  });
  const cancel = useMutation({
    mutationFn: (id: number) => donationsApi.act(id, "cancel"),
    onSuccess: () => {
      toast.success("Your response was cancelled");
      void queryClient.invalidateQueries({ queryKey: ["donations"] });
      void queryClient.invalidateQueries({ queryKey: ["requests"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <>
      <PageHeader title="My donations" subtitle="Requests you responded to and where each one stands." />
      {query.isLoading && <LoadingState rows={3} />}
      {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
      {query.data?.items.length === 0 && (
        <EmptyState
          title="No responses yet"
          text="When you respond to a request, you can follow it here."
          action={<ButtonLink to="/requests?compatible=1">Find requests you can answer</ButtonLink>}
        />
      )}
      <div className="flex flex-col gap-3.5">
        {query.data?.items.map((d) => (
          <DonationResponseCard
            key={d.id}
            donation={d}
            onCancel={(id) => cancel.mutate(id)}
            cancelling={cancel.isPending && cancel.variables === d.id}
          />
        ))}
      </div>
      {query.data && <Pagination page={page} pages={query.data.pages} onChange={setPage} />}
    </>
  );
}
