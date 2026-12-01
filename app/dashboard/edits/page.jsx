import { Suspense } from "react";
import { ArrowUpRight, Clapperboard, Lock } from "lucide-react";
import { requireSession } from "@/app/lib/session";
import { getEditItems, getLatestOrder, getOnboarding } from "@/app/lib/customer";
import { formatDay } from "@/app/lib/subscriptions";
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

const OpenLink = ({ href }) =>
    href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#1747A6] hover:underline whitespace-nowrap">
            Open
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
    ) : (
        <span className="text-gray-400">—</span>
    );

// Everything the team has shared: newest first
function EditsTable({ items }) {
    return (
        <>
            <div className="hidden md:block rounded-xl bg-white border border-gray-200 overflow-hidden">
                <table className="w-full text-[13.5px]">
                    <thead className="bg-gray-50 text-left text-[12px] text-gray-500">
                        <tr>
                            <th className="px-4 py-2.5 font-medium w-32">Date</th>
                            <th className="px-4 py-2.5 font-medium">Title</th>
                            <th className="px-4 py-2.5 font-medium">Notes</th>
                            <th className="px-4 py-2.5 font-medium w-20">Link</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {items.map((item) => (
                            <tr key={item._id} className="align-top">
                                <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{formatDay(item.createdAt)}</td>
                                <td className="px-4 py-3 font-semibold text-gray-950">{item.title}</td>
                                <td className="px-4 py-3 text-gray-700 whitespace-pre-line break-words">{item.note || <span className="text-gray-400">—</span>}</td>
                                <td className="px-4 py-3">
                                    <OpenLink href={item.link} />
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <ul className="md:hidden space-y-3">
                {items.map((item) => (
                    <li key={item._id} className="rounded-xl bg-white border border-gray-200 p-4">
                        <div className="flex items-start justify-between gap-3">
                            <p className="text-[14.5px] font-semibold text-gray-950 min-w-0 break-words">{item.title}</p>
                            <OpenLink href={item.link} />
                        </div>
                        <p className="mt-0.5 text-[12px] text-gray-500">{formatDay(item.createdAt)}</p>
                        {item.note && <p className="mt-2 text-[13px] text-gray-700 whitespace-pre-line break-words">{item.note}</p>}
                    </li>
                ))}
            </ul>
        </>
    );
}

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

    const submitted = formatDay(onboarding.createdAt);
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
