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
            className="flex w-full items-center gap-3 h-9 px-3 rounded-xl text-[14.5px] text-white/70 hover:bg-white/[0.07] hover:text-white transition-colors disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
            {loading ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : <LogOut size={17} aria-hidden="true" />}
            {loading ? "Signing out…" : "Sign out"}
        </button>
    );
}
