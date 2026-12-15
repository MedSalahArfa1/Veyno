import type { GovernorateStats } from "@/lib/types";

const TH = "whitespace-nowrap border-b border-line px-4 py-3.5 text-left text-[13px] font-bold uppercase tracking-[0.6px] text-ink-subtle";
const TD = "border-b border-line-soft px-4 py-3.5 text-[15px]";

export function GovernorateTable({ rows }: { rows: GovernorateStats[] }) {
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse">
          <thead>
            <tr>
              <th scope="col" className={TH}>Governorate</th>
              <th scope="col" className={TH}>Donors</th>
              <th scope="col" className={TH}>Available</th>
              <th scope="col" className={TH}>Open requests</th>
              <th scope="col" className={TH}>Verified</th>
              <th scope="col" className={TH}>Donations</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((g) => (
              <tr key={g.governorate}>
                <th scope="row" className={`${TD} text-left font-semibold`}>
                  {g.governorate}
                </th>
                <td className={TD}>{g.donors}</td>
                <td className={TD}>{g.available_donors}</td>
                <td className={TD}>{g.open_requests}</td>
                <td className={TD}>{g.verified_open_requests}</td>
                <td className={TD}>{g.completed_donations}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td className={`${TD} text-center text-ink-subtle`} colSpan={6}>
                  No activity yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
