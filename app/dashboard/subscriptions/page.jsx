import { Repeat } from "lucide-react";
import { requireSession } from "@/app/lib/session";
import { PageTitle, EmptyState } from "@/components/dashboard/ui";

export const metadata = { title: "Subscriptions" };

export default async function SubscriptionsPage() {
    await requireSession();
    return (
        <>
            <PageTitle title="Subscriptions" description="Your plan, billing cycle and renewal date." />
            <EmptyState icon={Repeat} title="No subscriptions to show yet" text="Your active subscription and its renewal details will appear here." />
        </>
    );
}
