import { NextResponse } from "next/server";
import { createTransport, mailLogMode } from "@/app/lib/mailer";
import { getActiveEvent } from "@/app/lib/heroEvents";
import { formatUsd, resolveCheckoutItem, validateCustomer } from "@/app/lib/checkout";
import { SITE_URL } from "@/app/lib/seo";
import { getCustomerSession } from "@/app/lib/auth";
import { getCheckoutAccount, findCheckoutConflict, pendingOrderConflict } from "@/app/lib/checkoutAccount";
import { applyTestCredit } from "@/app/lib/testEdit";
import { ADS_SOURCE, creditLabel } from "@/app/lib/adsPlans";
import { CHECKOUT_KEY_RE, clientIp, ipRateLimiter } from "@/app/lib/rateLimit";

export const dynamic = "force-dynamic";

const escapeHtml = (value) =>
    String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

const oneLine = (value) => String(value ?? "").replace(/[\r\n]+/g, " ");

// Light abuse guard: a few checkouts per IP per window (per server instance)
const rateLimited = ipRateLimiter({ windowMs: 10 * 60 * 1000, max: 5 });

const priceLines = (item) => {
    // $15 test edit credit (first plan or package after an approved test edit)
    const credit = item.credit ? [[item.creditLabel || "Test edit credit", `−${formatUsd(item.credit)}`]] : [];
    if (item.type === "package") {
        return [["Price", `${formatUsd(item.total + (item.credit || 0))} (one-time)`], ...credit, ...(item.credit ? [["Amount due", formatUsd(item.total)]] : [])];
    }
    const lines = [];
    if (item.discountPercent) lines.push(["Regular price", `${formatUsd(item.basePrice)}/mo`]);
    if (item.discountPercent) lines.push(["Discount", `${item.discountPercent}% off`]);
    lines.push(["Monthly price", `${formatUsd(item.unitPrice)}/mo`]);
    lines.push(...credit);
    lines.push([
        "Amount due",
        `${formatUsd(item.total)}${item.months > 1 ? ` (${formatUsd(item.unitPrice)} × ${item.months} months${item.credit ? `, less ${formatUsd(item.credit)} credit` : ""})` : ""}`,
    ]);
    return lines;
};

