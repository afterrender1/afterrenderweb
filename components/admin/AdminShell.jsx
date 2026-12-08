"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { LayoutDashboard, FileText, Video, PartyPopper, Globe, Lock, Menu, X, ReceiptText, Users, CalendarClock, ChevronRight, UserRound } from "lucide-react";
import AdminLogin from "./AdminLogin";
import { SWRConfig } from "swr";
import { Skeleton, lockPageScroll, fetcher } from "./ui";
import { usePaymentRequests, useRenewals } from "./hooks";

const REQUESTS_HREF = "/admin/payment-requests";
const RENEWALS_HREF = "/admin/renewals";

// Two groups, separated by a divider in the sidebar
const NAV_GROUPS = [
    [
        { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
        { label: "Payment requests", href: REQUESTS_HREF, icon: ReceiptText },
        { label: "Users", href: "/admin/users", icon: Users },
        { label: "Renewals", href: RENEWALS_HREF, icon: CalendarClock },
    ],
    [
        { label: "Blogs", href: "/admin", icon: FileText },
        { label: "Video Reviews", href: "/admin/video-reviews", icon: Video },
        { label: "Events", href: "/admin/events", icon: PartyPopper },
        { label: "Portfolio", href: "/admin/portfolio", icon: Globe },
    ],
];
// Pinned above "Lock Studio" at the bottom of the sidebar
const ACCOUNT_GROUPS = [[{ label: "Profile", href: "/admin/profile", icon: UserRound }]];
const NAV_ITEMS = [...NAV_GROUPS, ...ACCOUNT_GROUPS].flat();

// /admin only matches exactly; nested pages match by prefix
const isActive = (pathname, href) => (href === "/admin" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));

// Shell surface (sidebar + page background), slightly darker than the white content panel
const SHELL_BG = "bg-[#efefed]";

const BrandMark = ({ className = "size-7" }) => (
    <Image src="/icons/icon-192.png" alt="" width={56} height={56} className={`${className} shrink-0 object-contain`} />
);

const Brand = ({ compact = false }) => (
    <div className="flex items-center gap-2 min-w-0">
        <BrandMark />
        <p className={`text-[15px] font-semibold tracking-tight text-stone-900 truncate ${compact ? "hidden lg:block" : ""}`}>
            AfterRender <span className="font-medium text-stone-400">Admin</span>
        </p>
    </div>
);

const Divider = () => <div aria-hidden="true" className="my-3 h-px bg-stone-300/70" />;

// Count pill next to the label, a dot on the icon-only md rail
const CountBadge = ({ count, tone, srText, rail }) => {
    if (!count) return null;
    return (
        <>
            <span
                className={`ml-auto min-w-5 h-5 px-1.5 rounded-full text-white text-[11px] font-semibold leading-5 text-center tabular-nums ${tone} ${
                    rail ? "hidden lg:inline-block" : "inline-block"
                }`}
            >
                {count > 99 ? "99+" : count}
                <span className="sr-only"> {srText}</span>
            </span>
            {rail && <span aria-hidden="true" className={`lg:hidden absolute top-1.5 right-1.5 size-2 rounded-full ring-2 ring-[#efefed] ${tone}`} />}
        </>
    );
};

// Unread payment requests
const UnreadBadge = ({ rail }) => {
    const { data } = usePaymentRequests();
    return <CountBadge count={data?.unread || 0} tone="bg-blue-600" srText="unread" rail={rail} />;
};

// Subscriptions that need a renewal (ending within 7 days, in grace, or expired)
const RenewalsBadge = ({ rail }) => {
    const { data } = useRenewals();
    return <CountBadge count={data?.renewals?.length || 0} tone="bg-amber-500" srText="need attention" rail={rail} />;
};

const itemBase =
    "relative flex items-center gap-3 h-11 md:h-10 px-3 rounded-lg text-[15px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20";
const railItem = "md:justify-center md:px-0 lg:justify-start lg:px-3";

// icon-only on the md rail, labelled on lg+ and inside the mobile drawer
const NavLinks = ({ pathname, onNavigate, rail = false, groups = NAV_GROUPS, ariaLabel = "Admin" }) => (
    <nav className="flex flex-col" aria-label={ariaLabel}>
        {groups.map((group, gi) => (
            <React.Fragment key={gi}>
                {gi > 0 && <Divider />}
                <div className="flex flex-col gap-0.5">
                    {group.map(({ label, href, icon: Icon }) => {
                        const active = isActive(pathname, href);
                        return (
                            <Link
                                key={href}
                                href={href}
                                onClick={onNavigate}
                                title={label}
                                aria-label={label}
                                aria-current={active ? "page" : undefined}
                                className={`${itemBase} ${rail ? railItem : ""} ${
                                    active
                                        ? "bg-stone-900/[0.07] text-stone-900 font-semibold"
                                        : "text-stone-600 font-medium hover:bg-stone-900/[0.04] hover:text-stone-900"
                                }`}
                            >
                                <Icon size={20} strokeWidth={1.75} className={`shrink-0 ${active ? "text-stone-800" : "text-stone-500"}`} />
                                <span className={rail ? "hidden lg:inline truncate" : "truncate"}>{label}</span>
                                {href === REQUESTS_HREF && <UnreadBadge rail={rail} />}
                                {href === RENEWALS_HREF && <RenewalsBadge rail={rail} />}
                            </Link>
                        );
                    })}
                </div>
            </React.Fragment>
        ))}
    </nav>
);

