import Image from "next/image";
import Link from "next/link";
import { requireSession } from "@/app/lib/session";
import { avatarSrc } from "@/app/lib/cloudinaryUrl";
import MyPlanBadge from "./MyPlanBadge";

const initialsOf = (name, email) =>
    (String(name || "")
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0])
        .join("") || String(email || "?")[0]
    ).toUpperCase();

// Signed-in customer at the bottom of the sidebar (streams in behind a Suspense boundary). Opens their profile;
// the phone drawer closes itself on the navigation.
export default async function SidebarUser() {
    const { user } = await requireSession();
    const photo = avatarSrc(user.image);
    return (
        <Link
            href="/dashboard/profile"
            aria-label={`Open your profile (${user.name || user.email})`}
            className="flex items-center gap-3 px-2 py-1.5 rounded-xl cursor-pointer transition-colors duration-200 ease-out hover:bg-white/[0.06] active:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
            {photo ? (
                <Image src={photo} alt="" width={36} height={36} className="w-9 h-9 shrink-0 rounded-full object-cover ring-1 ring-white/15" />
            ) : (
                <span className="grid place-items-center w-9 h-9 shrink-0 rounded-full bg-white/15 text-[13px] font-semibold text-white ring-1 ring-inset ring-white/10">
                    {initialsOf(user.name, user.email)}
                </span>
            )}
            <div className="min-w-0">
                <p className="flex items-center gap-1.5 min-w-0 text-[13.5px] font-semibold text-white">
                    <span className="truncate">{user.name || "Your account"}</span>
                    <MyPlanBadge size={14} />
                </p>
                <p className="truncate text-[12px] text-white/55" title={user.email}>
                    {user.email}
                </p>
            </div>
        </Link>
    );
}

export function SidebarUserSkeleton() {
    return (
        <div className="flex items-center gap-3 px-2 py-1.5" aria-hidden="true">
            <span className="w-9 h-9 rounded-full bg-white/15 animate-pulse" />
            <div className="flex-1 space-y-1.5">
                <span className="block h-3 w-24 rounded bg-white/15 animate-pulse" />
                <span className="block h-2.5 w-32 rounded bg-white/10 animate-pulse" />
            </div>
        </div>
    );
}
