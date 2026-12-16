import { ButtonLink } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <span className="font-display text-7xl font-extrabold text-blood">404</span>
      <h1 className="font-display text-2xl font-bold">This page does not exist</h1>
      <p className="text-[15px] text-ink-subtle">The link may be broken or the page may have moved.</p>
      <ButtonLink to="/dashboard" variant="dark">
        Go to dashboard
      </ButtonLink>
    </div>
  );
}
