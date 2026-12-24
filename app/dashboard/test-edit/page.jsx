import { Suspense } from "react";
import { requireSession } from "@/app/lib/session";
import { PageTitle } from "@/components/dashboard/ui";
import TestEditView from "@/components/dashboard/TestEdit";

export const metadata = { title: "$15 test edit" };

// The page only checks the session; the order and its video are read in the browser through the SWR cache
export default async function TestEditPage() {
    await requireSession();
    return (
        <>
            <PageTitle title="Your $15 test edit" description="One short-form video, edited by our team in 24 hours, with 1 revision. Times are in your local time zone." />
            <Suspense fallback={null}>
                <TestEditView />
            </Suspense>
        </>
    );
}
