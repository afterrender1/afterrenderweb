// One place to send email (Gmail SMTP via EMAIL_USER / EMAIL_PASS). Server only.
import nodemailer from "nodemailer";

let transporter = null;

const getTransporter = () => {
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
