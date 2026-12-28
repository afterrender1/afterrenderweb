// Emails for the video workflow (customer, editor and team). Pure: no Node or DB imports.
import { emailButton, emailLayout, escapeHtml } from "@/app/lib/accountEmails";
import { formatDayTime } from "@/app/lib/subscriptions";
import { formatLabel } from "@/app/lib/videoPlans";

const p = (text) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#1f2937">${text}</p>`;
const small = (text) => `<p style="margin:12px 0 0;font-size:13px;line-height:1.6;color:#4b5563">${text}</p>`;

// Title + format + due date, as a short list
const videoList = (videos) =>
    `<ul style="margin:0 0 14px;padding-left:18px;font-size:14px;line-height:1.7;color:#1f2937">${videos
        .map((v) => `<li><strong>${escapeHtml(v.title)}</strong> · ${escapeHtml(formatLabel(v.format))}${v.dueAt ? ` · due ${escapeHtml(formatDayTime(v.dueAt))}` : ""}</li>`)
        .join("")}</ul>`;
const videoText = (videos) => videos.map((v) => `- ${v.title} (${formatLabel(v.format)})${v.dueAt ? `, due ${formatDayTime(v.dueAt)}` : ""}`);

const hello = (name) => p(`Hi ${escapeHtml(String(name || "").split(" ")[0] || "there")},`);
const helloText = (name) => `Hi ${String(name || "").split(" ")[0] || "there"},`;

const build = (subject, htmlBody, textLines) => ({ subject, html: emailLayout(subject, htmlBody), text: textLines.join("\n") });

// ---- Customer ----

export function requestReceivedEmail({ name, videos, url }) {
    const n = videos.length;
    const what = n === 1 ? "your video request" : `your request for ${n} videos`;
    return build(
        n === 1 ? `We got your request: ${videos[0].title}` : `We got your request for ${n} videos`,
        `${hello(name)}${p(`Thanks, we've received ${what}. Your editor will pick it up from the queue.`)}${videoList(videos)}${emailButton(url, "Track your videos")}`,
        [helloText(name), "", `Thanks, we've received ${what}. Your editor will pick it up from the queue.`, "", ...videoText(videos), "", `Track your videos: ${url}`]
    );
}

export function editingStartedEmail({ name, video, url }) {
    return build(
        `Editing started: ${video.title}`,
        `${hello(name)}${p(`Your editor has started on <strong>${escapeHtml(video.title)}</strong>.`)}${small(`Due ${escapeHtml(formatDayTime(video.dueAt))}.`)}${emailButton(url, "View your videos")}`,
        [helloText(name), "", `Your editor has started on "${video.title}".`, `Due ${formatDayTime(video.dueAt)}.`, "", url]
    );
}

export function readyForReviewEmail({ name, video, link, note, updated, url }) {
    const lead = updated ? `An updated version of <strong>${escapeHtml(video.title)}</strong> is ready.` : `<strong>${escapeHtml(video.title)}</strong> is ready for you.`;
    return build(
        updated ? `Updated version ready: ${video.title}` : `Your video is ready: ${video.title}`,
        `${hello(name)}${p(lead)}${note ? p(`Note from your editor: ${escapeHtml(note)}`) : ""}${emailButton(link, "Open the video")}${p(
            `Happy with it? Approve it on your dashboard, or ask for changes there. If we don't hear back in 7 days, it's marked as delivered.`
        )}${small(`<a href="${escapeHtml(url)}" style="color:#1f2937">Open your dashboard</a>`)}`,
        [
            helloText(name),
            "",
            updated ? `An updated version of "${video.title}" is ready.` : `"${video.title}" is ready for you.`,
            ...(note ? ["", `Note from your editor: ${note}`] : []),
            "",
            `Open the video: ${link}`,
            "",
            "Approve it on your dashboard or ask for changes there. If we don't hear back in 7 days, it's marked as delivered.",
            url,
        ]
    );
}

export function editorAssignedEmail({ name, editorName, url }) {
    return build(
        `${editorName} is now your editor`,
        `${hello(name)}${p(`<strong>${escapeHtml(editorName)}</strong> is now your editor at AfterRender and will work on your videos from here on.`)}${emailButton(url, "Open your dashboard")}`,
        [helloText(name), "", `${editorName} is now your editor at AfterRender and will work on your videos from here on.`, "", url]
    );
}

// ---- Editor ----

