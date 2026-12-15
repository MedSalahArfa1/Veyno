import { format } from "date-fns";
import { PageHeader } from "@/components/common/states";
import { AdminDashboard } from "@/components/dashboard/AdminDashboard";
import { DonorDashboard } from "@/components/dashboard/DonorDashboard";
import { RecipientDashboard } from "@/components/dashboard/RecipientDashboard";
import { useAuth } from "@/hooks/useAuth";

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default function DashboardPage() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <>
      <PageHeader title={`${greeting()}, ${user.first_name}`} subtitle={format(new Date(), "EEEE, d MMMM yyyy")} />
      {user.role === "donor" && <DonorDashboard user={user} />}
      {user.role === "recipient" && <RecipientDashboard />}
      {user.role === "hospital_admin" && (
        <>
          <AdminDashboard />
          <RecipientDashboard />
        </>
      )}
    </>
  );
}
