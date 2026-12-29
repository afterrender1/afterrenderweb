import { requireSession } from "@/app/lib/session";
import { PageTitle } from "@/components/dashboard/ui";
import VideosView from "@/components/dashboard/VideosView";
import { RequestVideoCta } from "@/components/dashboard/videoUi";
import { TestEditCard } from "@/components/dashboard/TestEdit";
import { getActiveEvent } from "@/app/lib/heroEvents";

export const metadata = { title: "My videos" };

// The page only checks the session; the data is read in the browser through the SWR cache
export default async function EditsPage() {
    // Live plan prices for the plans step of the $15 start modal (never rejects)
    const [, event] = await Promise.all([requireSession(), getActiveEvent()]);
    return (
        <>
            <PageTitle title="My videos" description="Your requests, where each one stands, and the finished links. Local time.">
                <RequestVideoCta />
            </PageTitle>
            <TestEditCard prices={event?.prices || null} offer={event?.offer || null} />
            <VideosView />
        </>
    );
}
