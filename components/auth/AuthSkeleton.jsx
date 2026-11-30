// Placeholder with the same shape as AuthShell (route-level Suspense fallback)
const Bar = ({ className = "" }) => <div className={`animate-pulse rounded-lg bg-gray-200/70 ${className}`} />;

export default function AuthSkeleton() {
    return (
        <main className="min-h-dvh bg-[#FAFAFA] flex flex-col" aria-busy="true">
            <span className="sr-only" role="status">
                Loading
            </span>
            <div className="h-16 px-4 sm:px-6 flex items-center justify-between">
                <Bar className="h-5 w-28" />
                <Bar className="h-4 w-20" />
            </div>
            <div className="flex-1 flex items-start sm:items-center justify-center px-4 pt-6 pb-16 sm:py-12">
                <div className="w-full max-w-[400px] rounded-2xl bg-white border border-gray-200/80 p-6 sm:p-7">
                    <Bar className="h-6 w-24" />
                    <Bar className="mt-2 h-4 w-64 max-w-full" />
                    <Bar className="mt-7 h-3.5 w-12" />
                    <Bar className="mt-2 h-11 w-full" />
                    <Bar className="mt-5 h-3.5 w-16" />
                    <Bar className="mt-2 h-11 w-full" />
                    <Bar className="mt-6 h-11 w-full" />
                </div>
            </div>
        </main>
    );
}