export function editorInviteEmail({ name, url, hours }) {
    return build(
        "You're invited to AfterRender as an editor",
        `${hello(name)}${p("You've been added to AfterRender as an editor. Set your password to see the videos assigned to you.")}${emailButton(url, "Set your password")}${small(
            `This link works once and expires in ${hours} hours. After that, use "Forgot password" on the login page with this email.`
        )}`,
        [helloText(name), "", "You've been added to AfterRender as an editor. Set your password to see the videos assigned to you.", "", url, "", `This link works once and expires in ${hours} hours.`]
    );
}

export function clientAssignedEmail({ name, client, url }) {
    return build(
        `New client: ${client.name || client.email}`,
        `${hello(name)}${p(`<strong>${escapeHtml(client.name || client.email)}</strong> (${escapeHtml(client.email)}) is now assigned to you. Their requests will show up in your sheet.`)}${emailButton(url, "Open your sheet")}`,
        [helloText(name), "", `${client.name || client.email} (${client.email}) is now assigned to you.`, "", url]
    );
}

export function newWorkEmail({ name, client, videos, url }) {
    const n = videos.length;
    return build(
        `New request from ${client.name || client.email}${n > 1 ? ` (${n} videos)` : ""}`,
        `${hello(name)}${p(`${escapeHtml(client.name || client.email)} sent ${n === 1 ? "a new video" : `${n} new videos`}:`)}${videoList(videos)}${emailButton(url, "Open your sheet")}`,
        [helloText(name), "", `${client.name || client.email} sent ${n === 1 ? "a new video" : `${n} new videos`}:`, ...videoText(videos), "", url]
    );
}

export function changesRequestedEmail({ name, client, video, note, url }) {
    return build(
        `Changes requested: ${video.title}`,
        `${hello(name)}${p(`${escapeHtml(client.name || client.email)} asked for changes on <strong>${escapeHtml(video.title)}</strong>:`)}<blockquote style="margin:0 0 14px;padding:10px 14px;border-left:3px solid #d1d5db;background:#f9fafb;font-size:14px;line-height:1.6;color:#1f2937">${escapeHtml(note).replace(/\n/g, "<br>")}</blockquote>${emailButton(url, "Open your sheet")}`,
        [helloText(name), "", `${client.name || client.email} asked for changes on "${video.title}":`, "", note, "", url]
    );
}

// ---- Team ----

export function teamNewRequestEmail({ client, videos, editorName, url }) {
    const n = videos.length;
    return build(
        `New video request: ${client.name || client.email}${n > 1 ? ` (${n})` : ""}`,
        `${p(`${escapeHtml(client.name || client.email)} (${escapeHtml(client.email)}) requested ${n === 1 ? "a video" : `${n} videos`}.`)}${videoList(videos)}${p(
            editorName ? `Assigned to ${escapeHtml(editorName)}.` : "<strong>No editor is assigned to this client yet.</strong> Pick one in admin → Clients."
        )}${emailButton(url, "Open production")}`,
        [`${client.name || client.email} (${client.email}) requested ${n === 1 ? "a video" : `${n} videos`}.`, ...videoText(videos), "", editorName ? `Assigned to ${editorName}.` : "No editor assigned yet.", url]
    );
}

// ---- $15 test edit ----

const row = (k, v) => `<tr><td style="padding:4px 12px 4px 0;font-size:13px;color:#6b7280;vertical-align:top">${escapeHtml(k)}</td><td style="padding:4px 0;font-size:13px;color:#111827">${v}</td></tr>`;
const table = (rows) => `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 14px">${rows.join("")}</table>`;

// Admin inbox: a new client ordered a test edit (the payment link still has to go out)
export function teamTestEditOrderEmail({ client, order, url }) {
    const t = order.testEdit || {};
    // Ads page box orders may come without them: the customer adds them in their dashboard
    const missing = "Not sent yet (the customer adds it in the dashboard)";
    return build(
        `New $15 test edit: ${client.name || client.email}`,
        `${p(`${escapeHtml(client.name || client.email)} ordered a <strong>$15 test edit</strong>. Send them the payment link; the video goes to Production once you mark it paid.`)}${table([
            row("Email", escapeHtml(client.email)),
            row("Phone", escapeHtml(order.phone || "")),
            row("Invoice", escapeHtml(order.invoiceNumber || "—")),
            row("Title", escapeHtml(t.title || "Test edit")),
            row("Footage", t.footageLink ? `<a href="${escapeHtml(t.footageLink)}" style="color:#1f2937">${escapeHtml(t.footageLink)}</a>` : escapeHtml(missing)),
            ...(t.referenceLink ? [row("Reference", `<a href="${escapeHtml(t.referenceLink)}" style="color:#1f2937">${escapeHtml(t.referenceLink)}</a>`)] : []),
            row("Brief", t.brief ? escapeHtml(t.brief).replace(/\n/g, "<br>") : escapeHtml(missing)),
        ])}${emailButton(url, "Open the payment request")}`,
        [
            `${client.name || client.email} ordered a $15 test edit. Send them the payment link; the video goes to Production once you mark it paid.`,
            "",
            `Email: ${client.email}`,
            `Phone: ${order.phone || ""}`,
            `Invoice: ${order.invoiceNumber || "—"}`,
            `Title: ${t.title || "Test edit"}`,
            `Footage: ${t.footageLink || missing}`,
            ...(t.referenceLink ? [`Reference: ${t.referenceLink}`] : []),
            `Brief: ${t.brief || missing}`,
            "",
            url,
        ]
    );
}

