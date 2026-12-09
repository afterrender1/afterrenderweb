// One place to send email (Gmail SMTP via EMAIL_USER / EMAIL_PASS). Server only.
//
// MAIL_MODE=log (local development only; never set it in production): nothing is sent. Each email is reported as
// delivered and logged with its recipients and subject only (bodies can hold passwords and reset links), so every
// flow stays testable. Unset, as in production, mail is sent exactly as before.
import { randomUUID } from "node:crypto";
import nodemailer from "nodemailer";

let transporter = null;

export const mailLogMode = () => (process.env.MAIL_MODE || "").trim().toLowerCase() === "log";

const addresses = (value) =>
    (Array.isArray(value) ? value : value ? [value] : [])
        .map((a) => (typeof a === "string" ? a : a?.address || ""))
        .filter(Boolean);

// Stands in for a nodemailer transport: same sendMail() contract, nothing leaves the machine
const logTransport = {
    async sendMail(mail = {}) {
        const to = addresses(mail.to);
        const cc = addresses(mail.cc);
        const bcc = addresses(mail.bcc);
        const subject = String(mail.subject ?? "").replace(/[\r\n]+/g, " ");
        console.info(`[mail] not sent (MAIL_MODE=log) · to ${to.join(", ") || "-"}${cc.length ? ` · cc ${cc.join(", ")}` : ""}${bcc.length ? ` · bcc ${bcc.length}` : ""} · subject "${subject}"`);
        return { messageId: `<${randomUUID()}@mail-log.local>`, accepted: [...to, ...cc, ...bcc], rejected: [], response: "250 logged (MAIL_MODE=log)" };
    },
};

// nodemailer.createTransport for routes that configure their own transport; the log transport under MAIL_MODE=log
export const createTransport = (options) => (mailLogMode() ? logTransport : nodemailer.createTransport(options));

const getTransporter = () => {
    if (mailLogMode()) return logTransport;
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
        throw new Error("Email isn't configured on the server (EMAIL_USER / EMAIL_PASS).");
    }
    transporter ??= nodemailer.createTransport({
        service: "gmail",
        auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
    });
    return transporter;
};

// Where customer replies should land
export const teamInbox = () => process.env.RECEIVER_EMAIL || process.env.EMAIL_USER;

export async function sendMail({ to, cc, subject, html, text, replyTo, fromName = "AfterRender" }) {
    await getTransporter().sendMail({
        from: `"${fromName}" <${process.env.EMAIL_USER}>`,
        to,
        ...(cc?.length ? { cc } : {}),
        replyTo: replyTo || teamInbox(),
        subject: String(subject).replace(/[\r\n]+/g, " "),
        html,
        text,
    });
}
