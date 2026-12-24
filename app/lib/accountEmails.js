// Customer account emails: "payment confirmed + login details" and "reset your password".
// Pure (no Node or DB imports): the server sends them and the admin modal previews the same HTML.
import { formatUsd, requestBillingText } from "@/app/lib/checkout";
import { CONTACT, SITE_URL } from "@/app/lib/seo";

const escapeHtml = (value) =>
    String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

const paragraphs = (text) =>
    String(text || "")
        .split(/\n{2,}/)
        .map((block) => block.trim())
        .filter(Boolean)
        .map(
            (block) =>
                `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#1f2937">${escapeHtml(block).replace(/\n/g, "<br>")}</p>`
        )
        .join("");

const button = (href, label) => `
      <table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 8px">
        <tr><td style="border-radius:8px;background:#111827">
          <a href="${escapeHtml(href)}" target="_blank" rel="noopener" style="display:inline-block;padding:13px 22px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none">${label}</a>
        </td></tr>
      </table>`;

const layout = (title, body) => `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:0;background:#f4f4f2">
<div style="background:#f4f4f2;padding:28px 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto">
    <tr><td style="padding:0 4px 14px;font-size:17px;font-weight:700;letter-spacing:-0.01em;color:#111827">AfterRender</td></tr>
    <tr><td style="background:#ffffff;border:1px solid #e5e5e1;border-radius:10px;padding:28px 26px">${body}</td></tr>
    <tr><td style="padding:16px 4px 0;font-size:12px;line-height:1.6;color:#9ca3af">
      AfterRender · ${escapeHtml(`${CONTACT.streetAddress}, ${CONTACT.addressLocality}, ${CONTACT.addressRegion} ${CONTACT.postalCode}`)}<br>
      <a href="${SITE_URL}" style="color:#9ca3af">afterrender.com</a>
    </td></tr>
  </table>
</div>
</body>
</html>`;

const DASHBOARD_NOTE =
    "You can now access your AfterRender dashboard to follow your projects and manage your account. For your security, we recommend setting your own password after you sign in. You can reset it anytime with “Forgot password?” on the login page.";

// Payment confirmation + login details. `password` is only ever in this email, never stored in plain text.
export function buildAccessEmail(request, { message, email, password, loginUrl }) {
    const row = (k, v, mono) => `<tr>
          <td style="padding:7px 0;font-size:13px;color:#6b7280;width:110px">${k}</td>
          <td style="padding:7px 0;font-size:14px;color:#111827;${mono ? "font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.02em" : ""}">${escapeHtml(v)}</td>
        </tr>`;

    const body = `
      ${paragraphs(message)}
      <div style="margin:18px 0 0;border:1px solid #e5e5e1;border-radius:8px;background:#fafaf9;padding:8px 16px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          ${row("Login email", email)}
          ${row("Password", password, true)}
          ${row("Login page", loginUrl)}
        </table>
      </div>
      ${button(loginUrl, "Log in to your dashboard")}
      <p style="margin:12px 0 22px;font-size:13px;line-height:1.6;color:#4b5563">${escapeHtml(DASHBOARD_NOTE)}</p>

      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #ececea">
        <tr>
          <td style="padding:12px 0 4px;font-size:13px;color:#6b7280">Plan</td>
          <td style="padding:12px 0 4px;font-size:13px;color:#111827;text-align:right">${escapeHtml(request.itemName)}</td>
        </tr>
        <tr>
          <td style="padding:4px 0;font-size:13px;color:#6b7280">Billing</td>
          <td style="padding:4px 0;font-size:13px;color:#111827;text-align:right">${escapeHtml(requestBillingText(request))}</td>
        </tr>
        <tr>
          <td style="padding:4px 0;font-size:13px;color:#6b7280">Invoice total</td>
          <td style="padding:4px 0;font-size:14px;font-weight:700;color:#111827;text-align:right">${escapeHtml(formatUsd(request.total))}</td>
        </tr>
      </table>
      <p style="margin:22px 0 0;font-size:15px;line-height:1.6;color:#1f2937">Welcome aboard,<br>The AfterRender Team</p>`;

    const text = [
        message,
        "",
        "YOUR LOGIN DETAILS",
        `Login email: ${email}`,
        `Password: ${password}`,
        `Login page: ${loginUrl}`,
        "",
        DASHBOARD_NOTE.replace(/[“”]/g, '"'),
        "",
        `Plan: ${request.itemName}`,
        `Billing: ${requestBillingText(request)}`,
        `Invoice total: ${formatUsd(request.total)}`,
        "",
        "Welcome aboard,",
        "The AfterRender Team",
    ].join("\n");

    return { html: layout("Welcome to AfterRender", body), text };
}

