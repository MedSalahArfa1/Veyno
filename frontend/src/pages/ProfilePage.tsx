import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { PageHeader } from "@/components/common/states";
import { useAvailabilityToggle } from "@/components/dashboard/EligibilityCard";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Switch } from "@/components/ui/form";
import { useAuth } from "@/hooks/useAuth";
import { authApi } from "@/lib/api";
import { ROLE_LABELS, TUNISIAN_GOVERNORATES } from "@/lib/constants";
import { profileSchema, type ProfileValues } from "@/lib/schemas";
import { errorMessage, formatDate } from "@/lib/utils";
import { useAuthStore } from "@/store/authStore";

export default function ProfilePage() {
  const { user } = useAuth();
  const setUser = useAuthStore((s) => s.setUser);
  const toggle = useAvailabilityToggle();
  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
    reset,
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    values: user ? { phone_number: user.phone_number, governorate: user.governorate, city: user.city } : undefined,
  });
  const save = useMutation({
    mutationFn: authApi.updateMe,
    onSuccess: (fresh) => {
      setUser(fresh);
      reset({ phone_number: fresh.phone_number, governorate: fresh.governorate, city: fresh.city });
      toast.success("Profile saved");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  if (!user) return null;
  const isDonor = user.role === "donor";

  return (
    <>
      <PageHeader title="Profile" subtitle={`${user.full_name} · ${ROLE_LABELS[user.role]} · ${user.email}`} />
      <div className="flex flex-wrap items-start gap-6">
        <form
          noValidate
          onSubmit={handleSubmit((values) => save.mutate(values))}
          className="card flex min-w-0 flex-[999_1_520px] flex-col gap-5 p-5 sm:p-7"
        >
          <h2 className="text-xl font-bold">Contact and location</h2>
          {isDonor && (
            <p className="text-sm text-ink-subtle">Your governorate decides which requests you are notified about.</p>
          )}
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr))]">
            <Field label="Phone number" htmlFor="p-phone" error={errors.phone_number?.message}>
              <Input id="p-phone" type="tel" invalid={!!errors.phone_number} {...register("phone_number")} />
            </Field>
            <Field label="Governorate" htmlFor="p-gov" error={errors.governorate?.message}>
              <Select id="p-gov" {...register("governorate")}>
                {TUNISIAN_GOVERNORATES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="City" htmlFor="p-city" error={errors.city?.message}>
              <Input id="p-city" invalid={!!errors.city} {...register("city")} />
            </Field>
          </div>
          <div className="flex justify-end">
            <Button type="submit" variant="dark" disabled={!isDirty} loading={save.isPending}>
              Save changes
            </Button>
          </div>
        </form>

        {isDonor && (
          <section className="card flex min-w-0 flex-[1_1_320px] flex-col gap-4 p-6">
            <h2 className="text-xl font-bold">Donor details</h2>
            <dl className="flex flex-col gap-3 text-[15px]">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-subtle">Blood type</dt>
                <dd className="font-display text-lg font-extrabold">{user.blood_type}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-subtle">Last donation</dt>
                <dd className="font-semibold">{user.last_donation_date ? formatDate(user.last_donation_date) : "None recorded"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-subtle">Eligibility</dt>
                <dd className="font-semibold">
                  {user.is_eligible
                    ? "Eligible now"
                    : user.days_until_eligible > 0
                      ? `In ${user.days_until_eligible} days (${formatDate(user.next_eligible_date)})`
                      : "Not eligible"}
                </dd>
              </div>
            </dl>
            <p className="text-[13px] text-ink-subtle">Blood type cannot be changed after registration.</p>
            <Switch
              checked={user.is_available}
              disabled={toggle.isPending}
              onChange={(v) => toggle.mutate(v)}
              label={user.is_available ? "Available to donate" : "Not available"}
            />
          </section>
        )}
      </div>
    </>
  );
}
