import Image from "next/image";
import { activePlanOf, planBadgeLabel } from "@/app/lib/subscriptions";

// The blue star badge shown next to a customer's name while they have an active plan (customer dashboard and
// admin only; never on editor views). Decorative image with an accessible name and a hover tooltip.
export default function PlanBadge({ planName = "", size = 16, className = "" }) {
    const label = planBadgeLabel(planName);
    return (
        <span role="img" aria-label={label} title={label} className={`inline-flex shrink-0 align-middle leading-none ${className}`} style={{ width: size, height: size }}>
            <Image src="/icons/plan-badge.png" alt="" aria-hidden="true" width={size} height={size} unoptimized className="size-full select-none" draggable={false} />
        </span>
    );
}

// The badge for a customer's subscriptions, or nothing when none is live (one rule: activePlanOf)
export function ActivePlanBadge({ subscriptions, now, size, className }) {
    const plan = activePlanOf(subscriptions, now || new Date());
    return plan ? <PlanBadge planName={plan.planName} size={size} className={className} /> : null;
}
