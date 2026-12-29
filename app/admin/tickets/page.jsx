import { Suspense } from "react";
import TicketsPage from "@/components/admin/TicketsPage";

export const metadata = { title: "Tickets" };

// The page reads its selected ticket and filter from the URL (useSearchParams)
export default function AdminTicketsPage() {
    return (
        <Suspense fallback={null}>
            <TicketsPage />
        </Suspense>
    );
}
