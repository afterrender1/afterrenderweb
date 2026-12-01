import { requireSession } from "@/app/lib/session";
import { PageTitle } from "@/components/dashboard/ui";
import SubscriptionsView from "@/components/dashboard/SubscriptionsView";

export const metadata = { title: "Subscriptions" };

// The page only checks the session; the data is read in the browser through the SWR cache
export default async function SubscriptionsPage() {
    await requireSession();
    return (
        <>
            <PageTitle title="Subscriptions" description="Your plans, renewal dates and status." />
            <SubscriptionsView />
        </>
    );
}