export function buildResetPasswordEmail({ name, url }) {
    const first = String(name || "").split(" ")[0] || "there";
    const body = `
      <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#1f2937">Hi ${escapeHtml(first)},</p>
      <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#1f2937">We received a request to reset the password for your AfterRender dashboard. Click the button below to choose a new one. The link expires in 1 hour.</p>
      ${button(url, "Reset password")}
      <p style="margin:12px 0 0;font-size:13px;line-height:1.6;color:#4b5563">If you didn't ask for this, you can ignore this email. Your password won't change.</p>`;
    const text = [
        `Hi ${first},`,
        "",
        "We received a request to reset the password for your AfterRender dashboard. Open this link to choose a new one (it expires in 1 hour):",
        url,
        "",
        "If you didn't ask for this, you can ignore this email.",
    ].join("\n");
    return { html: layout("Reset your password", body), text };
}

// A customer who already has a dashboard login placed a new order and it's settled: no password, just the confirmation
// `resetUrl` (optional): the self-service "forgot password" page, for customers who don't remember theirs
export function buildOrderConfirmationEmail(request, loginUrl, resetUrl = null) {
    const first = String(request.firstName || "").trim() || "there";
    const isSub = request.itemType === "subscription";
    const message = `Hi ${first},\n\nThanks for your order. Your invoice for the ${request.itemName} (${requestBillingText(request)}) is settled, and it's now active in your AfterRender dashboard.\n\nLog in with your usual email and password to see it.`;
    const rows = [
        ["Plan", request.itemName],
        ["Billing", requestBillingText(request)],
        ["Invoice", request.invoiceNumber || "—"],
        ["Invoice total", formatUsd(request.total)],
    ];
    const body = `
      ${paragraphs(message)}
      ${button(loginUrl, "Open your dashboard")}
      ${resetUrl ? `<p style="margin:14px 0 0;font-size:13px;line-height:1.6;color:#6b7280">Forgot your password? <a href="${escapeHtml(resetUrl)}" style="color:#111827">Reset it here</a>. We'll email you a secure link.</p>` : ""}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 0;border-top:1px solid #ececea">
        ${rows
            .map(
                ([k, v]) => `<tr>
          <td style="padding:8px 0 0;font-size:13px;color:#6b7280">${escapeHtml(k)}</td>
          <td style="padding:8px 0 0;font-size:13px;color:#111827;text-align:right">${escapeHtml(v)}</td>
        </tr>`
            )
            .join("")}
      </table>
      <p style="margin:18px 0 0;font-size:15px;line-height:1.6;color:#1f2937">Best regards,<br>The AfterRender Team</p>`;
    const text = `${message}\n\nYour dashboard: ${loginUrl}${resetUrl ? `\nForgot your password? Reset it here: ${resetUrl}` : ""}\n\n${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nBest regards,\nThe AfterRender Team`;
    return {
        subject: isSub ? `Your AfterRender ${request.itemName} is active` : `Your AfterRender ${request.itemName} is ready`,
        html: layout("Your order is active", body),
        text,
    };
}

// Sent to the admin on every admin sign-in
export function buildAdminLoginAlertEmail({ name, at, ip, userAgent, resetUrl }) {
    const when = new Date(at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/New_York" });
    const rows = [
        ["Time", `${when} ET`],
        ["IP address", ip || "Unknown"],
        ["Device", userAgent ? String(userAgent).slice(0, 160) : "Unknown"],
    ];
    const body = `
      <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#1f2937">Hi ${escapeHtml(String(name || "").split(" ")[0] || "there")},</p>
      <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#1f2937">Someone just signed in to the AfterRender admin panel with your account.</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 18px;border-top:1px solid #ececea">
        ${rows
            .map(
                ([k, v]) => `<tr>
          <td style="padding:8px 0 0;font-size:13px;color:#6b7280;width:110px;vertical-align:top">${escapeHtml(k)}</td>
          <td style="padding:8px 0 0;font-size:13px;color:#111827">${escapeHtml(v)}</td>
        </tr>`
            )
            .join("")}
      </table>
      <p style="margin:0 0 6px;font-size:14px;line-height:1.6;color:#1f2937">Was this you? Then there's nothing to do.</p>
      <p style="margin:0;font-size:14px;line-height:1.6;color:#1f2937">If it wasn't, reset your password right away. That signs out every other session.</p>
      ${button(resetUrl, "Reset password")}`;
    const text = [
        "Someone just signed in to the AfterRender admin panel with your account.",
        "",
        ...rows.map(([k, v]) => `${k}: ${v}`),
        "",
        "Was this you? Then there's nothing to do.",
        `If it wasn't, reset your password right away: ${resetUrl}`,
    ].join("\n");
    return { subject: "New sign-in to your AfterRender admin", html: layout("New admin sign-in", body), text };
}

