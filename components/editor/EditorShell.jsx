"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { ChevronRight, Loader2, LogOut, Menu, Table2, X } from "lucide-react";
import { useDarkBody } from "@/components/theme/useDarkBody";
import { lockPageScroll } from "@/components/admin/ui";
import { AnimatePresence, MotionProvider, backdropFade, drawerSlide, motion } from "@/components/ui/motion";

// Same frame as the admin panel (components/admin/AdminShell.jsx): sidebar on the shell surface,
// rounded content panel, midnight shade behind the wordmark.
const NAV = [{ label: "Your sheet", href: "/editor", icon: Table2 }];
const SHELL_BG = "bg-[#efefed]";

const BrandMark = ({ className = "size-7" }) => (
    <Image src="/icons/icon-192.png" alt="" width={56} height={56} className={`${className} shrink-0 object-contain`} />
);

const Wordmark = () => (
    <div className="flex items-center gap-2 min-w-0">
        <Image src="/logos/arlogo.png" alt="AfterRender" width={1932} height={490} priority className="-ml-2 h-auto w-[138px] shrink-0" />
        <span className="h-[19px] px-1.5 inline-flex items-center rounded bg-white/[0.11] ring-1 ring-inset ring-white/[0.14] text-[9.5px] font-semibold uppercase tracking-[0.11em] text-white/75">
            Editor
        </span>
    </div>
);

const CORNER_SHADE_BG = [
    "radial-gradient(ellipse 130px 48px at 88px 30px, rgba(72,162,255,0.09) 0%, rgba(72,162,255,0) 100%)",
    "radial-gradient(ellipse 235px 86px at 88px 8px, #0b0f17 0%, #0b0f17 42%, rgba(11,15,23,0.94) 54%, rgba(11,15,23,0.74) 65%, rgba(11,15,23,0.42) 76%, rgba(11,15,23,0.14) 86%, rgba(11,15,23,0.03) 94%, rgba(11,15,23,0) 100%)",
].join(", ");
const DRAWER_SHADE_BG = [
    "radial-gradient(ellipse 140px 54px at 88px 28px, rgba(72,162,255,0.09) 0%, rgba(72,162,255,0) 100%)",
    "linear-gradient(180deg, #0b0f17 0%, #0b0f17 44%, rgba(11,15,23,0.92) 56%, rgba(11,15,23,0.68) 69%, rgba(11,15,23,0.34) 81%, rgba(11,15,23,0.1) 91%, rgba(11,15,23,0) 100%)",
].join(", ");

const Shade = ({ className = "", corner = false }) => (
    <div
        aria-hidden="true"
        className={`pointer-events-none left-0 top-0 ${corner ? "fixed z-0" : "absolute -z-10"} ${className}`}
        style={{ background: corner ? CORNER_SHADE_BG : DRAWER_SHADE_BG }}
    />
);

const Divider = () => <div aria-hidden="true" className="my-3 h-px bg-stone-300/70" />;

const itemBase =
    "relative flex items-center gap-3 h-11 md:h-10 px-3 rounded-lg text-[15px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20";
const railItem = "md:justify-center md:px-0 lg:justify-start lg:px-3";

const NavLinks = ({ pathname, onNavigate, rail = false }) => (
    <nav className="flex flex-col gap-0.5" aria-label="Editor">
        {NAV.map(({ label, href, icon: Icon }) => {
            const active = pathname === href;
            return (
                <Link
                    key={href}
                    href={href}
                    onClick={onNavigate}
                    title={label}
                    aria-label={label}
                    aria-current={active ? "page" : undefined}
                    className={`${itemBase} ${rail ? railItem : ""} ${
                        active ? "bg-stone-900/[0.07] text-stone-900 font-semibold" : "text-stone-600 font-medium hover:bg-stone-900/[0.04] hover:text-stone-900"
                    }`}
                >
                    <Icon size={20} strokeWidth={1.75} className={`shrink-0 ${active ? "text-stone-800" : "text-stone-500"}`} />
                    <span className={rail ? "hidden lg:inline truncate" : "truncate"}>{label}</span>
                </Link>
            );
        })}
    </nav>
);

const initials = (name, email) =>
    (name || email || "?")
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((s) => s[0])
        .join("")
        .toUpperCase();

// Who is signed in, above "Sign out"
const Account = ({ name, email, rail = false }) => (
    <div className={`flex items-center gap-3 px-3 py-2 ${rail ? "md:justify-center md:px-0 lg:justify-start lg:px-3" : ""}`} title={rail ? `${name || email} · ${email}` : undefined}>
        <span aria-hidden="true" className="size-8 shrink-0 grid place-items-center rounded-full bg-stone-900/[0.08] text-[12px] font-semibold text-stone-800">
            {initials(name, email)}
        </span>
        <div className={`min-w-0 ${rail ? "hidden lg:block" : ""}`}>
            <p className="truncate text-[13.5px] font-semibold text-stone-900">{name || email}</p>
            <p className="truncate text-[12px] text-stone-500">{email}</p>
        </div>
    </div>
);

const SignOutButton = ({ onClick, busy, rail = false }) => (
    <button
        type="button"
        onClick={onClick}
        disabled={busy}
        title="Sign out"
        aria-label="Sign out"
        className={`${itemBase} w-full font-medium text-stone-600 hover:bg-red-50 hover:text-red-600 cursor-pointer disabled:opacity-60 disabled:pointer-events-none ${rail ? railItem : ""}`}
    >
        {busy ? <Loader2 size={20} strokeWidth={1.75} className="shrink-0 animate-spin" /> : <LogOut size={20} strokeWidth={1.75} className="shrink-0" />}
        <span className={rail ? "hidden lg:inline" : ""}>Sign out</span>
    </button>
);

