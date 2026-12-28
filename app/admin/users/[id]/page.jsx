import { Suspense } from "react";
import UserDetailPage from "@/components/admin/UserDetailPage";

// admin → Clients → one customer. The page reads its tab and highlighted plan from the URL (useSearchParams).
export default async function AdminUserDetailPage({ params }) {
    const { id } = await params;
    return (
        <Suspense fallback={null}>
            <UserDetailPage id={id} />
        </Suspense>
    );
}
