import { PlanListSkeleton } from "@/components/dashboard/PlanList";

// Content placeholder while a dashboard page loads (the sidebar is already on screen)
export default function DashboardLoading() {
    return (
        <div aria-busy="true">
            <span className="sr-only" role="status">
                Loading
            </span>
            <div className="h-7 w-56 rounded-md bg-gray-200/80 animate-pulse" />
            <div className="mt-2 h-4 w-72 max-w-full rounded bg-gray-200/80 animate-pulse" />
            <div className="mt-8">
                <PlanListSkeleton />
            </div>
        </div>
    );
}
