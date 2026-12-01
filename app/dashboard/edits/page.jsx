import { Suspense } from "react";
import { Clapperboard, Lock } from "lucide-react";
import { requireSession } from "@/app/lib/session";
import { getEditItems, getLatestOrder, getOnboarding } from "@/app/lib/customer";
import { formatDay } from "@/app/lib/subscriptions";
import { PageTitle, Panel, EmptyState } from "@/components/dashboard/ui";
import OnboardingForm from "@/components/dashboard/OnboardingForm";
import BriefCard from "@/components/dashboard/BriefCard";
import EditsTable from "@/components/dashboard/EditsTable";

export const metadata = { title: "Your edits" };

async function EditsContent({ user }) {
    const onboarding = await getOnboarding(user.id);

    if (!onboarding) {
        const order = await getLatestOrder(user.id, user.email).catch(() => null);
        return (
            <div className="space-y-4">
                <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5">
                    <Lock className="w-4 h-4 mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
                    <div>
                        <p className="text-[14px] font-semibold text-amber-900">Your edits unlock after onboarding</p>
                        <p className="mt-0.5 text-[13px] text-amber-900/80">Answer a few questions so your editor knows what to make. It takes about two minutes.</p>
                    </div>
                </div>
                <Panel title="Onboarding" description="Tell us what you need and where your footage is.">
                    <OnboardingForm defaultInstagram={order?.instagram || ""} />
                </Panel>
            </div>
        );
    }

    const items = await getEditItems(user.id);
    return (
        <div className="space-y-5">
            {items.length ? (
                <EditsTable items={items} />
            ) : (
                <EmptyState
                    icon={Clapperboard}
                    title="No edits yet"
                    text="Your editor has your brief. As each video is ready, it shows up here with its link and notes."
                />
            )}
            <BriefCard
                submitted={formatDay(onboarding.createdAt)}
                wantsShorts={onboarding.wantsShorts}
                wantsLongForm={onboarding.wantsLongForm}
                wantsShortsFromLong={onboarding.wantsShortsFromLong}
                driveLink={onboarding.driveLink}
                inspirationLink={onboarding.inspirationLink}
                colorTheme={onboarding.colorTheme}
                instagram={onboarding.instagram}
            />
        </div>
    );
}

const ContentSkeleton = () => (
    <div className="space-y-4" aria-hidden="true">
        <div className="h-16 rounded-xl bg-gray-200/60 animate-pulse" />
        <div className="h-96 rounded-xl bg-white border border-gray-200" />
    </div>
);

export default async function EditsPage() {
    const { user } = await requireSession();
    return (
        <>
            <PageTitle title="Your edits" description="Every video we edit for you, with its status and files." />
            <Suspense fallback={<ContentSkeleton />}>
                <EditsContent user={user} />
            </Suspense>
        </>
    );
}
