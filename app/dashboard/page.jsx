import { Suspense } from "react";
import { requireSession } from "@/app/lib/session";
import { PageTitle } from "@/components/dashboard/ui";
import PlanList from "@/components/dashboard/PlanList";
import OnboardingBanner from "@/components/dashboard/OnboardingBanner";
import VideoSummary from "@/components/dashboard/VideoSummary";
import { TestEditCard } from "@/components/dashboard/TestEdit";
import PlanPicker from "@/components/dashboard/PlanPicker";
import MyPlanBadge from "@/components/dashboard/MyPlanBadge";
import { getActiveEvent } from "@/app/lib/heroEvents";

export const metadata = { title: { absolute: "Dashboard | AfterRender" } };

// "Welcome" on the first day after signing up, "Welcome back" after that
const signedUpToday = (createdAt) => Boolean(createdAt) && Date.now() - new Date(createdAt).getTime() < 24 * 60 * 60 * 1000;

export default async function DashboardPage() {
    // Live plan prices and offer (admin → Events) for the plan picker; never rejects (null = default prices)
    const [{ user }, event] = await Promise.all([requireSession(), getActiveEvent()]);
    const firstName = String(user.name || "").split(" ")[0];
    const greeting = signedUpToday(user.createdAt) ? "Welcome" : "Welcome back";
    const prices = event?.prices || null;
    const offer = event?.offer || null;

    return (
        <>
            <PageTitle
                title={
                    <span className="inline-flex items-center gap-2">
                        {firstName ? `${greeting}, ${firstName}` : greeting}
                        <MyPlanBadge size={22} />
                    </span>
                }
                description="Here's where your videos and plans stand."
            />
            <TestEditCard prices={prices} offer={offer} />
            <Suspense fallback={null}>
                <OnboardingBanner user={user} />
            </Suspense>
            {/* Nothing running: "Pick your plan" comes first. With a plan: the plan, then "My videos" */}
            <PlanPicker variant="start" prices={prices} offer={offer} />
            <PlanList />
            <VideoSummary />
            <PlanPicker variant="upgrade" prices={prices} offer={offer} />
        </>
    );
}
