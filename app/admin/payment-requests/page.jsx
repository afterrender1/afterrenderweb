import { Suspense } from "react";
import PaymentRequestsInbox from "@/components/admin/PaymentRequestsInbox";

// The page reads its selected record and filter from the URL (useSearchParams)
export default function AdminPaymentRequestsPage() {
    return (
        <Suspense fallback={null}>
            <PaymentRequestsInbox />
        </Suspense>
    );
}
