// Pure subscription period / state helpers (app/lib/subscriptions.js)
import { test } from "node:test";
import assert from "node:assert/strict";
import {
    addBillingMonths,
    anchorDayOf,
    billingAnchorDayOf,
    daysLeftText,
    easternParts,
    firstPeriod,
    pendingChangeFor,
    pendingChangeStartsAt,
    reminderDaysFor,
    reminderDue,
    renewalPeriod,
    subscriptionState,
    timeLeftParts,
} from "@/app/lib/subscriptions";

// "2026-02-28 10:00" on the US Eastern wall clock
const et = (d) => {
    const p = easternParts(d);
    const pad = (n) => String(n).padStart(2, "0");
    return `${p.y}-${pad(p.m)}-${pad(p.d)} ${pad(p.h)}:${pad(p.mi)}`;
};
const HOUR = 3600_000;
const DAY = 24 * HOUR;

test("monthly: shorter months clamp, the billing day comes back (no drift)", () => {
    const start = new Date("2026-01-31T10:00:00-05:00");
    const anchor = anchorDayOf(start);
    assert.equal(anchor, 31);
    const chain = [start];
    for (let i = 0; i < 6; i++) chain.push(addBillingMonths(chain.at(-1), 1, anchor));
    assert.deepEqual(chain.map(et), [
        "2026-01-31 10:00",
        "2026-02-28 10:00",
        "2026-03-31 10:00",
        "2026-04-30 10:00",
        "2026-05-31 10:00",
        "2026-06-30 10:00",
        "2026-07-31 10:00",
    ]);
});

test("without the anchor the old behaviour drifts (what the fix prevents)", () => {
    const feb = addBillingMonths(new Date("2026-01-31T10:00:00-05:00"), 1);
    assert.equal(et(addBillingMonths(feb, 1)), "2026-03-28 10:00");
});

test("semi-annual across a leap year: Aug 31 → Feb 29 → Aug 31", () => {
    const start = new Date("2027-08-31T09:00:00-04:00");
    const a = anchorDayOf(start);
    const feb = addBillingMonths(start, 6, a);
    assert.equal(et(feb), "2028-02-29 09:00");
    assert.equal(et(addBillingMonths(feb, 6, a)), "2028-08-31 09:00");
});

test("semi-annual in a non-leap year clamps to Feb 28", () => {
    assert.equal(et(addBillingMonths(new Date("2026-08-31T09:00:00-04:00"), 6, 31)), "2027-02-28 09:00");
});

test("quarterly: Nov 30 → Feb 28 → May 30 (anchor 30, not 31)", () => {
    const start = new Date("2026-11-30T08:51:00-05:00");
    const a = anchorDayOf(start);
    const feb = addBillingMonths(start, 3, a);
    assert.equal(et(feb), "2027-02-28 08:51");
    assert.equal(et(addBillingMonths(feb, 3, a)), "2027-05-30 08:51");
});

test("the anchor never shortens a period (start not at a month end keeps its day)", () => {
    // Extended to the 22nd: anchor 15 must not pull the next end back to the 15th
    assert.equal(et(addBillingMonths(new Date("2026-03-22T10:00:00-04:00"), 1, 15)), "2026-04-22 10:00");
    // Feb 28 with an earlier anchor stays on the 28th
    assert.equal(et(addBillingMonths(new Date("2026-02-28T10:00:00-05:00"), 1, 15)), "2026-03-28 10:00");
});

test("Eastern calendar: late-evening payments keep their Eastern date and wall-clock time across DST", () => {
    // 10 PM ET on Jan 30 is already Jan 31 in UTC; the period must end Feb 28 (ET), not Feb 27
    assert.equal(et(addBillingMonths(new Date("2026-01-30T22:00:00-05:00"), 1)), "2026-02-28 22:00");
    // EST → EDT: same wall-clock time
    assert.equal(et(addBillingMonths(new Date("2026-11-30T08:51:00-05:00"), 6)), "2027-05-30 08:51");
    // Year rollover
    assert.equal(et(addBillingMonths(new Date("2026-12-15T12:00:00-05:00"), 3)), "2027-03-15 12:00");
});

