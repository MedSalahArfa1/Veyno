import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { requestKeys } from "@/hooks/useBloodRequests";
import { requestsApi } from "@/lib/api";
import { compatibleDonorTypes } from "@/lib/compatibility";
import { BLOOD_TYPES, TUNISIAN_GOVERNORATES, URGENCY_LEVELS, URGENCY_META } from "@/lib/constants";
import { requestSchema, type RequestValues } from "@/lib/schemas";
import type { User } from "@/lib/types";
import { cn, errorMessage, toLocalInputValue } from "@/lib/utils";

export function CreateRequestForm({ user }: { user: User }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isAdmin = user.role === "hospital_admin";
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<RequestValues>({
    resolver: zodResolver(requestSchema),
    defaultValues: {
      blood_type_needed: "O+",
      urgency: "urgent",
      hospital_name: "",
      governorate: user.governorate,
      city: user.city,
      units_needed: 1,
      expires_at: toLocalInputValue(new Date(Date.now() + 48 * 3600 * 1000)),
      description: "",
    },
  });
  const [bloodType, governorate] = useWatch({ control, name: ["blood_type_needed", "governorate"] });

  const create = useMutation({
    mutationFn: requestsApi.create,
    onSuccess: (req) => {
      void queryClient.invalidateQueries({ queryKey: requestKeys.all });
      toast.success("Request posted. Compatible donors are being notified.");
      navigate(`/requests/${req.id}`);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <div className="flex flex-wrap items-start gap-6">
      <form
        noValidate
        onSubmit={handleSubmit((values) => create.mutate(values))}
        className="card flex min-w-0 flex-[999_1_560px] flex-col gap-6 p-5 sm:p-7"
      >
        <fieldset className="flex flex-col gap-3.5">
          <legend className="mb-3.5 font-display text-[19px] font-bold">Blood type needed</legend>
          <Controller
            control={control}
            name="blood_type_needed"
            render={({ field }) => (
              <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-8">
                {BLOOD_TYPES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={field.value === t}
                    onClick={() => field.onChange(t)}
                    className={cn(
                      "h-[52px] rounded-[10px] border-2 font-display text-lg font-extrabold",
                      field.value === t ? "border-blood bg-blood text-white" : "border-line bg-white hover:border-line-strong",
                    )}
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}
          />
        </fieldset>

        <fieldset>
          <legend className="mb-3.5 font-display text-[19px] font-bold">Urgency</legend>
          <Controller
            control={control}
            name="urgency"
            render={({ field }) => (
              <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(min(190px,100%),1fr))]">
                {URGENCY_LEVELS.map((u) => (
                  <button
                    key={u}
                    type="button"
                    aria-pressed={field.value === u}
                    onClick={() => field.onChange(u)}
                    className={cn(
                      "flex min-h-[44px] items-start gap-3 rounded-xl border-2 p-4 text-left",
                      field.value === u ? "border-ink bg-ground" : "border-line bg-white",
                    )}
                  >
                    <span className={cn("mt-0.5 h-3.5 w-3.5 flex-none rounded-full", URGENCY_META[u].dot)} />
                    <span className="flex flex-col gap-1">
                      <span className="text-[15px] font-bold">{URGENCY_META[u].label}</span>
                      <span className="text-[13px] text-ink-subtle">{URGENCY_META[u].hint}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          />
        </fieldset>

        <fieldset className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr))]">
          <legend className="mb-3.5 font-display text-[19px] font-bold">Where</legend>
          <Field label="Hospital name" htmlFor="hospital_name" error={errors.hospital_name?.message} className="col-span-full">
            <Input id="hospital_name" invalid={!!errors.hospital_name} {...register("hospital_name")} />
          </Field>
          <Field label="Governorate" htmlFor="governorate" error={errors.governorate?.message}>
            <Select id="governorate" {...register("governorate")}>
              {TUNISIAN_GOVERNORATES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="City" htmlFor="city" error={errors.city?.message}>
            <Input id="city" invalid={!!errors.city} {...register("city")} />
          </Field>
        </fieldset>

        <fieldset className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr))]">
          <legend className="mb-3.5 font-display text-[19px] font-bold">Details</legend>
          <Field label="Units needed" htmlFor="units_needed" error={errors.units_needed?.message}>
            <Input id="units_needed" type="number" min={1} max={50} invalid={!!errors.units_needed} {...register("units_needed")} />
          </Field>
          <Field label="Needed before" htmlFor="expires_at" error={errors.expires_at?.message}>
            <Input id="expires_at" type="datetime-local" invalid={!!errors.expires_at} {...register("expires_at")} />
          </Field>
          <Field label="Description" htmlFor="description" error={errors.description?.message} className="col-span-full">
            <Textarea
              id="description"
              rows={4}
              placeholder="Department, reason, and where donors should go when they arrive."
              invalid={!!errors.description}
              {...register("description")}
            />
          </Field>
        </fieldset>

        <div className="flex flex-wrap justify-end gap-3">
          <ButtonLink to="/requests/my" variant="outline">
            Cancel
          </ButtonLink>
          <Button type="submit" loading={create.isPending}>
            Post request
          </Button>
        </div>
      </form>

      <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-5">
        <section className="flex flex-col gap-3.5 rounded-[18px] bg-ink p-6 text-ground">
          <h2 className="text-xl font-bold">Who will be notified</h2>
          <p className="text-[15px] leading-relaxed text-[#C9CBD1]">
            Available, eligible donors in {governorate} with one of these types:
          </p>
          <ul className="flex flex-wrap gap-2" aria-label="Compatible donor blood types">
            {compatibleDonorTypes(bloodType).map((t) => (
              <li
                key={t}
                className="flex h-10 min-w-[52px] items-center justify-center rounded-[10px] border border-[#4A4F5A] px-2.5 font-display text-[17px] font-extrabold"
              >
                {t}
              </li>
            ))}
          </ul>
        </section>
        <section className="card flex flex-col gap-3 p-6">
          <div className="flex items-center gap-2.5">
            <span className={cn("flex h-10 w-10 items-center justify-center rounded-xl", isAdmin ? "bg-ok-bg text-ok-fg" : "bg-neutral-bg text-neutral-fg")}>
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="text-lg font-bold">Verification</h2>
          </div>
          {isAdmin ? (
            <p className="text-[15px] leading-relaxed text-ink-soft">
              Requests you post as a hospital admin are verified automatically.
            </p>
          ) : (
            <>
              <p className="text-[15px] leading-relaxed text-ink-soft">
                Your request appears as Unverified until a hospital admin confirms it. Donors are still notified
                immediately, so urgent cases are never delayed.
              </p>
              <p className="text-sm text-ink-subtle">Editing a verified request removes its verification.</p>
            </>
          )}
        </section>
      </aside>
    </div>
  );
}
