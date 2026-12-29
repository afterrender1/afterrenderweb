import { NewRequestSkeleton, TitleSkeleton } from "@/components/dashboard/skeletons";

// Placeholder while the new request page loads
export default function Loading() {
    return (
        <div aria-busy="true">
            <span className="sr-only" role="status">
                Loading
            </span>
            <div aria-hidden="true">
                <TitleSkeleton wide />
                <NewRequestSkeleton />
            </div>
        </div>
    );
}
