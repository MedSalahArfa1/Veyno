import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm, useWatch } from "react-hook-form";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea, YesNo } from "@/components/ui/form";
import { useAuth } from "@/hooks/useAuth";
import { healthChecksApi } from "@/lib/api";
import { healthCheckSchema, type HealthCheckValues } from "@/lib/schemas";
import { errorMessage } from "@/lib/utils";

const QUESTIONS: { name: keyof HealthCheckValues; text: string }[] = [
  { name: "had_recent_illness", text: "Have you been ill in the last 14 days?" },
  { name: "recent_travel", text: "Have you travelled abroad in the last 3 months?" },
  { name: "on_medication", text: "Are you currently taking any medication?" },
  { name: "recent_tattoo_or_piercing", text: "Have you had a tattoo or piercing in the last 4 months?" },
  { name: "alcohol_last_24h", text: "Have you had alcohol in the last 24 hours?" },
];

export function HealthCheckForm({ disabledReason }: { disabledReason?: string }) {
  const queryClient = useQueryClient();
  const { refreshUser } = useAuth();
  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<HealthCheckValues>({
    resolver: zodResolver(healthCheckSchema),
    defaultValues: {
      had_recent_illness: false,
      recent_travel: false,
      travel_destination: "",
      on_medication: false,
      medication_details: "",
      recent_tattoo_or_piercing: false,
      alcohol_last_24h: false,
      notes: "",
    },
  });
  const [travel, medication] = useWatch({ control, name: ["recent_travel", "on_medication"] });

  const submit = useMutation({
    mutationFn: healthChecksApi.submit,
    onSuccess: () => {
      toast.success("Health check submitted. A hospital admin will review it.");
      reset();
      void queryClient.invalidateQueries({ queryKey: ["health-checks"] });
      void refreshUser();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <form
      noValidate
      onSubmit={handleSubmit((values) =>
        submit.mutate({
          ...values,
          travel_destination: values.recent_travel ? values.travel_destination : undefined,
          medication_details: values.on_medication ? values.medication_details : undefined,
        }),
      )}
      className="card flex min-w-0 flex-col gap-1.5 p-5 sm:p-7"
    >
      <h2 className="mb-2 text-xl font-bold">New submission</h2>
      {QUESTIONS.map((q) => (
        <div key={q.name} className="flex flex-col gap-3 border-t border-line-soft py-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span id={`q-${q.name}`} className="flex-[1_1_280px] text-base font-semibold">
              {q.text}
            </span>
            <Controller
              control={control}
              name={q.name}
              render={({ field }) => (
                <YesNo value={Boolean(field.value)} onChange={field.onChange} labelledBy={`q-${q.name}`} />
              )}
            />
          </div>
          {q.name === "recent_travel" && travel && (
            <Field label="Destination and return date" htmlFor="travel_destination" error={errors.travel_destination?.message}>
              <Input
                id="travel_destination"
                placeholder="Country and return date"
                invalid={!!errors.travel_destination}
                {...register("travel_destination")}
              />
            </Field>
          )}
          {q.name === "on_medication" && medication && (
            <Field label="Medication details" htmlFor="medication_details" error={errors.medication_details?.message}>
              <Input
                id="medication_details"
                placeholder="Name and dosage"
                invalid={!!errors.medication_details}
                {...register("medication_details")}
              />
            </Field>
          )}
        </div>
      ))}
      <div className="border-t border-line-soft pt-4">
        <Field label="Notes for the reviewer (optional)" htmlFor="notes" error={errors.notes?.message}>
          <Textarea id="notes" rows={3} {...register("notes")} />
        </Field>
      </div>
      <div className="flex flex-col items-end gap-2 pt-4">
        <Button type="submit" loading={submit.isPending} disabled={!!disabledReason}>
          Submit for review
        </Button>
        {disabledReason && <p className="text-sm text-ink-subtle">{disabledReason}</p>}
      </div>
    </form>
  );
}