const LockButton = ({ onClick, rail = false }) => (
    <button
        onClick={onClick}
        title="Lock Studio"
        aria-label="Lock Studio"
        className={`${itemBase} w-full font-medium text-stone-600 hover:bg-red-50 hover:text-red-600 cursor-pointer ${rail ? railItem : ""}`}
    >
        <Lock size={20} strokeWidth={1.75} className="shrink-0" />
        <span className={rail ? "hidden lg:inline" : ""}>Lock Studio</span>
    </button>
);

// Desktop breadcrumb at the top of the content panel
const Breadcrumb = ({ current }) => (
    <div className="hidden md:flex items-center gap-2 pt-6 text-sm">
        <span className="flex items-center gap-2 font-medium text-stone-600">
            <BrandMark className="size-6" />
            AfterRender
        </span>
        <ChevronRight size={14} className="text-stone-400" aria-hidden="true" />
        <span className="h-7 px-2.5 inline-flex items-center rounded-md bg-stone-100 font-semibold text-stone-900">{current?.label || "Admin"}</span>
    </div>
);

const ShellSkeleton = () => (
    <div className={`min-h-dvh ${SHELL_BG} font-[family-name:var(--font-jakarta)] antialiased md:flex`}>
        <div className="hidden md:block md:w-[72px] lg:w-64 p-3 lg:p-4 space-y-2">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
        </div>
        <div className="flex-1 md:mt-3 md:rounded-tl-3xl bg-white p-4 sm:p-10 space-y-4">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-40 w-full" />
        </div>
    </div>
);

// In-memory only. The provider lives inside the authenticated branch, so logging out or an expired
// session unmounts it and the next login starts with an empty cache.
const newCache = () => new Map();

const AdminShell = ({ children }) => {
    const pathname = usePathname();
    // null = still checking the session
    const [authenticated, setAuthenticated] = useState(null);
    // remembers which path the drawer was opened on, so it closes itself on navigation
    const [drawerPath, setDrawerPath] = useState(null);
    const drawerOpen = drawerPath === pathname;

    useEffect(() => {
        fetch("/api/admin/session")
            .then((res) => res.json())
            .then((data) => setAuthenticated(Boolean(data.authenticated)))
            .catch(() => setAuthenticated(false));
    }, []);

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

    const handleLogout = async () => {
        await fetch("/api/admin/login", { method: "DELETE" });
        setAuthenticated(false);
    };

    if (authenticated === null) return <ShellSkeleton />;

    if (!authenticated) {
        return <AdminLogin onSuccess={() => setAuthenticated(true)} />;
    }

    const current = NAV_ITEMS.find((item) => isActive(pathname, item.href));

    return (
        <SWRConfig
            value={{
                provider: newCache,
                fetcher,
                revalidateOnFocus: true,
                revalidateIfStale: true,
                dedupingInterval: 10_000,
                focusThrottleInterval: 30_000,
                keepPreviousData: true,
                errorRetryCount: 2,
                shouldRetryOnError: (err) => err?.status !== 401 && err?.status !== 404,
                onError: (err) => {
                    if (err?.status === 401) setAuthenticated(false);
                },
            }}
        >
        <div className={`min-h-dvh ${SHELL_BG} font-[family-name:var(--font-jakarta)] antialiased md:flex`}>
            {/* md+: icon rail, lg+: full sidebar. Sits on the shell surface, no border, like the content panel's frame */}
            <aside className={`hidden md:flex md:flex-col md:w-[72px] lg:w-64 shrink-0 h-dvh sticky top-0 ${SHELL_BG} px-3 py-5 lg:px-4`}>
                <div className="pb-6 md:flex md:justify-center lg:block lg:px-2">
                    <Brand compact />
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    <NavLinks pathname={pathname} rail />
                </div>
                <div className="pt-3">
                    <Divider />
                    <div className="flex flex-col gap-0.5">
                        <NavLinks pathname={pathname} rail groups={ACCOUNT_GROUPS} ariaLabel="Account" />
                        <LockButton onClick={handleLogout} rail />
                    </div>
                </div>
            </aside>

            {/* Mobile top bar */}
            <header className="md:hidden sticky top-0 z-30 h-14 flex items-center gap-3 px-4 bg-white/90 backdrop-blur border-b border-stone-200">
                <Brand />
                <p className="flex-1 min-w-0 text-sm font-medium text-stone-600 truncate text-right">{current?.label}</p>
                <button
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
            {drawerOpen && (
                <div className="md:hidden fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="Menu">
                    <div className="absolute inset-0 bg-stone-950/40 backdrop-blur-sm" onClick={() => setDrawerPath(null)} />
                    <div className={`relative flex flex-col w-72 max-w-[85vw] h-full ${SHELL_BG} p-4 pb-[max(1rem,env(safe-area-inset-bottom))]`}>
                        <div className="flex items-center justify-between pb-6 pl-1">
                            <Brand />
                            <button
                                autoFocus
                                onClick={() => setDrawerPath(null)}
                                className="size-9 -mr-2 grid place-items-center rounded-lg text-stone-500 hover:bg-stone-900/[0.05] cursor-pointer"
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
                                <NavLinks pathname={pathname} onNavigate={() => setDrawerPath(null)} groups={ACCOUNT_GROUPS} ariaLabel="Account" />
                                <LockButton onClick={handleLogout} />
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* White content panel with a rounded top-left corner, framed by the shell surface */}
            <main className="flex-1 min-w-0 bg-white md:mt-3 md:min-h-[calc(100dvh-0.75rem)] md:rounded-tl-3xl md:border-l md:border-t md:border-stone-200/80 md:shadow-[0_1px_2px_rgba(28,25,23,0.04)]">
                <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10 pb-8">
                    <Breadcrumb current={current} />
                    <div className="pt-5 sm:pt-7">{children}</div>
                </div>
            </main>
        </div>
        </SWRConfig>
    );
};

export default AdminShell;
