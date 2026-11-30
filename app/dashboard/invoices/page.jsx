import { Receipt } from "lucide-react";
import { requireSession } from "@/app/lib/session";
import { PageTitle, EmptyState } from "@/components/dashboard/ui";

export const metadata = { title: "Invoices" };

export default async function InvoicesPage() {
    await requireSession();
    return (
        <>
            <PageTitle title="Invoices" description="Receipts for every payment you make." />
            <EmptyState icon={Receipt} title="No invoices yet" text="When a payment is processed, its invoice will be listed here for you to view and download." />
        </>
    );
}