function buildEmail(customer, item, createdAt) {
    const fullName = `${customer.firstName} ${customer.lastName}`;
    const instagramUrl = customer.instagram ? `https://www.instagram.com/${customer.instagram}/` : "";
    const when = createdAt.toLocaleString("en-US", {
        dateStyle: "full",
        timeStyle: "short",
        timeZone: "America/New_York",
    });

    const customerRows = [
        ["Name", escapeHtml(fullName)],
        ["Email", `<a href="mailto:${escapeHtml(customer.email)}" style="color:#2563eb">${escapeHtml(customer.email)}</a>`],
        ["Phone", `<a href="tel:${escapeHtml(customer.phone.replace(/[^\d+]/g, ""))}" style="color:#2563eb">${escapeHtml(customer.phone)}</a>`],
        [
            "Instagram",
            customer.instagram
                ? `<a href="${escapeHtml(instagramUrl)}" style="color:#2563eb">@${escapeHtml(customer.instagram)}</a>`
                : '<span style="color:#9ca3af">Not provided</span>',
        ],
    ];
    const orderRows = [
        ["Plan", escapeHtml(item.name)],
        ["Type", `${item.type === "subscription" ? "Subscription" : item.source === ADS_SOURCE ? "Video pack" : "On Demand package"}${item.source === ADS_SOURCE ? " (ads page)" : ""}`],
        ["Billing", escapeHtml(item.type === "subscription" ? `${item.periodLabel} · ${item.billingCycle}` : item.billingCycle)],
        ...priceLines(item).map(([k, v]) => [k, escapeHtml(v)]),
    ];

    const rows = (list) =>
        list
            .map(
                ([k, v]) => `<tr>
            <td style="padding:8px 0;color:#6b7280;font-size:13px;width:140px;vertical-align:top">${k}</td>
            <td style="padding:8px 0;color:#111827;font-size:14px;font-weight:500">${v}</td>
          </tr>`
            )
            .join("");

    const html = `
<div style="background:#f5f5f4;padding:24px 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e7e5e4;border-radius:12px;overflow:hidden">
    <div style="padding:20px 24px;border-bottom:1px solid #e7e5e4">
      <p style="margin:0;font-size:12px;color:#6b7280;letter-spacing:.04em;text-transform:uppercase">New payment request</p>
      <h1 style="margin:6px 0 0;font-size:20px;color:#111827">${escapeHtml(fullName)} chose ${escapeHtml(item.name)}</h1>
      <p style="margin:6px 0 0;font-size:13px;color:#6b7280">${escapeHtml(when)} (ET)</p>
    </div>
    <div style="padding:16px 24px;background:#f0f9ff;border-bottom:1px solid #e0f2fe">
      <p style="margin:0;font-size:13px;color:#075985">Amount due</p>
      <p style="margin:2px 0 0;font-size:26px;font-weight:700;color:#0c4a6e">${escapeHtml(formatUsd(item.total))}
        <span style="font-size:13px;font-weight:500;color:#0369a1">${escapeHtml(item.billingCycle)}</span></p>
    </div>
    <div style="padding:8px 24px 4px">
      <h2 style="margin:12px 0 4px;font-size:14px;color:#111827">Customer</h2>
      <table style="width:100%;border-collapse:collapse">${rows(customerRows)}</table>
      <h2 style="margin:16px 0 4px;font-size:14px;color:#111827">Order</h2>
      <table style="width:100%;border-collapse:collapse">${rows(orderRows)}</table>
    </div>
    <div style="padding:16px 24px 24px">
      <p style="margin:0 0 14px;font-size:13px;color:#374151">Next step: open the request in the admin panel and click <strong>Send payment link</strong>. Reply to this email to write to the customer directly.</p>
      <a href="${SITE_URL}/admin/payment-requests" style="display:inline-block;background:#1c1917;color:#fafaf9;text-decoration:none;font-size:13px;font-weight:600;padding:10px 16px;border-radius:8px">Open payment requests</a>
    </div>
  </div>
</div>`;

    const text = [
        `New payment request — ${when} (ET)`,
        "",
        "CUSTOMER",
        `Name: ${fullName}`,
        `Email: ${customer.email}`,
        `Phone: ${customer.phone}`,
        `Instagram: ${customer.instagram ? `@${customer.instagram}` : "Not provided"}`,
        "",
        "ORDER",
        `Plan: ${item.name}`,
        `Billing: ${item.type === "subscription" ? `${item.periodLabel} · ${item.billingCycle}` : item.billingCycle}`,
        ...priceLines(item).map(([k, v]) => `${k}: ${v}`),
        "",
        `Send the payment link to ${customer.email}.`,
        `Payment requests: ${SITE_URL}/admin/payment-requests`,
    ].join("\n");

    const period = item.type === "subscription" ? ` (${item.periodLabel})` : "";
    return {
        subject: oneLine(`New payment request: ${item.name}${period} — ${fullName}`),
        html,
        text,
    };
}

const fail = (status, error, extra) => NextResponse.json({ success: false, error, ...extra }, { status });
// Something we need is down: never place (or pretend to place) an order without it
const unavailable = () => fail(503, "We couldn't place your order right now. Please try again in a moment.");

