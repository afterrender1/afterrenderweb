import { Suspense } from "react";
import UsersPage from "@/components/admin/UsersPage";

// The page reads its selected record and filter from the URL (useSearchParams)
export default function AdminUsersPage() {
    return (
        <Suspense fallback={null}>
            <UsersPage />
        </Suspense>
    );
}
