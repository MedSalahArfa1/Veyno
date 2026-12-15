import { Link } from "react-router-dom";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { Logo } from "@/components/common/states";

export default function RegisterPage() {
  return (
    <div className="flex min-h-screen flex-col items-center gap-8 px-4 pb-16 pt-10 sm:px-6">
      <div className="flex w-full max-w-[760px] flex-wrap items-center justify-between gap-4">
        <Logo />
        <span className="text-[15px] text-ink-subtle">
          Already registered?{" "}
          <Link to="/auth/login" className="font-semibold">
            Sign in
          </Link>
        </span>
      </div>
      <RegisterForm />
    </div>
  );
}
