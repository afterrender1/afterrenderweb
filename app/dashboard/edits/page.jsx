import { Suspense } from "react";
import { Clapperboard, Lock } from "lucide-react";
import { requireSession } from "@/app/lib/session";
import { getLatestOrder, getOnboarding } from "@/app/lib/customer";
import { PageTitle, Panel, EmptyState } from "@/components/dashboard/ui";
import OnboardingForm from "@/components/dashboard/OnboardingForm";

export const metadata = { title: "Your edits" };

const yesNo = (v) => (v ? "Yes" : "No");

const BriefRow = ({ label, children }) => (
    <div className="grid grid-cols-[150px_minmax(0,1fr)] sm:grid-cols-[220px_minmax(0,1fr)] gap-3 px-5 py-2.5 text-[13.5px]">
        <dt className="text-gray-500">{label}</dt>
        <dd className="text-gray-900 min-w-0 break-words">{children || <span className="text-gray-400">Not provided</span>}</dd>
    </div>
);

const LinkValue = ({ href }) =>
    href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className="text-[#1747A6] hover:underline break-all">
            {href}
        </a>
    ) : null;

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

    const submitted = new Date(onboarding.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
    return (
        <div className="space-y-5">
            <EmptyState
                icon={Clapperboard}
                title="No edits yet"
                text="Your editor has your brief. As each video is edited, it shows up here with its status, revisions and download links."
            />
            <Panel title="Your brief" description={`Submitted ${submitted}.`}>
                <dl className="py-2 divide-y divide-gray-100">
                    <BriefRow label="Short-form videos">{yesNo(onboarding.wantsShorts)}</BriefRow>
                    <BriefRow label="Long-form videos">{yesNo(onboarding.wantsLongForm)}</BriefRow>
                    <BriefRow label="Shorts from long-form">{yesNo(onboarding.wantsShortsFromLong)}</BriefRow>
                    <BriefRow label="Google Drive">
                        <LinkValue href={onboarding.driveLink} />
                    </BriefRow>
                    <BriefRow label="Inspiration video">
                        <LinkValue href={onboarding.inspirationLink} />
                    </BriefRow>
                    <BriefRow label="Color theme">{onboarding.colorTheme}</BriefRow>
                    <BriefRow label="Instagram">{onboarding.instagram ? `@${onboarding.instagram}` : ""}</BriefRow>
                </dl>
            </Panel>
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