export async function POST(req) {
    let body;
    try {
        body = await req.json();
    } catch {
        return fail(400, "Invalid request");
    }

    // Signed-in customer: name, email and phone always come from their account, whatever the browser sent.
    // If the account can't be loaded, stop: continuing as a guest would let the browser choose the email.
    let account = null;
    try {
        const session = await getCustomerSession(req.headers);
        if (session) account = await getCheckoutAccount(session);
    } catch (err) {
        console.error("Checkout: failed to load the signed-in account:", err);
        return unavailable();
    }

    // Bot checks: the hidden field was filled, or the form went out faster than a person can fill it.
    // A person who somehow trips one gets an error to retry, never a fake success (that used to lose real orders).
    const tooFast = !account && typeof body?.elapsed === "number" && body.elapsed < 1000;
    if (body?.ar_check || tooFast) {
        return fail(400, "We couldn't place your order. Please refresh the page and try again.");
    }

    if (rateLimited(clientIp(req))) return fail(429, "Too many requests. Please try again in a few minutes.");

    const input = account
        ? { ...body, firstName: account.firstName || body.firstName, lastName: account.lastName || body.lastName, email: account.email, phone: account.phone || body.phone }
        : body;
    const { data: customer, errors } = validateCustomer(input);
    if (Object.keys(errors).length) return fail(400, "Please check the highlighted fields.", { errors });

    // Price is always recalculated here from the live event, never taken from the browser
    const event = await getActiveEvent();
    const item = resolveCheckoutItem(
        { plan: String(body?.plan ?? ""), period: String(body?.period ?? "") },
        { prices: event?.prices, discountPercent: event?.offer?.discountPercent }
    );
    if (!item) return fail(400, "This plan is no longer available.");

    const checkoutKey = CHECKOUT_KEY_RE.test(String(body?.checkoutKey ?? "")) ? String(body.checkoutKey) : null;
    // What is charged: the item, less the test edit credit when the signed-in client has one (set below)
    let charged = item;
    const success = () => NextResponse.json({ success: true, item: charged, firstName: customer.firstName, email: customer.email });

    let PaymentRequest, nextInvoiceNumber, isDuplicateKey, INDEX_NAMES;
    try {
        const { default: dbConnect } = await import("@/app/lib/db");
        ({ default: PaymentRequest, isDuplicateKey, INDEX_NAMES } = await import("@/app/models/PaymentRequest"));
        ({ nextInvoiceNumber } = await import("@/app/lib/billing"));
        await dbConnect();
    } catch (err) {
        console.error("Checkout: database unavailable:", err);
        return unavailable();
    }

    // A retry of an attempt that was already saved (double-click, lost response): same answer, no second order
    const replay = async () => {
        const saved = await PaymentRequest.findOne({ checkoutKey }).select("email itemId periodId total creditApplied creditFrom source").lean();
        if (!saved) return null;
        const same = saved.email === customer.email && saved.itemId === item.id && (saved.periodId || null) === (item.periodId || null);
        if (!same) return fail(409, "Please refresh the page and try again.");
        // Answer with what was saved (its credit and total), never a fresh uncredited price
        const credit = saved.creditApplied || 0;
        const savedItem = { ...item, total: saved.total, ...(credit > 0 ? { credit, creditLabel: creditLabel(saved) } : {}) };
        return NextResponse.json({ success: true, item: savedItem, firstName: customer.firstName, email: customer.email });
    };
    // An identical attempt saved a moment ago (by a concurrent retry) is a success, not a conflict
    const pendingConflict = async (conflict) => (checkoutKey && (await replay().catch(() => null))) || fail(409, conflict.message, { conflict });
    if (checkoutKey) {
        try {
            const replayed = await replay();
            if (replayed) return replayed;
        } catch (err) {
            console.error("Checkout: retry lookup failed:", err);
            return unavailable();
        }
    }

    // One subscription per plan: an active plan is renewed from the dashboard, a pending order is paid by its invoice.
    // If this check can't run, checkout stops (the database also refuses a second open order for the same plan).
    try {
        const conflict = await findCheckoutConflict({ email: customer.email, userId: account?.userId }, item);
        if (conflict) return conflict.type === "pending_order" ? await pendingConflict(conflict) : fail(409, conflict.message, { conflict });
    } catch (err) {
        console.error("Checkout: conflict check failed:", err);
        return unavailable();
    }

    // Credit (checked here, never taken from the browser): an approved $15 test edit off the first plan or package,
    // or for the ads page plans, the $15 video / a pack paid in the last 14 days off the first subscription.
    // Signed-in customers only, so nobody can claim a credit by typing someone else's email.
    let creditFrom = null;
    if (account) {
        try {
            const { creditFor } = await import("@/app/lib/testEdits");
            const credit = await creditFor({ id: account.userId, email: account.email, emailVerified: account.emailVerified }, item);
            charged = applyTestCredit(item, credit.amount);
            if (charged.credit) {
                charged = { ...charged, creditLabel: credit.label };
                creditFrom = credit.from;
            }
        } catch (err) {
            console.error("Checkout: test edit credit check failed:", err);
            return unavailable();
        }
    }

    // 1) Save to admin → Payment requests. Success is only ever reported for an order that was saved.
    let purchase;
    try {
        purchase = await PaymentRequest.create({
            ...customer,
            userId: account?.userId || null,
            invoiceNumber: await nextInvoiceNumber(),
            itemType: item.type,
            itemId: item.id,
            itemName: item.name,
            periodId: item.periodId,
            periodLabel: item.periodLabel,
            billingCycle: item.billingCycle,
            months: item.months,
            basePrice: item.basePrice,
            discountPercent: item.discountPercent,
            unitPrice: item.unitPrice,
            total: charged.total,
            creditApplied: charged.credit || 0,
            ...(creditFrom ? { creditFrom } : {}),
            ...(item.source === ADS_SOURCE ? { source: ADS_SOURCE } : {}),
            ...(checkoutKey ? { checkoutKey } : {}),
        });
    } catch (err) {
        // Lost a race with an identical request: answer like the one that won. MongoDB reports only one of the
        // violated indexes, so a retry of a saved attempt may surface as either the key or the open-order index.
        if (isDuplicateKey(err, INDEX_NAMES.checkoutKey) || isDuplicateKey(err, INDEX_NAMES.openOrder)) {
            return pendingConflict(pendingOrderConflict(item));
        }
        console.error("Checkout: failed to save payment request:", err);
        return unavailable();
    }

    // 1b) One credit per customer, even across two checkouts sent at the same moment (different attempts, so neither
    // replays the other). Only the earliest open order keeps it; this one is repriced to the full total. Also dropped
    // if the order the credit came from was refunded in the meantime.
    if (purchase.creditApplied > 0) {
        try {
            const owner = account ? { $or: [{ userId: account.userId }, { email: customer.email }] } : { email: customer.email };
            const [first] = await PaymentRequest.find({ ...owner, creditApplied: { $gt: 0 }, status: { $ne: "cancelled" } })
                .sort({ createdAt: 1, _id: 1 })
                .select("_id")
                .limit(1)
                .lean();
            const sourceRefunded = creditFrom ? await PaymentRequest.exists({ invoiceNumber: creditFrom, refund: { $exists: true } }) : null;
            if ((first && String(first._id) !== String(purchase._id)) || sourceRefunded) {
                await PaymentRequest.updateOne({ _id: purchase._id }, { $set: { total: item.total, creditApplied: 0 }, $unset: { creditFrom: "" } });
                purchase.total = item.total;
                purchase.creditApplied = 0;
                charged = item;
            }
        } catch (err) {
            // Can't confirm the credit is this order's alone: take it off rather than risk giving it twice
            console.error("Checkout: credit check failed, charging the full price:", err);
            await PaymentRequest.updateOne({ _id: purchase._id }, { $set: { total: item.total, creditApplied: 0 }, $unset: { creditFrom: "" } }).catch(() => {});
            charged = item;
        }
    }

    // 2) Notify the team by email. The order is already saved: a failed email is recorded (emailSent stays false,
    // the admin panel flags it) and the customer still gets their confirmation screen.
    try {
        // MAIL_MODE=log (local development): the mailer logs the email instead, no credentials needed
        if (!mailLogMode() && (!process.env.EMAIL_USER || !process.env.EMAIL_PASS)) throw new Error("EMAIL_USER / EMAIL_PASS not set");
        const transporter = createTransport({
            service: "gmail",
            auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
        });
        const { subject, html, text } = buildEmail(customer, charged, purchase.createdAt || new Date());
        await transporter.sendMail({
            from: `"AfterRender Checkout" <${process.env.EMAIL_USER}>`,
            to: process.env.RECEIVER_EMAIL || process.env.EMAIL_USER,
            replyTo: { name: `${customer.firstName} ${customer.lastName}`, address: customer.email },
            subject,
            html,
            text,
        });
        try {
            await purchase.updateOne({ emailSent: true });
        } catch (err) {
            console.error("Checkout: failed to flag emailSent:", err);
        }
    } catch (err) {
        console.error("Checkout: failed to send notification email:", err);
    }

    return success();
}
