import { requireSession } from "@/app/lib/session";
import { PageTitle } from "@/components/dashboard/ui";
import MessagesView from "@/components/dashboard/MessagesView";

export const metadata = { title: "Messages" };

export default async function MessagesPage() {
    await requireSession();
    return (
        <>
            <PageTitle title="Messages" description="Questions about a video, billing or your account? Open a ticket and our team replies here and by email." />
            <MessagesView />
        </>
    );
}
