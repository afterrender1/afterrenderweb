import { requireSession } from "@/app/lib/session";
import { PageTitle } from "@/components/dashboard/ui";
import InvoicesView from "@/components/dashboard/InvoicesView";

export const metadata = { title: "Invoices" };

// The page only checks the session; the data is read in the browser through the SWR cache
export default async function InvoicesPage() {
    await requireSession();
    return (
        <>
            <PageTitle title="Invoices" description="Every invoice for your plans and packages. Times are in US Eastern." />
            <InvoicesView />
        </>
    );
}
