// Subscription lifecycle emails: reminder, ended, renewed (customer) and the daily summary / renewal
// request (team). Pure: built here, sent by the cron job and the API routes.
import { formatUsd } from "@/app/lib/checkout";
import { escapeHtml, emailButton, emailLayout, emailParagraphs } from "@/app/lib/accountEmails";
import { formatDay } from "@/app/lib/subscriptions";

const firstName = (name) => String(name || "").split(" ")[0] || "there";
const signOff = '<p style="margin:18px 0 0;font-size:15px;line-height:1.6;color:#1f2937">Best regards,<br>The AfterRender Team</p>';

const details = (rows) => `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 0;border-top:1px solid #ececea">
        ${rows
            .map(
                ([k, v]) => `<tr>
          <td style="padding:8px 0 0;font-size:13px;color:#6b7280">${escapeHtml(k)}</td>
          <td style="padding:8px 0 0;font-size:13px;color:#111827;text-align:right">${escapeHtml(v)}</td>
        </tr>`
            )
            .join("")}
      </table>`;

const planRows = (sub) => [
    ["Plan", sub.planName],
    ["Billing", sub.periodLabel],
];

export function buildReminderEmail(sub, dashboardUrl) {
    const end = formatDay(sub.currentPeriodEnd);
    const message = `Hi ${firstName(sub.customerName)},\n\nA quick heads-up: your AfterRender ${sub.planName} renews on ${end}. To keep your editor working without a break, you can request your renewal from your dashboard and we'll send the invoice for the next period.`;
    const html = emailLayout(
        "Your plan renews soon",
        `${emailParagraphs(message)}${emailButton(`${dashboardUrl}/dashboard/subscriptions`, "Go to your dashboard")}${details([...planRows(sub), ["Renews on", end]])}${signOff}`
    );
    const text = `${message}\n\nYour dashboard: ${dashboardUrl}/dashboard/subscriptions\n\nPlan: ${sub.planName}\nRenews on: ${end}\n\nBest regards,\nThe AfterRender Team`;
    return { subject: `Your AfterRender plan renews on ${end}`, html, text };
}

export function buildEndedEmail(sub, dashboardUrl) {
    const end = formatDay(sub.currentPeriodEnd);
    const message = `Hi ${firstName(sub.customerName)},\n\nYour AfterRender ${sub.planName} ended on ${end}. Your dashboard and past edits are still available. To pick up where we left off, request a renewal and we'll send the invoice for the next period.`;
    const html = emailLayout(
        "Your plan has ended",
        `${emailParagraphs(message)}${emailButton(`${dashboardUrl}/dashboard/subscriptions`, "Renew your plan")}${details([...planRows(sub), ["Ended on", end]])}${signOff}`
    );
    const text = `${message}\n\nRenew from your dashboard: ${dashboardUrl}/dashboard/subscriptions\n\nPlan: ${sub.planName}\nEnded on: ${end}\n\nBest regards,\nThe AfterRender Team`;
    return { subject: `Your AfterRender ${sub.planName} has ended`, html, text };
}

export function buildRenewedEmail(sub, request, dashboardUrl) {
    const end = formatDay(sub.currentPeriodEnd);
    const message = `Hi ${firstName(sub.customerName)},\n\nThanks for renewing. Your AfterRender ${sub.planName} is active again and your editor is ready for your next videos.`;
    const rows = [...planRows(sub), ["Active until", end], ["Invoice", request.invoiceNumber || "—"], ["Invoice total", formatUsd(request.total)]];
    const html = emailLayout("Your plan is renewed", `${emailParagraphs(message)}${emailButton(`${dashboardUrl}/dashboard`, "Open your dashboard")}${details(rows)}${signOff}`);
    const text = `${message}\n\n${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nYour dashboard: ${dashboardUrl}/dashboard\n\nBest regards,\nThe AfterRender Team`;
    return { subject: `Your AfterRender ${sub.planName} is renewed`, html, text };
}

// Daily summary for the team: plans ending in the next few days and plans that just ended
export function buildAdminDigestEmail({ expiring, ended }, adminUrl) {
    const line = (s) => `${s.customerName || s.email} (${s.email}): ${s.planName}, ${formatDay(s.currentPeriodEnd)}`;
    const section = (title, list) =>
        list.length
            ? `<h2 style="margin:16px 0 6px;font-size:14px;color:#111827">${escapeHtml(title)}</h2><ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.7;color:#374151">${list
                  .map((s) => `<li>${escapeHtml(line(s))}</li>`)
                  .join("")}</ul>`
            : "";
    const html = emailLayout(
        "Renewals",
        `<p style="margin:0;font-size:15px;color:#1f2937">Today's renewal summary.</p>${section("Renewing in the next few days", expiring)}${section("Ended today", ended)}${emailButton(
            `${adminUrl}/admin/renewals`,
            "Open renewals"
        )}`
    );
    const text = [
        "Today's renewal summary.",
        ...(expiring.length ? ["", "Renewing in the next few days:", ...expiring.map((s) => `- ${line(s)}`)] : []),
        ...(ended.length ? ["", "Ended today:", ...ended.map((s) => `- ${line(s)}`)] : []),
        "",
        `Renewals: ${adminUrl}/admin/renewals`,
    ].join("\n");
    return { subject: `Renewals: ${expiring.length} renewing soon, ${ended.length} ended`, html, text };
}

// A customer asked to renew from their dashboard
export function buildRenewalRequestEmail(request, adminUrl) {
    const name = `${request.firstName} ${request.lastName}`.trim();
    const rows = [
        ["Customer", `${name} (${request.email})`],
        ["Plan", `${request.itemName} · ${request.periodLabel}`],
        ["Invoice", request.invoiceNumber || "—"],
        ["Total", formatUsd(request.total)],
    ];
    const html = emailLayout(
        "Renewal request",
        `<p style="margin:0;font-size:15px;color:#1f2937">${escapeHtml(name)} asked to renew from their dashboard. Send them the invoice from Payment requests.</p>${details(rows)}${emailButton(
            `${adminUrl}/admin/payment-requests`,
            "Open payment requests"
        )}`
    );
    const text = `${name} asked to renew from their dashboard.\n\n${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nPayment requests: ${adminUrl}/admin/payment-requests`;
    return { subject: `Renewal request: ${request.itemName} (${request.periodLabel}) from ${name}`, html, text };
}
