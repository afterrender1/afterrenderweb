"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogOut } from "lucide-react";
import { authClient } from "@/app/lib/authClient";

export default function SignOutButton() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);

    const signOut = async () => {
        setLoading(true);
        try {
            await authClient.signOut();
        } finally {
            router.replace("/login");
            router.refresh();
        }
    };

    return (
        <button
            type="button"
            onClick={signOut}
            disabled={loading}
            className="flex w-full items-center gap-3 h-9 px-3 rounded-md text-[14px] text-[#0A2540]/80 hover:bg-white/40 hover:text-[#0A2540] transition-colors disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A2540]/40"
        >
            {loading ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : <LogOut size={17} aria-hidden="true" />}
            {loading ? "Signing out…" : "Sign out"}
        </button>
    );
}