// Self sign-up: the one-time code that proves the email is theirs
export function buildSignupCodeEmail({ code, minutes }) {
    const body = `
      <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#1f2937">Here's your code to create your AfterRender account:</p>
      <p style="margin:6px 0 18px;font-size:30px;font-weight:700;letter-spacing:.3em;color:#111827;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace">${escapeHtml(code)}</p>
      <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#1f2937">Enter it on the sign-up page. It expires in ${minutes} minutes and works once.</p>
      <p style="margin:12px 0 0;font-size:13px;line-height:1.6;color:#4b5563">If you didn't ask for this, you can ignore this email. No account is created without the code.</p>`;
    const text = [
        `Your AfterRender sign-up code: ${code}`,
        "",
        `Enter it on the sign-up page. It expires in ${minutes} minutes and works once.`,
        "",
        "If you didn't ask for this, you can ignore this email.",
    ].join("\n");
    return { subject: `${code} is your AfterRender code`, html: layout("Your sign-up code", body), text };
}

// Self sign-up with an email that already has an account: no code, just the way back in
export function buildAccountExistsEmail({ loginUrl, resetUrl }) {
    const body = `
      <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#1f2937">Someone tried to create an AfterRender account with this email, but you already have one.</p>
      <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#1f2937">Log in with your existing password, or reset it if you don't remember it.</p>
      ${button(loginUrl, "Log in")}
      <p style="margin:12px 0 0;font-size:13px;line-height:1.6;color:#4b5563">Forgot your password? <a href="${escapeHtml(resetUrl)}" style="color:#1747a6">Reset it here</a>. If this wasn't you, you can ignore this email.</p>`;
    const text = [
        "Someone tried to create an AfterRender account with this email, but you already have one.",
        "",
        `Log in: ${loginUrl}`,
        `Forgot your password? ${resetUrl}`,
        "",
        "If this wasn't you, you can ignore this email.",
    ].join("\n");
    return { subject: "You already have an AfterRender account", html: layout("You already have an account", body), text };
}

// Shared with the subscription emails so every customer email looks the same
export { escapeHtml, paragraphs as emailParagraphs, button as emailButton, layout as emailLayout };
