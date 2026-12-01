// Subscription periods and states. Pure: shared by the customer dashboard, the admin panel,
// the daily cron job and the emails. All customer-facing dates are shown in US Eastern time.

export const TIME_ZONE = "America/New_York";
export const GRACE_DAYS = 3; // after the period ends, before it counts as expired
export const REMIND_DAYS = 3; // reminder email this many days before the period ends
export const EXPIRING_SOON_DAYS = 7; // admin Renewals list window

const DAY_MS = 24 * 60 * 60 * 1000;

// Calendar months, clamped to the last day (Jan 31 + 1 month = Feb 28/29)
export function addMonths(date, months) {
    const d = new Date(date);
    const day = d.getUTCDate();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + months);
    const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    d.setUTCDate(Math.min(day, lastDay));
    return d;
}

export const addDays = (date, days) => new Date(new Date(date).getTime() + days * DAY_MS);

export const STATE_META = {
    active: { label: "Active", tone: "green" },
    cancel_scheduled: { label: "Ends at period end", tone: "gray" },
    renewal_due: { label: "Renewal due", tone: "red" },
    expired: { label: "Expired", tone: "red" },
    cancelled: { label: "Cancelled", tone: "gray" },
};

// Where a subscription stands right now.
// active → (period ends) → renewal_due for GRACE_DAYS → expired. Cancelled ones stop there.
export function subscriptionState(sub, now = new Date()) {
    const end = new Date(sub.currentPeriodEnd);
    const msLeft = end.getTime() - now.getTime();
    const daysLeft = Math.ceil(msLeft / DAY_MS);

    if (sub.cancelledAt) return { key: "cancelled", daysLeft: 0, endedAt: new Date(sub.cancelledAt) };
    if (msLeft > 0) return { key: sub.cancelAtPeriodEnd ? "cancel_scheduled" : "active", daysLeft, endsAt: end };
    if (sub.cancelAtPeriodEnd) return { key: "cancelled", daysLeft: 0, endedAt: end };

    const graceEndsAt = addDays(end, GRACE_DAYS);
    if (now < graceEndsAt) return { key: "renewal_due", daysLeft, endedAt: end, graceEndsAt };
    return { key: "expired", daysLeft, endedAt: end };
}

// "Dec 30, 2026" in US Eastern time
export const formatDay = (value) =>
    value ? new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: TIME_ZONE }) : "—";

// "Dec 30, 2026, 9:15 AM ET"
export const formatDayTime = (value) =>
    value
        ? `${new Date(value).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: TIME_ZONE })} ET`
        : "—";

// "12 days left", "Ends today", "Ended 2 days ago"
export function daysLeftText(state) {
    if (state.key === "cancelled") return "";
    if (state.daysLeft > 1) return `${state.daysLeft} days left`;
    if (state.daysLeft === 1) return "1 day left";
    if (state.daysLeft === 0) return "Ends today";
    const ago = Math.abs(state.daysLeft);
    return `Ended ${ago} day${ago === 1 ? "" : "s"} ago`;
}

// Needs attention in the admin Renewals list (and the sidebar badge)
export const needsRenewalAttention = (state) =>
    state.key === "renewal_due" || state.key === "expired" || (state.key === "active" && state.daysLeft <= EXPIRING_SOON_DAYS);
