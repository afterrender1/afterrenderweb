"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Clapperboard, Repeat, Receipt, UserRound, MessageSquare, Menu, X, SquarePlus } from "lucide-react";
import SignOutButton from "./SignOutButton";
import { ToastProvider } from "./Toaster";
import { DashboardSWR, Prefetch, useTicketUnread, useVideos } from "./swr";
import { useDarkBody } from "@/components/theme/useDarkBody";
import { AnimatePresence, MotionProvider, backdropFade, drawerSlide, motion } from "@/components/ui/motion";

const SECTIONS = [
    {
        title: "Activity",
        links: [
            { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
            { label: "My videos", href: "/dashboard/edits", icon: Clapperboard, except: "/dashboard/edits/new" },
            { label: "New request", href: "/dashboard/edits/new", icon: SquarePlus },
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

// /dashboard only matches exactly; the other pages also match their sub-pages (except one that has its own link)
const isActive = (pathname, href, except) =>
    href === "/dashboard" ? pathname === href : (pathname === href || pathname.startsWith(`${href}/`)) && !(except && (pathname === except || pathname.startsWith(`${except}/`)));

const Brand = () => <Image src="/logos/arlogo-white.png" alt="AfterRender" width={1666} height={210} priority sizes="150px" className="h-auto w-[150px]" />;

// Plain solid black behind the sidebar, the phone top bar and the drawer
const SidebarBackdrop = () => <div aria-hidden="true" className="absolute inset-0 bg-black pointer-events-none" />;

// A quiet white dot on "Messages" while a team reply is unread (hidden on the Messages page itself)
function MessagesDot() {
    const { data } = useTicketUnread();
    const count = data?.unreadCount || 0;
    if (!count) return null;
    return (
        <span className="ml-auto flex items-center gap-1.5" title={count === 1 ? "New reply" : `${count} new replies`}>
            <span aria-hidden="true" className="size-1.5 rounded-full" style={{ backgroundColor: "#fff" }} />
            <span className="sr-only">({count === 1 ? "new reply" : `${count} new replies`})</span>
        </span>
    );
}

function SidebarContent({ pathname, userSlot, editsIndicator, onNavigate }) {
    // "New request" only once the client can request videos (a plan or pack running); hidden while that's unknown
    // only when the answer is no, so clients with a plan never see it flicker
    const { data: videos } = useVideos();
    const noRequests = Boolean(videos) && !videos.access?.canRequest;
    return (
        <div className="relative flex h-full flex-col">
            <div className="px-6 h-[76px] flex items-center shrink-0">
                <Link href="/dashboard" onClick={onNavigate} aria-label="AfterRender dashboard" className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30">
                    <Brand />
                </Link>
            </div>

            <nav aria-label="Dashboard" className="flex-1 overflow-y-auto no-scrollbar px-3 pb-4">
                {SECTIONS.map((section) => (
                    <div key={section.title} className="[&:not(:first-child)]:mt-3.5 [&:not(:first-child)]:pt-3.5 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-white/[0.08]">
                        <p className="px-3 pb-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-white/35">{section.title}</p>
                        <ul className="space-y-0.5">
                            {section.links.filter(({ href }) => !(noRequests && href === "/dashboard/edits/new")).map(({ label, href, icon: Icon, except }) => {
                                const active = isActive(pathname, href, except);
                                return (
                                    <li key={href}>
                                        <Link
                                            href={href}
                                            onClick={onNavigate}
                                            aria-current={active ? "page" : undefined}
                                            className={`flex items-center gap-2.5 h-10 px-3 rounded-lg text-[14.5px] transition-colors duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 ${
                                                active ? "bg-white/[0.11] text-white font-medium ring-1 ring-inset ring-white/[0.08]" : "text-white/60 hover:bg-white/[0.06] hover:text-white active:bg-white/[0.09]"
                                            }`}
                                        >
                                            <Icon size={16} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
                                            {label}
                                            {href === "/dashboard/edits" && editsIndicator}
                                            {href === "/dashboard/messages" && !active && <MessagesDot />}
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                ))}
            </nav>

            <div className="shrink-0 border-t border-white/[0.08] p-3">
                {/* The user card links to the profile: also close the phone drawer when it's clicked on that page */}
                <div onClick={onNavigate}>{userSlot}</div>
                <div className="mt-2 border-t border-white/[0.08] pt-2">
                    <SignOutButton />
                </div>
            </div>
        </div>
    );
}

// Customer dashboard frame: dark glass sidebar on desktop (the content panel curves over its edge), top bar + drawer on phones.
// `userSlot` (the signed-in user) and `editsIndicator` (onboarding light) are server components,
// each streamed in behind its own Suspense.
export default function DashboardShell({ userSlot, editsIndicator, alertSlot, children }) {
    const pathname = usePathname();
    // The drawer remembers the path it was opened on, so it closes itself on navigation
    const [drawerPath, setDrawerPath] = useState(null);
    const drawerOpen = drawerPath === pathname;
    useDarkBody("theme-plain");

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
        <MotionProvider>
        <DashboardSWR>
        <Prefetch />
        <ToastProvider>
        <div className="theme-dark theme-plain min-h-dvh bg-[#F6F7F9] text-gray-950 lg:flex">
            <aside className="hidden lg:block relative w-[17.5rem] shrink-0 h-dvh sticky top-0 text-white">
                <SidebarBackdrop />
                <div className="relative h-full pr-8">
                    <SidebarContent pathname={pathname} userSlot={userSlot} editsIndicator={editsIndicator} />
                </div>
            </aside>

            {/* Phones / tablets */}
            <header className="lg:hidden sticky top-0 z-30 h-14 px-4 flex items-center justify-between text-white overflow-hidden border-b border-white/[0.08]">
                <SidebarBackdrop />
                <Link href="/dashboard" aria-label="AfterRender dashboard" className="relative">
                    <Brand />
                </Link>
                <button
                    type="button"
                    onClick={() => setDrawerPath(pathname)}
                    className="relative grid place-items-center w-10 h-10 -mr-2 rounded-lg text-white/80 hover:bg-white/[0.08] hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
                    aria-label="Open menu"
                    aria-expanded={drawerOpen}
                >
                    <Menu size={20} strokeWidth={1.75} />
                </button>
            </header>

            <AnimatePresence>
            {drawerOpen && (
                <div key="drawer" className="lg:hidden fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="Menu">
                    <motion.div {...backdropFade} className="absolute inset-0 bg-gray-950/50" onClick={() => setDrawerPath(null)} />
                    <motion.div {...drawerSlide("left")} className="relative h-full w-[17.5rem] max-w-[85vw] overflow-hidden text-white border-r border-white/[0.08] shadow-[24px_0_48px_-24px_rgba(0,0,0,0.9)]">
                        <SidebarBackdrop />
                        <button
                            type="button"
                            autoFocus
                            onClick={() => setDrawerPath(null)}
                            className="absolute right-3 top-[18px] z-10 grid place-items-center w-10 h-10 rounded-lg text-white/70 hover:bg-white/[0.08] hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
                            aria-label="Close menu"
                        >
                            <X size={18} strokeWidth={1.75} />
                        </button>
                        <SidebarContent pathname={pathname} userSlot={userSlot} editsIndicator={editsIndicator} onNavigate={() => setDrawerPath(null)} />
                    </motion.div>
                </div>
            )}
            </AnimatePresence>

            <main className="relative flex-1 min-w-0 bg-[#F6F7F9] lg:-ml-8 lg:rounded-l-[32px] lg:shadow-[-12px_0_32px_-16px_rgba(0,0,0,0.6)] lg:ring-1 lg:ring-white/[0.06]">
                <div className="mx-auto w-full max-w-5xl xl:max-w-6xl 2xl:max-w-[88rem] px-4 sm:px-6 lg:px-10 py-6 sm:py-9">
                    {alertSlot}
                    {children}
                </div>
            </main>
        </div>
        </ToastProvider>
        </DashboardSWR>
        </MotionProvider>
    );
}