// Customer: the $15 is paid but there's no dashboard login for this email yet (ordered from the ads page box)
export function testEditSignupEmail({ name, email, url }) {
    return build(
        "Payment received: create your login to start your video",
        `${hello(name)}${p("Thanks, we got your $15. Your video starts as soon as you create your AfterRender login.")}${small(
            `Sign up with this same email (${escapeHtml(email)}) and enter the code we send you. Your order is already waiting in your dashboard.`
        )}${emailButton(url, "Create my login")}`,
        [helloText(name), "", "Thanks, we got your $15. Your video starts as soon as you create your AfterRender login.", `Sign up with this same email (${email}) and enter the code we send you. Your order is already waiting in your dashboard.`, "", url]
    );
}

// Customer: the $15 is paid, we still need the clip and the brief before the 24 hours can start
export function testEditDetailsEmail({ name, url }) {
    return build(
        "Payment received: send us your clip",
        `${hello(name)}${p("Thanks, we got your $15. Send us your clip and a short brief, and your 24 hours start.")}${small("It takes a minute: paste a link to your footage and tell us what the edit should do.")}${emailButton(url, "Send my clip")}`,
        [helloText(name), "", "Thanks, we got your $15. Send us your clip and a short brief, and your 24 hours start.", "", url]
    );
}

// Customer: the $15 came in and the test edit is in the queue
export function testEditPaidEmail({ name, video, url }) {
    return build(
        "Payment received: your test edit is in the queue",
        `${hello(name)}${p(`Thanks, we got your $15. <strong>${escapeHtml(video.title)}</strong> is now with our team.`)}${small(
            `It's due ${escapeHtml(formatDayTime(video.dueAt))}. You'll get an email when it's ready to review. Your test edit includes 1 revision.`
        )}${emailButton(url, "Track your test edit")}`,
        [helloText(name), "", `Thanks, we got your $15. "${video.title}" is now with our team.`, `It's due ${formatDayTime(video.dueAt)}. Your test edit includes 1 revision.`, "", url]
    );
}

// Admin inbox: the client asked for their $15 back (the payout details are only shown in the admin panel)
export function teamRefundRequestedEmail({ client, video, method, reason, invoice, url }) {
    return build(
        `Refund requested: ${client.name || client.email} ($15 test edit)`,
        `${p(`${escapeHtml(client.name || client.email)} (${escapeHtml(client.email)}) asked for a refund of their $15 test edit <strong>${escapeHtml(video.title)}</strong>.`)}${table([
            row("Invoice", escapeHtml(invoice || "—")),
            row("Refund to", escapeHtml(method)),
            ...(reason ? [row("Reason", escapeHtml(reason).replace(/\n/g, "<br>"))] : []),
        ])}${p("Their payout details are in the admin panel. Send the $15, then click Mark refunded.")}${emailButton(url, "Open the payment request")}`,
        [
            `${client.name || client.email} (${client.email}) asked for a refund of their $15 test edit "${video.title}".`,
            `Invoice: ${invoice || "—"}`,
            `Refund to: ${method}`,
            ...(reason ? [`Reason: ${reason}`] : []),
            "",
            "Their payout details are in the admin panel. Send the $15, then click Mark refunded.",
            url,
        ]
    );
}

// Customer: the team sent the refund
export function testRefundSentEmail({ name, method, url }) {
    return build(
        "Your $15 is on its way back",
        `${hello(name)}${p(`We've refunded your $15 test edit to your ${escapeHtml(method)}. It can take a few days to show up.`)}${p("You can keep the video. Thanks for trying AfterRender.")}${emailButton(url, "Open your dashboard")}`,
        [helloText(name), "", `We've refunded your $15 test edit to your ${method}. It can take a few days to show up.`, "You can keep the video. Thanks for trying AfterRender.", "", url]
    );
}
