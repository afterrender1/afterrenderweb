import { Suspense } from "react";
import { requireSession } from "@/app/lib/session";
import dbConnect from "@/app/lib/db";
import PaymentRequest from "@/app/models/PaymentRequest";
import ProfileForm from "@/components/dashboard/ProfileForm";
import PasswordForm from "@/components/dashboard/PasswordForm";
import ProfileAvatar from "@/components/dashboard/ProfileAvatar";
import MyPlanBadge from "@/components/dashboard/MyPlanBadge";

export const metadata = { title: "Profile" };

const memberSince = (value) =>
    value ? new Date(value).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }) : "—";

// Phone and Instagram come from the customer's latest order (their own only)
async function ProfileDetails({ user }) {
    let order = null;
    try {
        await dbConnect();
        order = await PaymentRequest.findOne({ $or: [{ userId: user.id }, { email: user.email }] })
            .sort({ createdAt: -1 })
            .select("phone instagram")
            .lean();
    } catch (err) {
        console.error("Profile: failed to load order details:", err);
    }

    return (
        <ProfileForm
            name={user.name || ""}
            email={user.email}
            phone={order?.phone || ""}
            instagram={order?.instagram || ""}
            memberSince={memberSince(user.createdAt)}
        />
    );
}

const DetailsSkeleton = () => (
    <div className="rounded-xl bg-white border border-gray-200 overflow-hidden" aria-hidden="true">
        <div className="h-[52px] border-b border-gray-100 bg-gray-50/40" />
        {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-6 px-5 py-4 border-b border-dashed border-gray-200 last:border-b-0">
                <div className="h-3.5 w-24 rounded bg-gray-200/80 animate-pulse" />
                <div className="h-3.5 w-48 rounded bg-gray-100 animate-pulse" />
            </div>
        ))}
    </div>
);

export default async function ProfilePage() {
    const { user } = await requireSession();

    return (
        <div className="max-w-3xl">
            {/* Header: profile photo (or initials), name, email */}
            <div className="mb-6 flex items-center gap-4">
                <ProfileAvatar name={user.name || ""} email={user.email} image={user.image || null} />
                <div className="min-w-0">
                    <h1 className="flex items-center gap-2 min-w-0 text-[22px] sm:text-[28px] font-bold tracking-tight text-gray-950">
                        <span className="truncate">{user.name || "Your profile"}</span>
                        <MyPlanBadge size={22} />
                    </h1>
                    <p className="text-[13.5px] sm:text-[14.5px] text-gray-500 truncate">{user.email}</p>
                </div>
            </div>

            <div className="space-y-5">
                <Suspense fallback={<DetailsSkeleton />}>
                    <ProfileDetails user={user} />
                </Suspense>
                <PasswordForm />
            </div>
        </div>
    );
}
