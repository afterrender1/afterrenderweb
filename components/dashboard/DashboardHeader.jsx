import Link from "next/link";
import SignOutButton from "./SignOutButton";

export default function DashboardHeader({ email }) {
    return (
        <header className="sticky top-0 z-30 bg-white/85 backdrop-blur border-b border-gray-200/80">
            <div className="mx-auto w-full max-w-5xl h-14 px-4 sm:px-6 flex items-center justify-between gap-3">
                <Link href="/dashboard" className="flex items-center gap-2 min-w-0">
                    <span className="text-[16px] font-bold tracking-tight text-gray-950">AfterRender</span>
                    <span className="hidden min-[380px]:inline-flex items-center h-5 px-2 rounded-md bg-gray-100 text-[11px] font-medium text-gray-600">
                        Dashboard
                    </span>
                </Link>
                <div className="flex items-center gap-3 min-w-0">
                    <span className="hidden sm:block truncate max-w-[240px] text-[13px] text-gray-500" title={email}>
                        {email}
                    </span>
                    <SignOutButton />
                </div>
            </div>
        </header>
    );
}
