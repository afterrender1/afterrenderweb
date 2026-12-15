import { NextResponse } from "next/server";
import { getCloudinaryUsage } from "@/app/lib/cloudinaryUsage";
import { getMediaSettings } from "@/app/lib/mediaSettings";
import { sendMail, teamInbox } from "@/app/lib/mailer";

export const dynamic = "force-dynamic";

const LEVEL_TEXT = {
    warning: "Cloudinary usage is above the first warning level.",
    high: "Cloudinary usage is high.",
    critical: "Cloudinary usage is critical. The account can be suspended when the plan's credits run out.",
};

// Daily usage check (scripts/cron-cloudinary-usage.js on Hostinger). Emails the team when usage is at
// or above the first warning threshold. Called with "Authorization: Bearer <CRON_SECRET>".
export async function GET(req) {
    const secret = process.env.CRON_SECRET;
    if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
        return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    try {
        const usage = await getCloudinaryUsage({ force: true });
        const { level, credits, thresholds, lastUpdated } = usage;
        const { protection } = await getMediaSettings({ fresh: true });
        let emailed = false;
        if (LEVEL_TEXT[level]) {
            const percent = credits.percent != null ? credits.percent.toFixed(1) : "?";
            const lines = [
                LEVEL_TEXT[level],
                `Credits used: ${credits.used} of ${credits.limit ?? "?"} (${percent}%). Warning levels: ${thresholds.join("%, ")}%.`,
                `Cloudinary last updated these numbers: ${lastUpdated || "unknown"}.`,
                protection
                    ? "Media protection mode is ON (videos don't load)."
                    : level === "critical"
                      ? "Consider turning on media protection mode: Admin > Dashboard > Cloudinary usage."
                      : "Media protection mode is off.",
            ];
            await sendMail({
                to: teamInbox(),
                subject: `Cloudinary usage ${level}: ${percent}% of credits used`,
                text: lines.join("\n"),
                html: lines.map((l) => `<p>${l}</p>`).join(""),
            });
            emailed = true;
        }
        return NextResponse.json({ success: true, level, percent: credits.percent, emailed });
    } catch (err) {
        console.error("GET /api/cron/cloudinary-usage:", err.message);
        return NextResponse.json({ success: false, error: "Usage check failed" }, { status: 502 });
    }
}
