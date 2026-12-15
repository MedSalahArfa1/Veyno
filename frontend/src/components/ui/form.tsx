import { forwardRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
  className,
}: {
  label: ReactNode;
  htmlFor: string;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <label htmlFor={htmlFor} className="text-sm font-semibold">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="text-sm font-medium text-critical-fg">
          {error}
        </p>
      ) : (
        hint && <p className="text-[13px] text-ink-subtle">{hint}</p>
      )}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(
  ({ className, invalid, ...props }, ref) => (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      aria-describedby={invalid && props.id ? `${props.id}-error` : undefined}
      className={cn("input-base", invalid && "border-critical-tile", className)}
      {...props}
    />
  ),
);
Input.displayName = "Input";

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }>(
  ({ className, invalid, ...props }, ref) => (
    <select
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn("input-base px-3", invalid && "border-critical-tile", className)}
      {...props}
    />
  ),
);
Select.displayName = "Select";

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }
>(({ className, invalid, ...props }, ref) => (
  <textarea
    ref={ref}
    aria-invalid={invalid || undefined}
    className={cn(
      "w-full resize-y rounded-[10px] border border-line-strong bg-white px-3.5 py-3 text-[15px] leading-relaxed",
      invalid && "border-critical-tile",
      className,
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

/** Accessible on/off switch drawn as a button with aria-pressed. */
export function Switch({
  checked,
  onChange,
  label,
  disabled,
  dark = false,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  disabled?: boolean;
  dark?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "flex min-h-[44px] items-center gap-3 rounded-full border py-0 pl-2 pr-4 text-sm font-semibold disabled:opacity-60",
        dark ? "border-[#343842] bg-[#23262D] text-ground" : "border-line bg-white text-ink",
      )}
    >
      <span
        className={cn(
          "flex h-[26px] w-11 items-center rounded-full p-[3px] transition-colors",
          checked ? "justify-end bg-[#16A34A]" : "justify-start bg-ink-subtle",
        )}
      >
        <span className="block h-5 w-5 rounded-full bg-white" />
      </span>
      {label}
    </button>
  );
}

/** Yes / No segmented control for health-check questions. */
export function YesNo({
  value,
  onChange,
  labelledBy,
}: {
  value: boolean;
  onChange: (value: boolean) => void;
  labelledBy: string;
}) {
  const option = (active: boolean) =>
    cn(
      "min-h-[44px] min-w-[64px] text-sm font-semibold",
      active ? "bg-ink text-white" : "bg-white text-ink-muted hover:bg-ground",
    );
  return (
    <div role="group" aria-labelledby={labelledBy} className="flex overflow-hidden rounded-[10px] border border-line-strong">
      <button type="button" aria-pressed={!value} className={option(!value)} onClick={() => onChange(false)}>
        No
      </button>
      <button type="button" aria-pressed={value} className={option(value)} onClick={() => onChange(true)}>
        Yes
      </button>
    </div>
  );
}
