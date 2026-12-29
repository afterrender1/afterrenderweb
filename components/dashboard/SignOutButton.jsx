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
            className="flex w-full items-center gap-2.5 h-9 px-3 rounded-lg text-[14px] text-white/55 hover:bg-white/[0.06] hover:text-white transition-colors disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
        >
            {loading ? <Loader2 size={16} strokeWidth={1.75} className="animate-spin" aria-hidden="true" /> : <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />}
            {loading ? "Signing out…" : "Sign out"}
        </button>
    );
}
