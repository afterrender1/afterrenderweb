import { getSession } from "@/app/lib/session";
import { getOnboarding } from "@/app/lib/customer";

// Pulsing light next to "Your edits" until the customer completes onboarding (streams in; renders nothing when done)
export default async function OnboardingDot() {
    const session = await getSession();
    if (!session) return null;
    const onboarding = await getOnboarding(session.user.id).catch(() => null);
    if (onboarding) return null;
    return (
        <span className="ml-auto relative flex size-2.5" title="Complete onboarding to unlock">
            <span aria-hidden="true" className="absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75 motion-safe:animate-ping" />
            <span aria-hidden="true" className="relative inline-flex size-2.5 rounded-full bg-amber-500 ring-2 ring-[#14171C]" />
            <span className="sr-only">(onboarding needed)</span>
        </span>
    );
}