test("first period starts at payment and stores the billing day", () => {
    const paid = new Date("2026-05-31T15:00:00-04:00");
    const p = firstPeriod(paid, 3);
    assert.equal(p.anchorDay, 31);
    assert.equal(et(p.end), "2026-08-31 15:00");
});

test("early renewal continues from the current end and keeps the billing day", () => {
    const sub = { startedAt: new Date("2026-01-31T10:00:00-05:00"), currentPeriodStart: new Date("2026-01-31T10:00:00-05:00"), currentPeriodEnd: new Date("2026-02-28T10:00:00-05:00"), billingAnchorDay: 31 };
    const p = renewalPeriod(sub, new Date("2026-02-20T10:00:00-05:00"), 1);
    assert.equal(p.early, true);
    assert.equal(et(p.start), "2026-02-28 10:00");
    assert.equal(et(p.end), "2026-03-31 10:00");
    assert.equal(p.anchorDay, 31);
});

test("late renewal starts when paid and resets the billing day", () => {
    const sub = { startedAt: new Date("2026-01-31T10:00:00-05:00"), currentPeriodEnd: new Date("2026-02-28T10:00:00-05:00"), billingAnchorDay: 31 };
    const paid = new Date("2026-03-04T11:30:00-05:00");
    const p = renewalPeriod(sub, paid, 1);
    assert.equal(p.early, false);
    assert.equal(p.start.getTime(), paid.getTime());
    assert.equal(et(p.end), "2026-04-04 11:30");
    assert.equal(p.anchorDay, 4);
});

test("renewal after an immediate cancellation starts when paid", () => {
    const sub = { startedAt: new Date("2026-01-10T10:00:00-05:00"), currentPeriodEnd: new Date("2026-04-10T10:00:00-04:00"), cancelledAt: new Date("2026-03-01T10:00:00-05:00") };
    const paid = new Date("2026-03-05T10:00:00-05:00");
    const p = renewalPeriod(sub, paid, 1);
    assert.equal(p.early, false);
    assert.equal(p.start.getTime(), paid.getTime());
});

test("older subscriptions without a stored billing day use their start date", () => {
    assert.equal(billingAnchorDayOf({ startedAt: new Date("2026-08-31T10:00:00-04:00"), currentPeriodStart: new Date("2027-02-28T10:00:00-05:00") }), 31);
    // Stored value wins
    assert.equal(billingAnchorDayOf({ billingAnchorDay: 4, startedAt: new Date("2026-08-31T10:00:00-04:00") }), 4);
});

test("time left: months, days and hours", () => {
    const now = new Date("2026-12-07T09:00:00-05:00");
    assert.deepEqual(timeLeftParts(now, new Date("2027-06-01T09:00:00-04:00")), { months: 5, days: 25, hours: 0 });
    const text = (end) => daysLeftText(subscriptionState({ currentPeriodEnd: end }, now));
    assert.equal(text(new Date("2027-06-01T09:00:00-04:00")), "5 months 25 days left");
    assert.equal(text(new Date("2027-01-07T09:00:00-05:00")), "1 month left");
    assert.equal(text(new Date(now.getTime() + 24 * DAY)), "24 days left");
    assert.equal(text(new Date(now.getTime() + 3 * DAY + 5 * HOUR)), "3 days 5 hours left");
    assert.equal(text(new Date(now.getTime() + 1 * DAY)), "1 day left");
    assert.equal(text(new Date(now.getTime() + 5 * HOUR + 10 * 60_000)), "5 hours left");
    assert.equal(text(new Date(now.getTime() + 20 * 60_000)), "Less than an hour left");
});

