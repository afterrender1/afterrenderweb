import { requireSession } from "@/app/lib/session";
import { PageTitle } from "@/components/dashboard/ui";
import EditsView from "@/components/dashboard/EditsView";

export const metadata = { title: "Your edits" };

// The page only checks the session; the data is read in the browser through the SWR cache
export default async function EditsPage() {
    await requireSession();
    return (
        <>
            <PageTitle title="Your edits" description="Every video we edit for you, with its status and files." />
            <EditsView />
        </>
    );
}
