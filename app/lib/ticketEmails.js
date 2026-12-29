// Emails for support tickets (team and customer). Pure: no Node or DB imports. Every customer-written value is
// HTML-escaped; the mailer strips line breaks from subjects.
import { emailButton, emailLayout, escapeHtml } from "@/app/lib/accountEmails";
import { CATEGORY_LABEL } from "@/app/lib/ticketShared";

const p = (text) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#1f2937">${text}</p>`;
const quote = (text) =>
    `<blockquote style="margin:0 0 14px;padding:10px 14px;border-left:3px solid #d1d5db;background:#f9fafb;font-size:14px;line-height:1.6;color:#1f2937">${escapeHtml(text).replace(/\n/g, "<br>")}</blockquote>`;
const linkLine = (link) => (link ? p(`Link: <a href="${escapeHtml(link)}" style="color:#1f2937">${escapeHtml(link)}</a>`) : "");
const hello = (name) => p(`Hi ${escapeHtml(String(name || "").split(" ")[0] || "there")},`);
const helloText = (name) => `Hi ${String(name || "").split(" ")[0] || "there"},`;
const who = (t) => t.clientName || t.clientEmail;
// One line of plain text for subjects: no line breaks, kept short
const oneLine = (s, max = 80) => {
    const text = String(s || "").replace(/\s+/g, " ").trim();
    return text.length > max ? `${text.slice(0, max - 1)}…` : text;
};

const build = (subject, htmlBody, textLines) => ({ subject, html: emailLayout(subject, htmlBody), text: textLines.join("\n") });

// ---- Team ----

export function teamNewTicketEmail({ ticket, message, url }) {
    const cat = CATEGORY_LABEL[ticket.category] || "Other";
    return build(
        `New ticket ${ticket.ticketNumber}: ${oneLine(ticket.subject)}`,
        `${p(`${escapeHtml(who(ticket))} (${escapeHtml(ticket.clientEmail)}) opened a ${escapeHtml(cat.toLowerCase())} ticket.`)}${p(
            `<strong>${escapeHtml(ticket.subject)}</strong>`
        )}${quote(message.body)}${linkLine(message.link)}${emailButton(url, "Open the ticket")}`,
        [`${who(ticket)} (${ticket.clientEmail}) opened a ${cat.toLowerCase()} ticket ${ticket.ticketNumber}.`, "", ticket.subject, "", message.body, ...(message.link ? ["", `Link: ${message.link}`] : []), "", url]
    );
}

export function teamTicketReplyEmail({ ticket, message, url }) {
    return build(
        `Reply on ${ticket.ticketNumber}: ${oneLine(ticket.subject)}`,
        `${p(`${escapeHtml(who(ticket))} replied on <strong>${escapeHtml(ticket.subject)}</strong>:`)}${quote(message.body)}${linkLine(message.link)}${emailButton(url, "Open the ticket")}`,
        [`${who(ticket)} replied on ${ticket.ticketNumber} "${ticket.subject}":`, "", message.body, ...(message.link ? ["", `Link: ${message.link}`] : []), "", url]
    );
}

// ---- Customer ----

export function customerTicketReplyEmail({ ticket, message, url }) {
    return build(
        `New reply on your ticket ${ticket.ticketNumber}`,
        `${hello(ticket.clientName)}${p(`Our team replied to <strong>${escapeHtml(ticket.subject)}</strong>:`)}${quote(message.body)}${linkLine(message.link)}${emailButton(url, "View your ticket")}`,
        [helloText(ticket.clientName), "", `Our team replied to "${ticket.subject}" (${ticket.ticketNumber}):`, "", message.body, ...(message.link ? ["", `Link: ${message.link}`] : []), "", `View your ticket: ${url}`]
    );
}

export function customerTicketCompletedEmail({ ticket, url }) {
    return build(
        `Ticket ${ticket.ticketNumber} is resolved`,
        `${hello(ticket.clientName)}${p(`We've marked <strong>${escapeHtml(ticket.subject)}</strong> as completed. If anything is still off, open a new ticket from your dashboard.`)}${emailButton(url, "Open Messages")}`,
        [helloText(ticket.clientName), "", `We've marked "${ticket.subject}" (${ticket.ticketNumber}) as completed.`, "If anything is still off, open a new ticket from your dashboard.", "", url]
    );
}
