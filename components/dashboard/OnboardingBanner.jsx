import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getOnboarding } from "@/app/lib/customer";
import { getClientAccess } from "@/app/lib/videos";

// Dashboard home: nudge to finish onboarding. Only for a client who can request videos (a plan or pack
// running): onboarding unlocks those requests, so before that it would promise nothing. Nothing once done.
export default async function OnboardingBanner({ user }) {
    const [onboarding, access] = await Promise.all([getOnboarding(user.id).catch(() => null), getClientAccess(user).catch(() => null)]);
    if (onboarding || !access?.canRequest) return null;
    return (
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5">
            <div>
                <p className="text-[14px] font-semibold text-amber-900">Finish onboarding to unlock your videos</p>
                <p className="mt-0.5 text-[13px] text-amber-900/80">A few quick questions about the videos you want and where your footage is.</p>
            </div>
            <Link
                href="/dashboard/edits"
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#1747A6] text-white text-[13px] font-semibold hover:bg-[#123C8F] transition-colors shrink-0"
            >
                Start onboarding
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
        </div>
    );
}
