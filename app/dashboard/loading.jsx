import { PlanListSkeleton } from "@/components/dashboard/PlanList";

// Shown while the session is checked on the server
export default function DashboardLoading() {
    return (
        <div className="min-h-dvh bg-[#FAFAFA]" aria-busy="true">
            <span className="sr-only" role="status">
                Loading your dashboard
            </span>
            <div className="h-14 bg-white/85 border-b border-gray-200/80" />
            <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 py-6 sm:py-10">
                <div className="h-7 w-56 rounded-lg bg-gray-200/70 animate-pulse" />
                <div className="mt-2 h-4 w-64 max-w-full rounded bg-gray-200/70 animate-pulse" />
                <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] items-start">
                    <PlanListSkeleton />
                    <div className="h-64 rounded-2xl bg-white border border-gray-200/80" />
                </div>
            </div>
        </div>
    );
}
