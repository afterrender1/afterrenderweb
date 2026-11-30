import { Suspense } from "react";
import { requireSession } from "@/app/lib/session";
import { PageTitle } from "@/components/dashboard/ui";
import PlanList, { PlanListSkeleton } from "@/components/dashboard/PlanList";
import OnboardingBanner from "@/components/dashboard/OnboardingBanner";

export const metadata = { title: { absolute: "Dashboard | AfterRender" } };

export default async function DashboardPage() {
    const { user } = await requireSession();
    const firstName = String(user.name || "").split(" ")[0];

    return (
        <>
            <PageTitle title={firstName ? `Welcome back, ${firstName}` : "Welcome back"} description="Here's where your plans and projects stand." />
            <Suspense fallback={null}>
                <OnboardingBanner userId={user.id} />
            </Suspense>
            <section aria-labelledby="plans-heading">
                <h2 id="plans-heading" className="mb-3 text-[13px] font-semibold text-gray-700">
                    Your plans
                </h2>
                <Suspense fallback={<PlanListSkeleton />}>
                    <PlanList userId={user.id} email={user.email} />
                </Suspense>
            </section>
        </>
    );
}
