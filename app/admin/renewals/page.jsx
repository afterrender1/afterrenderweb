import { Suspense } from "react";
import RenewalsPage from "@/components/admin/RenewalsPage";

// The page reads its selected record and filter from the URL (useSearchParams)
export default function AdminRenewalsPage() {
    return (
        <Suspense fallback={null}>
            <RenewalsPage />
        </Suspense>
    );
}
