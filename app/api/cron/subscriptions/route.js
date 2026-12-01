import { NextResponse } from "next/server";
import dbConnect from "@/app/lib/db";
import Subscription from "@/app/models/Subscription";
import { syncBilling } from "@/app/lib/billing";
import { addDays, REMIND_DAYS, subscriptionState } from "@/app/lib/subscriptions";
import { buildAdminDigestEmail, buildEndedEmail, buildReminderEmail } from "@/app/lib/subscriptionEmails";
import { sendMail, teamInbox } from "@/app/lib/mailer";
import { appOrigin } from "@/app/lib/appUrl";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const sameMoment = (a, b) => Boolean(a && b) && new Date(a).getTime() === new Date(b).getTime();

// Daily (vercel.json). Sends each email once per billing period:
//  - customer: reminder REMIND_DAYS before the period ends, and "your plan ended" once it has ended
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
        const subs = await Subscription.find({ cancelledAt: null, cancelAtPeriodEnd: false, currentPeriodEnd: { $lte: addDays(now, REMIND_DAYS) } });

        const expiring = [];
        const ended = [];
        const failures = [];

        for (const sub of subs) {
            const state = subscriptionState(sub, now);
            try {
                if (state.key === "active" && !sameMoment(sub.reminderSentFor, sub.currentPeriodEnd)) {
                    const { subject, html, text } = buildReminderEmail(sub, origin);
                    await sendMail({ to: sub.email, subject, html, text });
                    sub.reminderSentFor = sub.currentPeriodEnd;
                    sub.events.push({ text: "Renewal reminder emailed" });
                    await sub.save();
                    expiring.push(sub);
                } else if ((state.key === "renewal_due" || state.key === "expired") && !sameMoment(sub.endedNoticeFor, sub.currentPeriodEnd)) {
                    const { subject, html, text } = buildEndedEmail(sub, origin);
                    await sendMail({ to: sub.email, subject, html, text });
                    sub.endedNoticeFor = sub.currentPeriodEnd;
                    sub.events.push({ text: "Plan-ended email sent" });
                    await sub.save();
                    ended.push(sub);
                }
            } catch (err) {
                console.error("Cron: email failed for subscription", String(sub._id), err);
                failures.push(String(sub._id));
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
