"use client";

// Friendly fallback if a dashboard page fails to load (the sidebar stays usable)
export default function DashboardError({ reset }) {
    return (
        <div className="rounded-2xl bg-white border border-gray-200 px-6 py-14 text-center">
            <p className="text-[15px] font-semibold text-gray-950">This page didn&apos;t load</p>
            <p className="mt-1 text-[13.5px] text-gray-500">Something went wrong on our side. Please try again in a moment.</p>
            <button
                type="button"
                onClick={reset}
                className="mt-5 inline-flex items-center h-9 px-4 rounded-lg bg-[#1747A6] text-white text-[13px] font-semibold hover:bg-[#123C8F] cursor-pointer"
            >
                Try again
            </button>
        </div>
    );
}
