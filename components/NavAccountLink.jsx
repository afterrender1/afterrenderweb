"use client";
import Link from "next/link";
import { LayoutDashboard, LogIn, ShieldCheck } from "lucide-react";
import { authClient } from "@/app/lib/authClient";

// "Log in" for visitors, "Dashboard" for signed-in customers, "Editor" for editors, "Admin" for the admin account. The session is read in the browser
// so the marketing pages stay static; a same-size placeholder holds the spot while it loads.
export default function NavAccountLink({ variant = "desktop", light = false, onNavigate }) {
    const { data, isPending } = authClient.useSession();
    const signedIn = Boolean(data?.user);
    const isAdmin = data?.user?.role === "admin";
    const isEditor = data?.user?.role === "editor";
    const href = !signedIn ? "/login" : isAdmin ? "/admin" : isEditor ? "/editor" : "/dashboard";
    const label = !signedIn ? "Log in" : isAdmin ? "Admin" : isEditor ? "Editor" : "Dashboard";
    const Icon = !signedIn ? LogIn : isAdmin ? ShieldCheck : LayoutDashboard;

    if (variant === "mobile") {
        if (isPending) {
            return <span aria-hidden="true" className="block h-[52px] rounded-lg bg-white/10 animate-pulse" />;
        }
        return (
            <Link
                href={href}
                onClick={onNavigate}
                className="flex items-center justify-center gap-2 font-semibold text-base px-6 py-3.5 rounded-lg border border-white/25 text-white hover:bg-white/10 active:scale-[0.98] transition-all duration-200"
            >
                <Icon size={18} aria-hidden="true" />
                {label}
            </Link>
        );
    }

    if (isPending) {
        return (
            <span
                aria-hidden="true"
                className={`inline-block h-9 w-[72px] rounded-lg animate-pulse ${light ? "bg-black/[0.07]" : "bg-white/15"}`}
            />
        );
    }
    return (
        <Link
            href={href}
            className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-sm font-semibold border transition-colors ${
                light
                    ? "border-black/15 text-black hover:border-[#59B7FF] hover:text-[#2b8fe0]"
                    : "border-white/25 text-white hover:border-[#59B7FF] hover:text-[#59B7FF]"
            }`}
        >
            <Icon size={16} aria-hidden="true" />
            {label}
        </Link>
    );
}
