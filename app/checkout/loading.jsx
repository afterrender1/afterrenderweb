// Shown while the checkout page loads the live prices (Suspense fallback for the route)
const Bar = ({ className = "" }) => <div className={`animate-pulse rounded-lg bg-gray-200/70 ${className}`} />;

export default function CheckoutLoading() {
    return (
        <main className="min-h-screen bg-[#FAFAFA] px-4 sm:px-6 lg:px-8 pt-28 sm:pt-32 pb-16" aria-busy="true">
            <span className="sr-only" role="status">
                Loading checkout
            </span>
            <div className="mx-auto w-full max-w-[1080px]">
                <Bar className="h-4 w-28" />
                <Bar className="mt-5 h-9 w-72 max-w-full" />
                <Bar className="mt-3 h-4 w-80 max-w-full" />
                <div className="mt-8 grid gap-5 lg:gap-8 lg:grid-cols-[minmax(0,1fr)_400px] items-start">
                    <div className="rounded-[20px] bg-white border border-gray-200/80 p-5 sm:p-7">
                        <Bar className="h-6 w-48" />
                        <div className="mt-6 grid gap-4 sm:grid-cols-2">
                            {Array.from({ length: 4 }, (_, i) => (
                                <div key={i}>
                                    <Bar className="h-3.5 w-24" />
                                    <Bar className="mt-2 h-11 w-full" />
                                </div>
                            ))}
                            <div className="sm:col-span-2">
                                <Bar className="h-3.5 w-32" />
                                <Bar className="mt-2 h-11 w-full" />
                            </div>
                        </div>
                        <Bar className="mt-6 h-32 w-full" />
                    </div>
                    <div className="rounded-[20px] bg-white border border-gray-200/80 p-5 sm:p-6">
                        <Bar className="h-3.5 w-28" />
                        <Bar className="mt-2 h-6 w-36" />
                        <Bar className="mt-4 h-12 w-full" />
                        <Bar className="mt-4 h-9 w-40" />
                        <Bar className="mt-5 h-24 w-full" />
                        <Bar className="mt-5 h-12 w-full" />
                    </div>
                </div>
            </div>
        </main>
    );
}
