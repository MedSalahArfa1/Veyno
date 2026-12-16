import { PageHeader } from "@/components/common/states";
import { CreateRequestForm } from "@/components/requests/CreateRequestForm";
import { useAuth } from "@/hooks/useAuth";

export default function NewRequestPage() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <>
      <PageHeader
        title="New blood request"
        subtitle="Compatible donors in the selected governorate are notified as soon as you post."
      />
      <CreateRequestForm user={user} />
    </>
  );
}
