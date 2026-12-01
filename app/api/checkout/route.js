import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { getActiveEvent } from "@/app/lib/heroEvents";
import { formatUsd, resolveCheckoutItem, validateCustomer } from "@/app/lib/checkout";
import { SITE_URL } from "@/app/lib/seo";
import { getCustomerSession } from "@/app/lib/auth";
import { getCheckoutAccount, findCheckoutConflict } from "@/app/lib/checkoutAccount";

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
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map();
const rateLimited = (ip) => {
    const now = Date.now();
    for (const [key, entry] of hits) if (now - entry.start > WINDOW_MS) hits.delete(key);
    const entry = hits.get(ip) || { start: now, count: 0 };
    entry.count += 1;
    hits.set(ip, entry);
    return entry.count > MAX_PER_WINDOW;
};

const priceLines = (item) => {
    if (item.type === "package") return [["Price", `${formatUsd(item.total)} (one-time)`]];
    const lines = [];
    if (item.discountPercent) lines.push(["Regular price", `${formatUsd(item.basePrice)}/mo`]);
    if (item.discountPercent) lines.push(["Discount", `${item.discountPercent}% off`]);
    lines.push(["Monthly price", `${formatUsd(item.unitPrice)}/mo`]);
    lines.push([
        "Amount due",
        `${formatUsd(item.total)}${item.months > 1 ? ` (${formatUsd(item.unitPrice)} × ${item.months} months)` : ""}`,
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
        ["Type", item.type === "subscription" ? "Subscription" : "On Demand package"],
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

export async function POST(req) {
    let body;
    try {
        body = await req.json();
    } catch {
        return NextResponse.json({ success: false, error: "Invalid request" }, { status: 400 });
    }

    // Signed-in customer: name, email and phone always come from their account, whatever the browser sent
    const session = await getCustomerSession(req.headers);
    let account = null;
    if (session) {
        try {
            account = await getCheckoutAccount(session);
        } catch (err) {
            console.error("Checkout: failed to load the signed-in account:", err);
        }
    }

    // Bot checks: the hidden field was filled, or the form went out faster than a person can fill it.
    // A person who somehow trips one gets an error to retry, never a fake success (that used to lose real orders).
    const tooFast = !account && typeof body?.elapsed === "number" && body.elapsed < 1000;
    if (body?.ar_check || tooFast) {
        return NextResponse.json({ success: false, error: "We couldn't place your order. Please refresh the page and try again." }, { status: 400 });
    }

    const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
    if (rateLimited(ip)) {
        return NextResponse.json(
            { success: false, error: "Too many requests. Please try again in a few minutes." },
            { status: 429 }
        );
    }

    const input = account
        ? { ...body, firstName: account.firstName || body.firstName, lastName: account.lastName || body.lastName, email: account.email, phone: account.phone || body.phone }
        : body;
    const { data: customer, errors } = validateCustomer(input);
    if (Object.keys(errors).length) {
        return NextResponse.json({ success: false, error: "Please check the highlighted fields.", errors }, { status: 400 });
    }

    // Price is always recalculated here from the live event, never taken from the browser
    const event = await getActiveEvent();
    const item = resolveCheckoutItem(
        { plan: String(body?.plan ?? ""), period: String(body?.period ?? "") },
        { prices: event?.prices, discountPercent: event?.offer?.discountPercent }
    );
    if (!item) {
        return NextResponse.json({ success: false, error: "This plan is no longer available." }, { status: 400 });
    }

    // One subscription per plan: an active plan is renewed from the dashboard, a pending order is paid by its invoice
    try {
        const conflict = await findCheckoutConflict({ email: customer.email, userId: account?.userId }, item);
        if (conflict) return NextResponse.json({ success: false, error: conflict.message, conflict }, { status: 409 });
    } catch (err) {
        console.error("Checkout: conflict check failed:", err);
    }

    const createdAt = new Date();

    // 1) Save to admin → Payment requests
    let purchase = null;
    try {
        const { default: dbConnect } = await import("@/app/lib/db");
        const { default: PaymentRequest } = await import("@/app/models/PaymentRequest");
        const { nextInvoiceNumber } = await import("@/app/lib/billing");
        await dbConnect();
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
            total: item.total,
        });
    } catch (err) {
        console.error("Checkout: failed to save payment request:", err);
    }

    // 2) Notify the team by email
    let emailSent = false;
    try {
        if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) throw new Error("EMAIL_USER / EMAIL_PASS not set");
        const transporter = nodemailer.createTransport({
            service: "gmail",
            auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
        });
        const { subject, html, text } = buildEmail(customer, item, purchase?.createdAt || createdAt);
        await transporter.sendMail({
            from: `"AfterRender Checkout" <${process.env.EMAIL_USER}>`,
            to: process.env.RECEIVER_EMAIL || process.env.EMAIL_USER,
            replyTo: { name: `${customer.firstName} ${customer.lastName}`, address: customer.email },
            subject,
            html,
            text,
        });
        emailSent = true;
    } catch (err) {
        console.error("Checkout: failed to send notification email:", err);
    }

    if (!purchase && !emailSent) {
        return NextResponse.json(
            { success: false, error: "We couldn't submit your order right now. Please try again in a moment." },
            { status: 500 }
        );
    }

    if (purchase && emailSent) {
        try {
            await purchase.updateOne({ emailSent: true });
        } catch (err) {
            console.error("Checkout: failed to flag emailSent:", err);
        }
    }

    return NextResponse.json({ success: true, item, firstName: customer.firstName, email: customer.email });
}
