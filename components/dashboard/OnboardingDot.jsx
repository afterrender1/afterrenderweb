import { getSession } from "@/app/lib/session";
import { getOnboarding } from "@/app/lib/customer";
import { getClientAccess } from "@/app/lib/videos";

// Pulsing light next to "My videos" until the customer completes onboarding, once they can request videos
// (streams in; renders nothing when done or while there's no plan or pack to request from)
export default async function OnboardingDot() {
    const session = await getSession();
    if (!session) return null;
    const [onboarding, access] = await Promise.all([getOnboarding(session.user.id).catch(() => null), getClientAccess(session.user).catch(() => null)]);
    if (onboarding || !access?.canRequest) return null;
    return (
        <span className="ml-auto relative flex size-2.5" title="Complete onboarding to unlock">
            <span aria-hidden="true" className="absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75 motion-safe:animate-ping" />
            <span aria-hidden="true" className="relative inline-flex size-2.5 rounded-full bg-amber-500 ring-2 ring-[#14171C]" />
            <span className="sr-only">(onboarding needed)</span>
        </span>
    );
}
