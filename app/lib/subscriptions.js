// Subscription periods and states. Pure: shared by the customer dashboard, the admin panel,
// the daily cron job and the emails. All customer-facing dates are shown in US Eastern time,
// and billing periods are counted on the US Eastern calendar too.

export const TIME_ZONE = "America/New_York";
export const GRACE_DAYS = 3; // after the period ends, before it counts as expired
export const REMIND_DAYS = 3; // Monthly: reminder email this many days before the period ends
export const LONG_REMIND_DAYS = 7; // Quarterly / Semi-Annual: bigger invoice, earlier reminder
export const MAX_REMIND_DAYS = Math.max(REMIND_DAYS, LONG_REMIND_DAYS);
export const EXPIRING_SOON_DAYS = 7; // admin Renewals list window

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

export const addDays = (date, days) => new Date(new Date(date).getTime() + days * DAY_MS);

/* ---------- US Eastern calendar ---------- */

const ET_FORMAT = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
});

// Wall-clock parts of an instant in US Eastern time (month is 1–12)
export function easternParts(date) {
    const t = new Date(date).getTime();
    const p = Object.fromEntries(ET_FORMAT.formatToParts(new Date(t)).map(({ type, value }) => [type, Number(value)]));
    return { y: p.year, m: p.month, d: p.day, h: p.hour, mi: p.minute, s: p.second, ms: ((t % 1000) + 1000) % 1000 };
}

// The instant whose US Eastern wall clock reads these parts. A time skipped by the spring-forward
// change lands one hour later; an hour repeated in the fall resolves to its first occurrence.
function fromEastern({ y, m, d, h, mi, s, ms }) {
    const wall = Date.UTC(y, m - 1, d, h, mi, s, ms);
    const offsetAt = (t) => {
        const p = easternParts(t);
        return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s, p.ms) - t;
    };
    const first = wall - offsetAt(wall);
    const second = wall - offsetAt(first);
    if (first === second) return new Date(first);
    const matches = [first, second].filter((t) => wall - offsetAt(t) === t);
    // Repeated hour: both match, take the earlier one. Skipped hour: neither matches, take the later one.
    return new Date(matches.length ? Math.min(...matches) : Math.max(first, second));
}

const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

// Day of the month (1–31) of an instant, on the US Eastern calendar
export const anchorDayOf = (date) => easternParts(date).d;

// `months` calendar months later on the US Eastern calendar, same wall-clock time.
// Shorter months clamp to their last day (Jan 31 → Feb 28, or Feb 29 in a leap year).
// `anchorDay` is the subscription's billing day: when the start is a month-end that was clamped
// (Feb 28 for a 31st customer), the next date goes back to the anchor (Aug 31), so renewals never drift.
// It only ever moves the date later, never shortens a period.
export function addBillingMonths(date, months, anchorDay = null) {
    const p = easternParts(date);
    const total = p.m - 1 + months;
    const y = p.y + Math.floor(total / 12);
    const m = (((total % 12) + 12) % 12) + 1;
    const startIsMonthEnd = p.d === daysInMonth(p.y, p.m);
    const wanted = anchorDay && startIsMonthEnd && anchorDay > p.d ? anchorDay : p.d;
    return fromEastern({ ...p, y, m, d: Math.min(wanted, daysInMonth(y, m)) });
}

// The billing day for a subscription. Older subscriptions don't store one: their start date is the anchor.
export const billingAnchorDayOf = (sub) => sub.billingAnchorDay || anchorDayOf(sub.startedAt || sub.currentPeriodStart);

// The first period of a new subscription, paid at `paidAt`
export function firstPeriod(paidAt, months) {
    const start = new Date(paidAt);
    return { start, end: addBillingMonths(start, months || 1), anchorDay: anchorDayOf(start) };
}

// The next period when a renewal for `sub` is paid at `paidAt`.
// Paid early: the new period follows the current one (no days lost) and keeps the billing day.
// Paid late, or after a cancellation: it starts when paid, and that becomes the new billing day.
export function renewalPeriod(sub, paidAt, months) {
    const paid = new Date(paidAt);
    const currentEnd = new Date(sub.currentPeriodEnd);
    if (!sub.cancelledAt && currentEnd > paid) {
        const anchorDay = billingAnchorDayOf(sub);
        return { start: currentEnd, end: addBillingMonths(currentEnd, months || 1, anchorDay), anchorDay, early: true };
    }
    return { start: paid, end: addBillingMonths(paid, months || 1), anchorDay: anchorDayOf(paid), early: false };
}

/* ---------- Upcoming plan change ---------- */

// The plan the next renewal switches to, or null. Set by the admin; the current plan stays until then.
export const PLAN_FIELDS = ["planId", "planName", "periodId", "periodLabel", "months", "unitPrice"];

export const samePlan = (a, b) => Boolean(a && b) && a.planId === b.planId && a.periodId === b.periodId;

// Upcoming change for `item` (from the catalog): null when it's the plan the customer already has
export const pendingChangeFor = (sub, item, requestedAt = new Date()) =>
    samePlan(sub, item) ? null : { ...Object.fromEntries(PLAN_FIELDS.map((k) => [k, item[k]])), requestedAt };

// When the upcoming plan starts: the current period's end, or null when it has already ended
// (then it starts with the next renewal, whenever that's paid)
export const pendingChangeStartsAt = (sub, state) => (sub.pendingChange && (state.key === "active" || state.key === "cancel_scheduled") ? new Date(sub.currentPeriodEnd) : null);

