import { useMutation } from "@tanstack/react-query";
import { Check, Clock } from "lucide-react";
import toast from "react-hot-toast";
import { Switch } from "@/components/ui/form";
import { authApi } from "@/lib/api";
import type { User } from "@/lib/types";
import { errorMessage, formatDate } from "@/lib/utils";
import { useAuthStore } from "@/store/authStore";

export function useAvailabilityToggle() {
  const setUser = useAuthStore((s) => s.setUser);
  return useMutation({
    mutationFn: (is_available: boolean) => authApi.updateMe({ is_available }),
    onSuccess: (user) => {
      setUser(user);
      toast.success(user.is_available ? "You are available to donate" : "You will not receive new requests");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function EligibilityCard({ user }: { user: User }) {
  const toggle = useAvailabilityToggle();
  const eligible = user.is_eligible;
  let detail: string;
  if (user.eligibility_override === false) detail = "A hospital admin has marked you as not eligible for now.";
  else if (!user.last_donation_date) detail = "You have no recorded donation yet.";
  else if (eligible) detail = `Last donation on ${formatDate(user.last_donation_date)}. Your 56-day rest period is over.`;
  else detail = `Last donation on ${formatDate(user.last_donation_date)}. You can donate again on ${formatDate(user.next_eligible_date)}.`;

  return (
    <section
      aria-label="Your donor status"
      className="flex min-w-0 flex-[999_1_560px] flex-wrap items-center gap-7 rounded-[20px] bg-ink p-7 text-ground"
    >
      <div className="flex h-28 w-28 flex-none items-center justify-center rounded-3xl bg-blood">
        <span className="font-display text-5xl font-extrabold tracking-tight text-white">{user.blood_type}</span>
      </div>
      <div className="flex flex-[1_1_260px] flex-col gap-2.5">
        {eligible ? (
          <span className="inline-flex items-center gap-2 self-start rounded-full bg-ok-bg px-3 py-1.5 text-[13px] font-bold text-ok-fg">
            <Check className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
            Eligible to donate
          </span>
        ) : (
          <span className="inline-flex items-center gap-2 self-start rounded-full bg-warn-bg px-3 py-1.5 text-[13px] font-bold text-warn-fg">
            <Clock className="h-4 w-4" aria-hidden="true" />
            Resting period
          </span>
        )}
        <h2 className="text-[26px] font-bold tracking-tight">
          {eligible
            ? "You can donate today"
            : user.days_until_eligible > 0
              ? `${user.days_until_eligible} day${user.days_until_eligible === 1 ? "" : "s"} until you can donate`
              : "Not eligible for now"}
        </h2>
        <p className="text-[15px] leading-relaxed text-[#C9CBD1]">{detail}</p>
      </div>
      <div className="flex flex-col items-start gap-3">
        <span className="text-[13px] text-[#C9CBD1]">Availability</span>
        <Switch
          dark
          checked={user.is_available}
          disabled={toggle.isPending}
          onChange={(v) => toggle.mutate(v)}
          label={user.is_available ? "Available to donate" : "Not available"}
        />
      </div>
    </section>
  );
}
