import { NextResponse } from "next/server";
import dbConnect from "@/app/lib/db";
import Subscription from "@/app/models/Subscription";
import { syncBilling } from "@/app/lib/billing";
import { addDays, MAX_REMIND_DAYS, reminderDue, subscriptionState } from "@/app/lib/subscriptions";
import { buildAdminDigestEmail, buildEndedEmail, buildReminderEmail } from "@/app/lib/subscriptionEmails";
import { sendMail, teamInbox } from "@/app/lib/mailer";
import { appOrigin } from "@/app/lib/appUrl";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Marks an email as sent for this period before sending it, in one atomic update, so two runs at once
// (or a retry) can't both send it. Returns false if it was already claimed.
async function claim(sub, field) {
    const res = await Subscription.updateOne({ _id: sub._id, currentPeriodEnd: sub.currentPeriodEnd, [field]: { $ne: sub.currentPeriodEnd } }, { $set: { [field]: sub.currentPeriodEnd } });
    return res.modifiedCount === 1;
}

// Sending failed: release the claim so tomorrow's run tries again (only if nothing else changed it)
const release = (sub, field, previous) => Subscription.updateOne({ _id: sub._id, [field]: sub.currentPeriodEnd }, { $set: { [field]: previous ?? null } });

// Daily (vercel.json). Sends each email once per billing period:
//  - customer: reminder before the period ends (Monthly 3 days, Quarterly / Semi-Annual 7 days),
//    and "your plan ended" once it has ended
//  - team: one summary email with both lists
// Vercel calls it with "Authorization: Bearer <CRON_SECRET>".
export async function GET(req) {
    const secret = process.env.CRON_SECRET;
    if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
        return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    try {
        await dbConnect();
        await syncBilling();
        const now = new Date();
        const origin = appOrigin();
        const subs = await Subscription.find({ cancelledAt: null, cancelAtPeriodEnd: false, currentPeriodEnd: { $lte: addDays(now, MAX_REMIND_DAYS) } });

        const expiring = [];
        const ended = [];
        const failures = [];

        for (const sub of subs) {
            const state = subscriptionState(sub, now);
            const kind = reminderDue(sub, state) ? "reminder" : state.key === "renewal_due" || state.key === "expired" ? "ended" : null;
            if (!kind) continue;
            const field = kind === "reminder" ? "reminderSentFor" : "endedNoticeFor";
            const previous = sub[field];
            try {
                if (!(await claim(sub, field))) continue;
            } catch (err) {
                console.error("Cron: couldn't record the email for subscription", String(sub._id), err);
                failures.push(String(sub._id));
                continue;
            }
            try {
                const { subject, html, text } = kind === "reminder" ? buildReminderEmail(sub, origin) : buildEndedEmail(sub, origin);
                await sendMail({ to: sub.email, subject, html, text });
                await Subscription.updateOne({ _id: sub._id }, { $push: { events: { at: new Date(), text: kind === "reminder" ? "Renewal reminder emailed" : "Plan-ended email sent" } } });
                (kind === "reminder" ? expiring : ended).push(sub);
            } catch (err) {
                console.error("Cron: email failed for subscription", String(sub._id), err);
                failures.push(String(sub._id));
                await release(sub, field, previous).catch((e) => console.error("Cron: couldn't release the email claim:", e));
            }
        }

        if (expiring.length || ended.length) {
            try {
                const { subject, html, text } = buildAdminDigestEmail({ expiring, ended }, origin);
                await sendMail({ to: teamInbox(), subject, html, text, fromName: "AfterRender Renewals" });
            } catch (err) {
                console.error("Cron: admin summary email failed:", err);
            }
        }

        return NextResponse.json({ success: true, reminders: expiring.length, ended: ended.length, failures });
    } catch (err) {
        console.error("Error in GET /api/cron/subscriptions:", err);
        return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
}
