import { Suspense } from "react";
import { requireSession } from "@/app/lib/session";
import dbConnect from "@/app/lib/db";
import PaymentRequest from "@/app/models/PaymentRequest";
import CustomerProfile from "@/app/models/CustomerProfile";
import { ownerQuery } from "@/app/lib/owner";
import ProfileForm from "@/components/dashboard/ProfileForm";
import PasswordForm from "@/components/dashboard/PasswordForm";
import ProfileAvatar from "@/components/dashboard/ProfileAvatar";
import MyPlanBadge from "@/components/dashboard/MyPlanBadge";
import { ProfileDetailsSkeleton } from "@/components/dashboard/skeletons";

export const metadata = { title: "Profile" };

const memberSince = (value) =>
    value ? new Date(value).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }) : "—";

// Phone and Instagram: what the customer saved on this page, else their latest order's (their own only)
async function ProfileDetails({ user }) {
    let order = null;
    try {
        await dbConnect();
        const saved = await CustomerProfile.findOne({ userId: String(user.id) }).select("phone instagram").lean();
        order =
            saved ||
            (await PaymentRequest.findOne(ownerQuery(user))
                .sort({ createdAt: -1 })
                .select("phone instagram")
                .lean());
    } catch (err) {
        console.error("Profile: failed to load contact details:", err);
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

// Same geometry as the details card
const DetailsSkeleton = ProfileDetailsSkeleton;

export default async function ProfilePage() {
    const { user } = await requireSession();

    return (
        <div className="max-w-3xl">
            {/* Header: profile photo (or initials), name, email */}
            <div className="mb-8 flex items-center gap-5">
                <ProfileAvatar name={user.name || ""} email={user.email} image={user.image || null} />
                <div className="min-w-0">
                    <h1 className="flex items-center gap-2 min-w-0 text-[22px] sm:text-[28px] font-bold tracking-tight text-gray-950">
                        <span className="truncate">{user.name || "Your profile"}</span>
                        <MyPlanBadge size={22} />
                    </h1>
                    <p className="text-[13.5px] sm:text-[14.5px] text-gray-500 truncate">{user.email}</p>
                </div>
            </div>

            <div className="space-y-6">
                <Suspense fallback={<DetailsSkeleton />}>
                    <ProfileDetails user={user} />
                </Suspense>
                <PasswordForm />
            </div>
        </div>
    );
}
