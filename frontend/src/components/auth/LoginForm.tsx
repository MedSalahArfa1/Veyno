import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { useAuth } from "@/hooks/useAuth";
import { loginSchema, type LoginValues } from "@/lib/schemas";
import { errorMessage } from "@/lib/utils";

export function LoginForm() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/dashboard";
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });

  const onSubmit = async (values: LoginValues) => {
    setServerError(null);
    try {
      await login(values.email, values.password);
      navigate(from, { replace: true });
    } catch (error) {
      setServerError(errorMessage(error));
    }
  };

  return (
    <div className="flex w-full max-w-[420px] flex-col gap-7">
      <div className="flex flex-col gap-2">
        <h2 className="font-display text-[34px] font-extrabold tracking-tight">Sign in</h2>
        <p className="text-[15px] text-ink-subtle">Welcome back. Use the email you registered with.</p>
      </div>
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-[18px]">
        {serverError && (
          <p role="alert" className="rounded-[10px] bg-critical-bg px-4 py-3 text-sm font-medium text-critical-fg">
            {serverError}
          </p>
        )}
        <Field label="Email" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" placeholder="name@example.com" invalid={!!errors.email} {...register("email")} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password?.message}>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            placeholder="Your password"
            invalid={!!errors.password}
            {...register("password")}
          />
        </Field>
        <Button type="submit" size="lg" loading={isSubmitting}>
          Sign in
        </Button>
      </form>
      <p className="text-center text-[15px] text-ink-subtle">
        New to Veyno?{" "}
        <Link to="/auth/register" className="font-semibold">
          Create an account
        </Link>
      </p>
    </div>
  );
}
