export function RequestProgress({ fulfilled, needed }: { fulfilled: number; needed: number }) {
  const percent = Math.min(Math.round((fulfilled / Math.max(needed, 1)) * 100), 100);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex justify-between text-[13px] text-ink-muted">
        <span>Units collected</span>
        <span className="font-bold text-ink">
          {fulfilled} of {needed}
        </span>
      </div>
      <div
        className="h-2 overflow-hidden rounded bg-line-soft"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={needed}
        aria-valuenow={fulfilled}
        aria-label="Units collected"
      >
        <div className="h-full rounded bg-ink transition-[width]" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
