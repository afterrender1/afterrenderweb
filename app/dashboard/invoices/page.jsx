import { Suspense } from "react";
import { Receipt } from "lucide-react";
import { requireSession } from "@/app/lib/session";
import { getBilling } from "@/app/lib/customer";
import { PageTitle, EmptyState } from "@/components/dashboard/ui";
import InvoiceTable from "@/components/dashboard/InvoiceTable";

export const metadata = { title: "Invoices" };

async function InvoiceList({ user }) {
    const { invoices } = await getBilling(user.id, user.email);
    if (!invoices.length) {
        return <EmptyState icon={Receipt} title="No invoices yet" text="Each invoice we send you is listed here, with a PDF you can download." />;
    }
    return <InvoiceTable invoices={invoices} />;
}

export default async function InvoicesPage() {
    const { user } = await requireSession();
    return (
        <>
            <PageTitle title="Invoices" description="Every invoice for your plans and packages. Times are in US Eastern." />
            <Suspense fallback={<div className="h-72 rounded-xl bg-white border border-gray-200 animate-pulse" aria-hidden="true" />}>
                <InvoiceList user={user} />
            </Suspense>
        </>
    );
}
