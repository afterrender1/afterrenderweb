import { requireSession } from "@/app/lib/session";
import { PageTitle } from "@/components/dashboard/ui";
import SubscriptionsView from "@/components/dashboard/SubscriptionsView";
import { getActiveEvent } from "@/app/lib/heroEvents";

export const metadata = { title: "Subscriptions" };

// The page only checks the session; the data is read in the browser through the SWR cache
export default async function SubscriptionsPage() {
    // Live plan prices (admin → Events) for the plans shown when nothing is running
    const [, event] = await Promise.all([requireSession(), getActiveEvent()]);
    return (
        <>
            <PageTitle title="Subscriptions" description="Your plans, renewal dates and status." />
            <SubscriptionsView prices={event?.prices || null} offer={event?.offer || null} />
        </>
    );
}