test("time left after the end, and for cancelled plans", () => {
    const now = new Date("2026-12-07T09:00:00-05:00");
    const ended = (msAgo) => daysLeftText(subscriptionState({ currentPeriodEnd: new Date(now.getTime() - msAgo) }, now));
    assert.equal(ended(2 * HOUR), "Ended today");
    assert.equal(ended(2 * DAY + HOUR), "Ended 2 days ago");
    assert.equal(ended(10 * DAY), "Ended 10 days ago");
    assert.equal(daysLeftText(subscriptionState({ currentPeriodEnd: now, cancelledAt: now }, now)), "");
});

test("states: active → renewal due (3-day grace) → expired; cancellations", () => {
    const now = new Date("2026-12-07T09:00:00-05:00");
    const at = (ms, extra = {}) => subscriptionState({ currentPeriodEnd: new Date(now.getTime() + ms), ...extra }, now).key;
    assert.equal(at(DAY), "active");
    assert.equal(at(DAY, { cancelAtPeriodEnd: true }), "cancel_scheduled");
    assert.equal(at(-DAY), "renewal_due");
    assert.equal(at(-4 * DAY), "expired");
    assert.equal(at(-DAY, { cancelAtPeriodEnd: true }), "cancelled");
    assert.equal(at(DAY, { cancelledAt: now }), "cancelled");
});

test("reminders: 3 days for Monthly, 7 days for Quarterly and Semi-Annual", () => {
    assert.equal(reminderDaysFor({ months: 1 }), 3);
    assert.equal(reminderDaysFor({ months: 3 }), 7);
    assert.equal(reminderDaysFor({ months: 6 }), 7);
    assert.equal(reminderDaysFor({}), 3);
    const now = new Date("2026-12-07T09:00:00-05:00");
    const due = (months, daysLeft) => {
        const sub = { months, currentPeriodEnd: new Date(now.getTime() + daysLeft * DAY) };
        return reminderDue(sub, subscriptionState(sub, now));
    };
    assert.equal(due(1, 5), false);
    assert.equal(due(1, 3), true);
    assert.equal(due(3, 7), true);
    assert.equal(due(6, 6.5), true);
    assert.equal(due(6, 8), false);
    assert.equal(due(6, -1), false); // ended: the "plan ended" email handles it
});

test("upcoming plan: same plan is no change; start date is the current end while active", () => {
    const sub = { planId: "ultra", periodId: "monthly", currentPeriodEnd: new Date("2026-12-31T08:51:00-05:00") };
    assert.equal(pendingChangeFor(sub, { planId: "ultra", periodId: "monthly" }), null);
    const pending = pendingChangeFor(sub, { planId: "ultra", planName: "Ultra Plan", periodId: "semiAnnual", periodLabel: "Semi-Annual", months: 6, unitPrice: 1399 });
    assert.equal(pending.periodId, "semiAnnual");
    assert.equal(pending.months, 6);
    const now = new Date("2026-12-07T09:00:00-05:00");
    const withPending = { ...sub, pendingChange: pending };
    assert.equal(pendingChangeStartsAt(withPending, subscriptionState(withPending, now)).getTime(), sub.currentPeriodEnd.getTime());
    const later = new Date("2027-01-10T09:00:00-05:00");
    assert.equal(pendingChangeStartsAt(withPending, subscriptionState(withPending, later)), null);
});

test("DST edges: a skipped hour moves forward, a repeated hour takes its first occurrence", () => {
    // 2026-03-08 02:30 doesn't exist in New York (clocks jump 2:00 → 3:00)
    assert.equal(et(addBillingMonths(new Date("2026-02-08T02:30:00-05:00"), 1)), "2026-03-08 03:30");
    // 2026-11-01 01:30 happens twice; the first (EDT, -04:00) is used
    const end = addBillingMonths(new Date("2026-10-01T01:30:00-04:00"), 1);
    assert.equal(end.toISOString(), "2026-11-01T05:30:00.000Z");
});
