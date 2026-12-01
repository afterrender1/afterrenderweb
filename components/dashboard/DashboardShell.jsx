"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Clapperboard, Repeat, Receipt, UserRound, MessageSquare, Menu, X } from "lucide-react";
import SignOutButton from "./SignOutButton";
import { ToastProvider } from "./Toaster";

const SECTIONS = [
    {
        title: "Activity",
        links: [
            { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
            { label: "Your edits", href: "/dashboard/edits", icon: Clapperboard },
        ],
    },
    {
        title: "Billing",
        links: [
            { label: "Subscriptions", href: "/dashboard/subscriptions", icon: Repeat },
            { label: "Invoices", href: "/dashboard/invoices", icon: Receipt },
        ],
    },
    { title: "Account", links: [{ label: "Profile", href: "/dashboard/profile", icon: UserRound }] },
    { title: "Support", links: [{ label: "Messages", href: "/dashboard/messages", icon: MessageSquare }] },
];

// /dashboard only matches exactly; the other pages also match their sub-pages
const isActive = (pathname, href) => (href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));

const Brand = () => <Image src="/logos/logoxar.png" alt="AfterRender" width={40} height={40} priority className="h-10 w-10" />;

function SidebarContent({ pathname, userSlot, editsIndicator, onNavigate }) {
    return (
        <div className="flex h-full flex-col">
            <div className="px-5 h-16 flex items-center shrink-0">
                <Link href="/dashboard" onClick={onNavigate} aria-label="AfterRender dashboard">
                    <Brand />
                </Link>
            </div>

            <nav aria-label="Dashboard" className="flex-1 overflow-y-auto px-3 pb-4 space-y-5">
                {SECTIONS.map((section) => (
                    <div key={section.title}>
                        <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0A2540]/60">{section.title}</p>
                        <ul className="space-y-0.5">
                            {section.links.map(({ label, href, icon: Icon }) => {
                                const active = isActive(pathname, href);
                                return (
                                    <li key={href}>
                                        <Link
                                            href={href}
                                            onClick={onNavigate}
                                            aria-current={active ? "page" : undefined}
                                            className={`flex items-center gap-3 h-9 px-3 rounded-md text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A2540]/40 ${
                                                active ? "bg-white text-[#0A2540] font-semibold shadow-[0_1px_2px_rgba(10,37,64,0.12)]" : "text-[#0A2540]/80 hover:bg-white/40 hover:text-[#0A2540]"
                                            }`}
                                        >
                                            <Icon size={17} className="shrink-0" aria-hidden="true" />
                                            {label}
                                            {href === "/dashboard/edits" && editsIndicator}
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                ))}
            </nav>

            <div className="shrink-0 border-t border-[#0A2540]/10 p-3 space-y-2">
                {userSlot}
                <SignOutButton />
            </div>
        </div>
    );
}

// Customer dashboard frame: blue sidebar on desktop, top bar + drawer on phones.
// `userSlot` (the signed-in user) and `editsIndicator` (onboarding light) are server components,
// each streamed in behind its own Suspense.
export default function DashboardShell({ userSlot, editsIndicator, alertSlot, children }) {
    const pathname = usePathname();
    // The drawer remembers the path it was opened on, so it closes itself on navigation
    const [drawerPath, setDrawerPath] = useState(null);
    const drawerOpen = drawerPath === pathname;

    useEffect(() => {
        if (!drawerOpen) return;
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const onKey = (e) => e.key === "Escape" && setDrawerPath(null);
        window.addEventListener("keydown", onKey);
        return () => {
            document.body.style.overflow = prev;
            window.removeEventListener("keydown", onKey);
        };
    }, [drawerOpen]);

    return (
        <ToastProvider>
        <div className="min-h-dvh bg-[#F6F7F9] text-gray-950 lg:flex">
            <aside className="hidden lg:block w-64 shrink-0 h-dvh sticky top-0 bg-gradient-to-b from-[#48A2FF] to-[#C9E4FF] text-[#0A2540]">
                <SidebarContent pathname={pathname} userSlot={userSlot} editsIndicator={editsIndicator} />
            </aside>

            {/* Phones / tablets */}
            <header className="lg:hidden sticky top-0 z-30 h-14 px-4 flex items-center justify-between bg-gradient-to-b from-[#48A2FF] to-[#C9E4FF] text-[#0A2540]">
                <Link href="/dashboard" aria-label="AfterRender dashboard">
                    <Brand />
                </Link>
                <button
                    type="button"
                    onClick={() => setDrawerPath(pathname)}
                    className="grid place-items-center w-10 h-10 -mr-2 rounded-md hover:bg-white/40 cursor-pointer"
                    aria-label="Open menu"
                    aria-expanded={drawerOpen}
                >
                    <Menu size={22} />
                </button>
            </header>

            {drawerOpen && (
                <div className="lg:hidden fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="Menu">
                    <div className="absolute inset-0 bg-gray-950/40" onClick={() => setDrawerPath(null)} />
                    <div className="relative h-full w-72 max-w-[85vw] bg-gradient-to-b from-[#48A2FF] to-[#C9E4FF] text-[#0A2540] shadow-xl">
                        <button
                            type="button"
                            autoFocus
                            onClick={() => setDrawerPath(null)}
                            className="absolute right-2 top-3 z-10 grid place-items-center w-10 h-10 rounded-md text-blue-100 hover:bg-white/40 cursor-pointer"
                            aria-label="Close menu"
                        >
                            <X size={20} />
                        </button>
                        <SidebarContent pathname={pathname} userSlot={userSlot} editsIndicator={editsIndicator} onNavigate={() => setDrawerPath(null)} />
                    </div>
                </div>
            )}

            <main className="flex-1 min-w-0">
                <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-10 py-6 sm:py-9">
                    {alertSlot}
                    {children}
                </div>
            </main>
        </div>
        </ToastProvider>
    );
}
