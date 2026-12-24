import { requireSession } from "@/app/lib/session";
import { PageTitle } from "@/components/dashboard/ui";
import NewRequestForm from "@/components/dashboard/NewRequestForm";

export const metadata = { title: "New request" };

export default async function NewRequestPage() {
    await requireSession();
    return (
        <>
            <PageTitle title="New request" description="Tell your editor what you need. You can request several videos at once." />
            <NewRequestForm />
        </>
    );
}
