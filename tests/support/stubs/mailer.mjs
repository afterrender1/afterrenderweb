import nodemailer from "nodemailer";

export const sent = [];
// Set mailControl.fail = true to make the next sends throw
export const mailControl = { fail: false };
export async function sendMail(mail) {
    if (mailControl.fail) throw new Error("simulated email failure");
    sent.push(mail);
}
export const teamInbox = () => "team@example.test";
export const mailLogMode = () => false;
// Routes that build their own transport get the nodemailer stub (tests/support/stubs/nodemailer.mjs)
export const createTransport = (options) => nodemailer.createTransport(options);
