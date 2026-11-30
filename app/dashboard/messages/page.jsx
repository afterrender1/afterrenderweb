import { MessageSquare } from "lucide-react";
import { requireSession } from "@/app/lib/session";
import { PageTitle, EmptyState } from "@/components/dashboard/ui";

export const metadata = { title: "Messages" };

export default async function MessagesPage() {
    await requireSession();
    return (
        <>
            <PageTitle title="Messages" description="Talk to your editor and our support team." />
            <EmptyState icon={MessageSquare} title="No messages yet" text="Conversations with your editor and our support team will appear here. Need help right now? Reply to any email from our team." />
        </>
    );
}