export default function EditorShell({ name, email, onSignOut, signingOut, children }) {
    const pathname = usePathname();
    const [drawerPath, setDrawerPath] = useState(null);
    const drawerOpen = drawerPath === pathname;
    const current = NAV.find((item) => item.href === pathname);
    useDarkBody();

    // Scroll lock + Escape while the mobile drawer is open
    useEffect(() => {
        if (!drawerOpen) return;
        const unlock = lockPageScroll();
        const onKey = (e) => e.key === "Escape" && setDrawerPath(null);
        window.addEventListener("keydown", onKey);
        return () => {
            unlock();
            window.removeEventListener("keydown", onKey);
        };
    }, [drawerOpen]);

    return (
        <MotionProvider>
        <div className={`theme-dark relative isolate min-h-dvh ${SHELL_BG} text-stone-900 antialiased md:flex`}>
            <Shade corner className="hidden lg:block w-[336px] h-[104px]" />

            {/* md+: icon rail, lg+: full sidebar */}
            <aside className="hidden md:flex md:flex-col md:w-[72px] lg:w-64 shrink-0 h-dvh sticky top-0 z-10 px-3 py-5 lg:px-4">
                <div className="pb-6 flex justify-center lg:hidden">
                    <BrandMark />
                </div>
                <div className="hidden lg:block px-2 pt-0.5 pb-8">
                    <Wordmark />
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    <NavLinks pathname={pathname} rail />
                </div>
                <div className="pt-3">
                    <Divider />
                    <div className="flex flex-col gap-0.5">
                        <Account name={name} email={email} rail />
                        <SignOutButton onClick={onSignOut} busy={signingOut} rail />
                    </div>
                </div>
            </aside>

            {/* Mobile top bar */}
            <header className="md:hidden sticky top-0 z-30 h-14 flex items-center gap-3 px-4 bg-white/90 backdrop-blur border-b border-stone-200">
                <div className="flex items-center gap-2 min-w-0">
                    <BrandMark />
                    <p className="text-[15px] font-semibold tracking-tight text-stone-900 truncate">
                        AfterRender <span className="font-medium text-stone-400">Editor</span>
                    </p>
                </div>
                <p className="flex-1 min-w-0 text-sm font-medium text-stone-600 truncate text-right">{current?.label}</p>
                <button
                    type="button"
                    onClick={() => setDrawerPath(pathname)}
                    className="size-10 -mr-2 grid place-items-center rounded-lg text-stone-700 hover:bg-stone-100 cursor-pointer"
                    aria-label="Open menu"
                    title="Open menu"
                    aria-expanded={drawerOpen}
                >
                    <Menu size={20} />
                </button>
            </header>

            {/* Mobile drawer */}
            <AnimatePresence>
            {drawerOpen && (
                <div key="drawer" className="md:hidden fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="Menu">
                    <motion.div {...backdropFade} className="absolute inset-0 bg-stone-950/40 backdrop-blur-sm" onClick={() => setDrawerPath(null)} />
                    <motion.div {...drawerSlide("left")} className={`relative isolate overflow-hidden flex flex-col w-72 max-w-[85vw] h-full ${SHELL_BG} p-4 pb-[max(1rem,env(safe-area-inset-bottom))]`}>
                        <Shade className="w-full h-[94px]" />
                        <div className="flex items-center justify-between pb-8 pl-1">
                            <Wordmark />
                            <button
                                type="button"
                                autoFocus
                                onClick={() => setDrawerPath(null)}
                                className="size-9 -mr-2 grid place-items-center rounded-lg text-white/70 hover:text-white hover:bg-white/10 cursor-pointer"
                                aria-label="Close menu"
                                title="Close menu"
                            >
                                <X size={18} />
                            </button>
                        </div>
                        <div className="flex-1 min-h-0 overflow-y-auto">
                            <NavLinks pathname={pathname} onNavigate={() => setDrawerPath(null)} />
                        </div>
                        <div className="pt-3">
                            <Divider />
                            <div className="flex flex-col gap-0.5">
                                <Account name={name} email={email} />
                                <SignOutButton onClick={onSignOut} busy={signingOut} />
                            </div>
                        </div>
                    </motion.div>
                </div>
            )}
            </AnimatePresence>

            {/* Content panel with a rounded top-left corner */}
            <main className="relative z-20 flex-1 min-w-0 bg-white md:mt-3 md:min-h-[calc(100dvh-0.75rem)] md:rounded-tl-3xl md:border-l md:border-t md:border-stone-200/80 md:shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
                <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10 pb-8">
                    <div className="hidden md:flex items-center gap-2 pt-6 text-sm">
                        <span className="flex items-center gap-2 font-medium text-stone-600">
                            <BrandMark className="size-6" />
                            AfterRender
                        </span>
                        <ChevronRight size={14} className="text-stone-400" aria-hidden="true" />
                        <span className="h-7 px-2.5 inline-flex items-center rounded-md bg-stone-100 font-semibold text-stone-900">{current?.label || "Editor"}</span>
                    </div>
                    <div className="pt-5 sm:pt-7">{children}</div>
                </div>
            </main>
        </div>
        </MotionProvider>
    );
}