/* ---------- Reminders ---------- */

// Monthly plans get a reminder 3 days before the end, Quarterly and Semi-Annual 7 days before
export const reminderDaysFor = (sub) => ((sub.months || 1) >= 3 ? LONG_REMIND_DAYS : REMIND_DAYS);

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
    const base = { msLeft, now };

    if (sub.cancelledAt) return { ...base, key: "cancelled", daysLeft: 0, endedAt: new Date(sub.cancelledAt) };
    if (msLeft > 0) return { ...base, key: sub.cancelAtPeriodEnd ? "cancel_scheduled" : "active", daysLeft, endsAt: end };
    if (sub.cancelAtPeriodEnd) return { ...base, key: "cancelled", daysLeft: 0, endedAt: end };

    const graceEndsAt = addDays(end, GRACE_DAYS);
    if (now < graceEndsAt) return { ...base, key: "renewal_due", daysLeft, endedAt: end, graceEndsAt };
    return { ...base, key: "expired", daysLeft, endedAt: end };
}

// A subscription the customer can still use: running, ending at period close, or in the renewal grace days
export const LIVE_PLAN_STATES = ["active", "cancel_scheduled", "renewal_due"];

// The customer's live subscription (the one running longest), or null. Only Subscription records count: unpaid orders,
// one-time packs and the $15 test edit never make a plan active.
export function activePlanOf(subscriptions = [], now = new Date()) {
    const live = (subscriptions || []).filter((s) => s && LIVE_PLAN_STATES.includes(subscriptionState(s, now).key));
    return live.sort((a, b) => new Date(b.currentPeriodEnd) - new Date(a.currentPeriodEnd))[0] || null;
}

// The active plan badge (customer dashboard and admin): shown while the customer has a live subscription
export const hasActivePlanBadge = (subscriptions = [], now = new Date()) => Boolean(activePlanOf(subscriptions, now));
// The badge's tooltip and accessible name: "Active plan · Standard" (the plan name without its " Plan" suffix)
export const planBadgeLabel = (planName) => {
    const name = String(planName || "").replace(/ Plan$/, "").trim();
    return name ? `Active plan · ${name}` : "Active plan";
};

// Reminder email due for this subscription now (not yet checked against the "already sent" record)
export const reminderDue = (sub, state) => state.key === "active" && state.msLeft <= reminderDaysFor(sub) * DAY_MS;

// "Dec 30, 2026" in US Eastern time
export const formatDay = (value) =>
    value ? new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: TIME_ZONE }) : "—";

// "Dec 30, 2026, 9:15 AM ET"
export const formatDayTime = (value) =>
    value
        ? `${new Date(value).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: TIME_ZONE })} ET`
        : "—";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// Whole calendar months, then days and hours, from `now` until `end` (end > now)
export function timeLeftParts(now, end) {
    const endMs = new Date(end).getTime();
    let months = 0;
    while (months < 600 && addBillingMonths(now, months + 1).getTime() <= endMs) months++;
    const rest = endMs - addBillingMonths(now, months).getTime();
    const days = Math.floor(rest / DAY_MS);
    const hours = Math.floor((rest - days * DAY_MS) / HOUR_MS);
    return { months, days, hours };
}

// "5 months 24 days left", "24 days left", "3 days 5 hours left", "5 hours left", "Ended 2 days ago".
// Hours only show in the last week, when they matter.
export function daysLeftText(state) {
    if (state.key === "cancelled") return "";
    if (state.msLeft > 0 && state.now) {
        const { months, days, hours } = timeLeftParts(state.now, state.endsAt || new Date(state.now.getTime() + state.msLeft));
        if (months) return `${plural(months, "month")}${days ? ` ${plural(days, "day")}` : ""} left`;
        if (days >= 7) return `${plural(days, "day")} left`;
        if (days) return `${plural(days, "day")}${hours ? ` ${plural(hours, "hour")}` : ""} left`;
        if (hours) return `${plural(hours, "hour")} left`;
        return "Less than an hour left";
    }
    // Older callers without msLeft: whole days
    if (state.msLeft === undefined && state.daysLeft > 0) return `${plural(state.daysLeft, "day")} left`;
    const ago = Math.floor(Math.abs(state.msLeft ?? state.daysLeft * DAY_MS) / DAY_MS);
    return ago ? `Ended ${plural(ago, "day")} ago` : "Ended today";
}

// Needs attention in the admin Renewals list (and the sidebar badge)
export const needsRenewalAttention = (state) =>
    state.key === "renewal_due" || state.key === "expired" || (state.key === "active" && state.daysLeft <= EXPIRING_SOON_DAYS);

/* ---------- Undo support (server) ---------- */

// Fields saved before a paid renewal changes a subscription, so marking the request unpaid can put them back
export const SNAPSHOT_FIELDS = [...PLAN_FIELDS, "currentPeriodStart", "currentPeriodEnd", "billingAnchorDay", "pendingChange", "cancelAtPeriodEnd", "cancelledAt"];

const plainValue = (v) => (v && typeof v.toObject === "function" ? v.toObject() : v);
export const subscriptionSnapshot = (sub) =>
    Object.fromEntries(SNAPSHOT_FIELDS.map((k) => [k, plainValue(typeof sub.get === "function" ? sub.get(k) : sub[k]) ?? null]));

// Comparable key for an upcoming change (null-safe), to tell whether it was edited after a renewal
export const pendingChangeKey = (p) => (p ? `${p.planId}|${p.periodId}|${new Date(p.requestedAt || 0).getTime()}` : "");
