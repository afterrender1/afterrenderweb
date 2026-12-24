import { requireSession } from "@/app/lib/session";
import { PageTitle } from "@/components/dashboard/ui";
import VideosView from "@/components/dashboard/VideosView";
import { TestEditCard } from "@/components/dashboard/TestEdit";
import { getActiveEvent } from "@/app/lib/heroEvents";

export const metadata = { title: "My videos" };

// The page only checks the session; the data is read in the browser through the SWR cache
export default async function EditsPage() {
    // Live plan prices for the plans step of the $15 start modal (never rejects)
    const [, event] = await Promise.all([requireSession(), getActiveEvent()]);
    return (
        <>
            <PageTitle title="My videos" description="Every video you've requested, its status and the finished links. Times are in your local time zone." />
            <TestEditCard prices={event?.prices || null} offer={event?.offer || null} />
            <VideosView />
        </>
    );
}
