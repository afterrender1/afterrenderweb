"use client";
import { Clapperboard, Lock } from "lucide-react";
import { formatDay } from "@/app/lib/subscriptions";
import { Panel, EmptyState } from "./ui";
import OnboardingForm from "./OnboardingForm";
import BriefCard from "./BriefCard";
import EditsTable from "./EditsTable";
import { useEditsData } from "./swr";

const Skeleton = () => (
    <div className="space-y-4" aria-hidden="true">
        <div className="h-16 rounded-xl bg-gray-200/60 animate-pulse" />
        <div className="h-96 rounded-xl bg-white border border-gray-200" />
    </div>
);

// "Your edits" page content, served from the SWR cache: the onboarding form until it's done, then edits + brief
export default function EditsView() {
    const { data, error, isLoading, mutate } = useEditsData();

    if (isLoading && !data) return <Skeleton />;
    if (error && !data) {
        return (
            <div className="rounded-xl bg-white border border-gray-200 p-6 text-[14px] text-gray-600">
                We couldn&apos;t load your edits.{" "}
                <button type="button" onClick={() => mutate()} className="font-semibold text-[#1747A6] hover:underline cursor-pointer">
                    Try again
                </button>
            </div>
        );
    }

    const { onboarding, items = [], defaultInstagram = "" } = data || {};

    if (!onboarding) {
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
                    <OnboardingForm defaultInstagram={defaultInstagram} />
                </Panel>
            </div>
        );
    }

    return (
        <div className="space-y-5">
            {items.length ? (
                <EditsTable items={items} />
            ) : (
                <EmptyState icon={Clapperboard} title="No edits yet" text="Your editor has your brief. As each video is ready, it shows up here with its link and notes." />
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
