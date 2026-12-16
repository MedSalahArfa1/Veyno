import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { useAuth } from "@/hooks/useAuth";
import { authApi } from "@/lib/api";
import { BLOOD_TYPES, TUNISIAN_GOVERNORATES } from "@/lib/constants";
import { registerSchema, type RegisterValues } from "@/lib/schemas";
import { cn, errorMessage } from "@/lib/utils";

const ROLES = [
  { id: "donor", title: "Donate blood", text: "Get notified when someone nearby needs a type you can give." },
  { id: "recipient", title: "Request blood", text: "Post a request for a patient and follow donor responses." },
] as const;

export function RegisterForm() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      role: "donor",
      first_name: "",
      last_name: "",
      email: "",
      username: "",
      phone_number: "+216 ",
      governorate: "Tunis",
      city: "",
      blood_type: null,
      password: "",
      confirm_password: "",
    },
  });
  const role = useWatch({ control, name: "role" });

  const onSubmit = async ({ confirm_password: _unused, ...values }: RegisterValues) => {
    void _unused;
    setServerError(null);
    try {
      await authApi.register({ ...values, blood_type: values.role === "donor" ? values.blood_type : null });
      await login(values.email, values.password);
      toast.success("Welcome to Veyno");
      navigate(values.role === "donor" ? "/health-check" : "/dashboard", { replace: true });
    } catch (error) {
      setServerError(errorMessage(error));
    }
  };

  return (
    <form
      noValidate
      onSubmit={handleSubmit(onSubmit)}
      className="card flex w-full max-w-[760px] flex-col gap-8 rounded-[20px] p-6 sm:p-10"
    >
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-[34px] font-extrabold tracking-tight">Create your account</h1>
        <p className="text-[15px] text-ink-subtle">
          Choose how you will use Veyno. Your blood type cannot be changed after registration.
        </p>
      </div>
      {serverError && (
        <p role="alert" className="rounded-[10px] bg-critical-bg px-4 py-3 text-sm font-medium text-critical-fg">
          {serverError}
        </p>
      )}

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-sm font-bold uppercase tracking-[0.8px] text-ink-subtle">1 · I want to</legend>
        <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr))]">
          {ROLES.map((r) => (
            <button
              key={r.id}
              type="button"
              aria-pressed={role === r.id}
              onClick={() => {
                setValue("role", r.id, { shouldValidate: false });
                if (r.id === "recipient") setValue("blood_type", null);
              }}
              className={cn(
                "flex min-h-[44px] flex-col items-start gap-1.5 rounded-[14px] border-2 p-5 text-left",
                role === r.id ? "border-blood bg-blood-tint" : "border-line bg-white hover:border-line-strong",
              )}
            >
              <span className="font-display text-xl font-bold">{r.title}</span>
              <span className="text-sm leading-normal text-ink-subtle">{r.text}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-[18px]">
        <legend className="mb-3 text-sm font-bold uppercase tracking-[0.8px] text-ink-subtle">2 · Your details</legend>
        <div className="grid gap-[18px] [grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr))]">
          <Field label="First name" htmlFor="first_name" error={errors.first_name?.message}>
            <Input id="first_name" autoComplete="given-name" invalid={!!errors.first_name} {...register("first_name")} />
          </Field>
          <Field label="Last name" htmlFor="last_name" error={errors.last_name?.message}>
            <Input id="last_name" autoComplete="family-name" invalid={!!errors.last_name} {...register("last_name")} />
          </Field>
          <Field label="Email" htmlFor="reg-email" error={errors.email?.message}>
            <Input id="reg-email" type="email" autoComplete="email" invalid={!!errors.email} {...register("email")} />
          </Field>
          <Field label="Username" htmlFor="username" error={errors.username?.message}>
            <Input id="username" autoComplete="username" invalid={!!errors.username} {...register("username")} />
          </Field>
          <Field label="Phone number" htmlFor="phone_number" error={errors.phone_number?.message}>
            <Input id="phone_number" type="tel" autoComplete="tel" invalid={!!errors.phone_number} {...register("phone_number")} />
          </Field>
          <Field label="Governorate" htmlFor="reg-governorate" error={errors.governorate?.message}>
            <Select id="reg-governorate" {...register("governorate")}>
              {TUNISIAN_GOVERNORATES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="City" htmlFor="reg-city" error={errors.city?.message}>
            <Input id="reg-city" autoComplete="address-level2" invalid={!!errors.city} {...register("city")} />
          </Field>
          <div className="hidden sm:block" aria-hidden="true" />
          <Field label="Password" htmlFor="reg-password" error={errors.password?.message}>
            <Input
              id="reg-password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              invalid={!!errors.password}
              {...register("password")}
            />
          </Field>
          <Field label="Confirm password" htmlFor="confirm_password" error={errors.confirm_password?.message}>
            <Input
              id="confirm_password"
              type="password"
              autoComplete="new-password"
              invalid={!!errors.confirm_password}
              {...register("confirm_password")}
            />
          </Field>
        </div>

        {role === "donor" && (
          <div className="flex flex-col gap-2.5">
            <span className="text-sm font-semibold" id="blood-type-label">
              Blood type
            </span>
            <Controller
              control={control}
              name="blood_type"
              render={({ field }) => (
                <div role="group" aria-labelledby="blood-type-label" className="grid grid-cols-4 gap-2.5 sm:grid-cols-8">
                  {BLOOD_TYPES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={field.value === t}
                      onClick={() => field.onChange(t)}
                      className={cn(
                        "h-[52px] rounded-[10px] border-2 font-display text-lg font-extrabold",
                        field.value === t ? "border-blood bg-blood text-white" : "border-line bg-white",
                      )}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              )}
            />
            {errors.blood_type ? (
              <p role="alert" className="text-sm font-medium text-critical-fg">
                {errors.blood_type.message}
              </p>
            ) : (
              <span className="text-[13px] text-ink-subtle">
                Not sure? Check your donor card or a lab result before registering.
              </span>
            )}
          </div>
        )}
      </fieldset>

      <Button type="submit" size="lg" loading={isSubmitting}>
        Create account
      </Button>
    </form>
  );
}
