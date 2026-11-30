import { Clapperboard } from "lucide-react";
import { requireSession } from "@/app/lib/session";
import { PageTitle, EmptyState } from "@/components/dashboard/ui";

export const metadata = { title: "Your edits" };

export default async function EditsPage() {
    await requireSession();
    return (
        <>
            <PageTitle title="Your edits" description="Every video we edit for you, with its status and files." />
            <EmptyState icon={Clapperboard} title="No edits yet" text="Once our team starts on your videos, each edit shows up here with its status, revisions and download links." />
        </>
    );
}
