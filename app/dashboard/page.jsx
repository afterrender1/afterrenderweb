import { Suspense } from "react";
import { requireSession } from "@/app/lib/session";
import { PageTitle } from "@/components/dashboard/ui";
import PlanList from "@/components/dashboard/PlanList";
import OnboardingBanner from "@/components/dashboard/OnboardingBanner";
import VideoSummary from "@/components/dashboard/VideoSummary";
import { TestEditCard } from "@/components/dashboard/TestEdit";
import PlanPicker from "@/components/dashboard/PlanPicker";
import { getActiveEvent } from "@/app/lib/heroEvents";

export const metadata = { title: { absolute: "Dashboard | AfterRender" } };

export default async function DashboardPage() {
    // Live plan prices and offer (admin → Events) for the plan picker; never rejects (null = default prices)
    const [{ user }, event] = await Promise.all([requireSession(), getActiveEvent()]);
    const firstName = String(user.name || "").split(" ")[0];

    return (
        <>
            <PageTitle title={firstName ? `Welcome back, ${firstName}` : "Welcome back"} description="Here's where your videos and plans stand." />
            <TestEditCard />
            <Suspense fallback={null}>
                <OnboardingBanner userId={user.id} />
            </Suspense>
            <VideoSummary />
            <section aria-labelledby="plans-heading">
                <h2 id="plans-heading" className="mb-3 text-[13px] font-semibold text-gray-700">
                    Your plans
                </h2>
                <PlanList />
            </section>
            <PlanPicker prices={event?.prices || null} offer={event?.offer || null} />
        </>
    );
}
