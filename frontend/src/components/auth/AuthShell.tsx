import type { ReactNode } from "react";
import { Logo } from "@/components/common/states";

const POINTS = [
  ["Compatible matching", "Donors are matched by ABO/Rh compatibility, not just identical type."],
  ["Hospital verified", "Requests confirmed by a hospital carry a verified badge."],
  ["Safe intervals", "The 56-day rest period between donations is tracked for you."],
];

/** Two-panel layout for the sign-in page (story on the left, form on the right). */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-wrap">
      <section className="flex flex-[1_1_480px] flex-col justify-between gap-12 bg-ink px-6 py-12 text-ground sm:px-16 sm:py-14">
        <Logo light />
        <div className="flex max-w-[520px] flex-col gap-6">
          <h1 className="font-display text-4xl font-extrabold leading-[1.04] tracking-tight sm:text-[52px]">
            Every blood request reaches the donors who can answer it.
          </h1>
          <p className="text-lg leading-relaxed text-[#C9CBD1]">
            Post a request and compatible, available donors in the same governorate are notified in real time.
          </p>
        </div>
        <ul className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(180px,100%),1fr))]">
          {POINTS.map(([title, text]) => (
            <li key={title} className="flex flex-col gap-2 rounded-[14px] border border-[#343842] p-5">
              <span className="font-display text-lg font-bold">{title}</span>
              <span className="text-sm leading-normal text-[#B7BAC2]">{text}</span>
            </li>
          ))}
        </ul>
      </section>
      <section className="flex flex-[1_1_480px] items-center justify-center px-6 py-14">{children}</section>
    </div>
  );
}
