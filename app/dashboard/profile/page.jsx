import { Suspense } from "react";
import { requireSession } from "@/app/lib/session";
import dbConnect from "@/app/lib/db";
import PaymentRequest from "@/app/models/PaymentRequest";
import { PageTitle, Panel } from "@/components/dashboard/ui";
import ProfileForm from "@/components/dashboard/ProfileForm";
import PasswordForm from "@/components/dashboard/PasswordForm";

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
    <div className="p-5 grid gap-4 sm:grid-cols-2" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
            <div key={i}>
                <div className="h-3.5 w-20 rounded bg-gray-200/80 animate-pulse" />
                <div className="mt-2 h-10 w-full rounded-lg bg-gray-100 animate-pulse" />
            </div>
        ))}
    </div>
);

export default async function ProfilePage() {
    const { user } = await requireSession();

    return (
        <>
            <PageTitle title="Profile" description="Your personal details and password." />
            <div className="space-y-5">
                <Panel title="Personal details" description="How we address you in emails and on your projects.">
                    <Suspense fallback={<DetailsSkeleton />}>
                        <ProfileDetails user={user} />
                    </Suspense>
                </Panel>
                <Panel title="Password" description="Changing it signs you out on your other devices.">
                    <PasswordForm />
                </Panel>
            </div>
        </>
    );
}
