// Support tickets: validation, status changes, safe JSON for the customer and the admin, and every DB query.
// Server only. Customers are always scoped by their session user id; the routes check admin access themselves.
// One open ticket per customer: checked here first, and enforced by a partial unique index for parallel submits.
import mongoose from "mongoose";
import { after } from "next/server";
import dbConnect from "@/app/lib/db";
import SupportTicket from "@/app/models/SupportTicket";
import Counter from "@/app/models/Counter";
import { sendMail, teamInbox } from "@/app/lib/mailer";
import { appOrigin } from "@/app/lib/appUrl";
import { ipRateLimiter } from "@/app/lib/rateLimit";
import { TEAM_NAME, cleanBody, cleanLink, cleanSubject, messageErrors, ticketErrors } from "@/app/lib/ticketShared";
import * as mails from "@/app/lib/ticketEmails";

export class TicketError extends Error {
    constructor(status, message, extra) {
        super(message);
        this.status = status;
        this.extra = extra;
    }
}

export const ADMIN_TICKET_FILTERS = ["all", "open", "submitted", "in_progress", "replied", "completed"];
const ADMIN_SET_STATUSES = ["in_progress", "replied", "completed"];
const HISTORY_LIMIT = 50;
const ADMIN_LIST_LIMIT = 500;
const OPEN_ONE = "You already have an open ticket. You can open a new one once it's completed.";

// Per customer, per server instance: opening tickets and sending replies
const createLimit = ipRateLimiter({ windowMs: 10 * 60 * 1000, max: 5 });
const replyLimit = ipRateLimiter({ windowMs: 10 * 60 * 1000, max: 30 });

const validId = (id) => mongoose.isValidObjectId(id) && /^[a-f0-9]{24}$/i.test(String(id));
const dashboardUrl = () => `${appOrigin()}/dashboard/messages`;
const adminUrl = (t) => `${appOrigin()}/admin/tickets?ticket=${encodeURIComponent(String(t._id))}`;

// Sends after the response is out (or right away outside a request, e.g. in tests). Failures are logged only.
function sendLater(messages) {
    const list = messages.filter((m) => m && m.to);
    if (!list.length) return;
    const run = () =>
        Promise.allSettled(list.map((m) => sendMail(m))).then((results) =>
            results.forEach((r, i) => r.status === "rejected" && console.error(`Ticket email to ${list[i].to} failed:`, r.reason))
        );
    try {
        after(run);
    } catch {
        run();
    }
}

async function nextTicketNumber() {
    const c = await Counter.findOneAndUpdate({ _id: "ticket" }, { $inc: { seq: 1 } }, { upsert: true, new: true });
    return `TK-${String(c.seq).padStart(5, "0")}`;
}

/* ---------- Safe JSON ---------- */

const messageOut = (m, forAdmin) => ({
    id: String(m._id),
    senderRole: m.senderRole,
    // The customer only ever sees "AfterRender Team" for staff replies
    senderName: m.senderRole === "admin" ? (forAdmin ? m.senderName || TEAM_NAME : TEAM_NAME) : m.senderName || "",
    body: m.body,
    link: m.link || "",
    createdAt: m.createdAt,
});

export function customerTicket(t) {
    return {
        id: String(t._id),
        ticketNumber: t.ticketNumber,
        category: t.category,
        subject: t.subject,
        status: t.status,
        messages: (t.messages || []).map((m) => messageOut(m, false)),
        unread: Boolean(t.unreadByCustomer),
        completedAt: t.completedAt || null,
        completedBy: t.completedBy || "",
        createdAt: t.createdAt,
        updatedAt: t.updatedAt,
    };
}

// List rows: no thread, just the latest message preview
export function adminTicketRow(t) {
    const last = (t.messages || []).at(-1);
    return {
        id: String(t._id),
        ticketNumber: t.ticketNumber,
        clientId: t.clientId,
        clientEmail: t.clientEmail,
        clientName: t.clientName,
        category: t.category,
        subject: t.subject,
        status: t.status,
        unreadByAdmin: Boolean(t.unreadByAdmin),
        unreadByCustomer: Boolean(t.unreadByCustomer),
        messageCount: (t.messages || []).length,
        lastMessage: last ? { senderRole: last.senderRole, body: String(last.body).slice(0, 160), createdAt: last.createdAt } : null,
        completedAt: t.completedAt || null,
        completedBy: t.completedBy || "",
        createdAt: t.createdAt,
        updatedAt: t.updatedAt,
    };
}

export const adminTicket = (t) => ({ ...adminTicketRow(t), messages: (t.messages || []).map((m) => messageOut(m, true)) });

/* ---------- Customer ---------- */

const plain = (doc) => (doc && typeof doc.toObject === "function" ? doc.toObject() : doc);

// The active ticket, the completed ones, and how many had unread team replies. Viewing clears them.
export async function getCustomerTickets(user, { peek = false } = {}) {
    await dbConnect();
    const clientId = String(user.id);
    if (peek) return { unreadCount: await SupportTicket.countDocuments({ clientId, unreadByCustomer: true }) };
    const [active, history] = await Promise.all([
        SupportTicket.findOne({ clientId, open: true }).lean(),
        SupportTicket.find({ clientId, open: false }).sort({ updatedAt: -1 }).limit(HISTORY_LIMIT).lean(),
    ]);
    const unreadCount = [active, ...history].filter((t) => t?.unreadByCustomer).length;
    if (unreadCount) await SupportTicket.updateMany({ clientId, unreadByCustomer: true }, { $set: { unreadByCustomer: false } });
    return { activeTicket: active ? customerTicket(active) : null, history: history.map(customerTicket), unreadCount };
}

export async function createTicket(user, input = {}) {
    const errors = ticketErrors(input);
    if (Object.keys(errors).length) throw new TicketError(400, "Please check the highlighted fields.", { errors });
    const clientId = String(user.id);
    if (createLimit(clientId)) throw new TicketError(429, "Too many tickets in a short time. Please wait a few minutes.");

    await dbConnect();
    if (await SupportTicket.exists({ clientId, open: true })) throw new TicketError(409, OPEN_ONE, { code: "ticket_open" });

    const senderName = String(user.name || "").trim().slice(0, 120);
    const message = { senderRole: "customer", senderName, body: cleanBody(input.body), link: cleanLink(input.link), createdAt: new Date() };
    let ticket;
    try {
        ticket = await SupportTicket.create({
            ticketNumber: await nextTicketNumber(),
            clientId,
            clientEmail: String(user.email || "").toLowerCase(),
            clientName: senderName,
            category: input.category,
            subject: cleanSubject(input.subject),
            status: "submitted",
            open: true,
            messages: [message],
            unreadByAdmin: true,
            unreadByCustomer: false,
        });
    } catch (err) {
        // A parallel submit won the race: the partial unique index stopped this one
        if (err?.code === 11000 && err?.keyPattern?.clientId) throw new TicketError(409, OPEN_ONE, { code: "ticket_open" });
        throw err;
    }
    const t = plain(ticket);
    sendLater([{ to: teamInbox(), replyTo: t.clientEmail || undefined, ...mails.teamNewTicketEmail({ ticket: t, message, url: adminUrl(t) }) }]);
    return t;
}

// The customer's own ticket (open or not), or a 404: another customer's id looks exactly like a missing one
async function ownTicket(user, id) {
    if (!validId(id)) throw new TicketError(404, "Ticket not found.");
    await dbConnect();
    const t = await SupportTicket.findOne({ _id: id, clientId: String(user.id) }).lean();
    if (!t) throw new TicketError(404, "Ticket not found.");
    return t;
}

const COMPLETED = "This ticket is completed. Open a new ticket if you still need help.";

export async function customerReply(user, id, input = {}) {
    const errors = messageErrors(input);
    if (Object.keys(errors).length) throw new TicketError(400, "Please check the highlighted fields.", { errors });
    const current = await ownTicket(user, id);
    if (!current.open) throw new TicketError(409, COMPLETED);
    if (replyLimit(String(user.id))) throw new TicketError(429, "Too many messages in a short time. Please wait a few minutes.");

    const message = { senderRole: "customer", senderName: String(user.name || "").trim().slice(0, 120), body: cleanBody(input.body), link: cleanLink(input.link), createdAt: new Date() };
    // A reply after the team answered puts it back in the team's court; a new ticket stays "submitted"
    const status = current.status === "replied" ? "in_progress" : current.status;
    const t = await SupportTicket.findOneAndUpdate(
        { _id: current._id, clientId: String(user.id), open: true },
        { $push: { messages: message }, $set: { status, unreadByAdmin: true } },
        { new: true }
    ).lean();
    if (!t) throw new TicketError(409, COMPLETED);
    sendLater([{ to: teamInbox(), replyTo: t.clientEmail || undefined, ...mails.teamTicketReplyEmail({ ticket: t, message, url: adminUrl(t) }) }]);
    return t;
}

export async function customerClose(user, id) {
    const current = await ownTicket(user, id);
    if (!current.open) throw new TicketError(409, "This ticket is already completed.");
    const t = await SupportTicket.findOneAndUpdate(
        { _id: current._id, clientId: String(user.id), open: true },
        { $set: { status: "completed", open: false, completedAt: new Date(), completedBy: "customer", unreadByCustomer: false } },
        { new: true }
    ).lean();
    if (!t) throw new TicketError(409, "This ticket is already completed.");
    return t;
}

/* ---------- Admin ---------- */

const filterQuery = (status) => (status === "all" ? {} : status === "open" ? { open: true } : { status });

export async function listAdminTickets(status = "open") {
    const filter = ADMIN_TICKET_FILTERS.includes(status) ? status : "open";
    await dbConnect();
    const [tickets, unreadCount, ...countList] = await Promise.all([
        SupportTicket.find(filterQuery(filter)).select("-messages.link").sort({ updatedAt: -1 }).limit(ADMIN_LIST_LIMIT).lean(),
        SupportTicket.countDocuments({ unreadByAdmin: true }),
        ...ADMIN_TICKET_FILTERS.map((f) => SupportTicket.countDocuments(filterQuery(f))),
    ]);
    return {
        filter,
        tickets: tickets.map(adminTicketRow),
        unreadCount,
        counts: Object.fromEntries(ADMIN_TICKET_FILTERS.map((f, i) => [f, countList[i]])),
    };
}

export async function getAdminTicket(id) {
    if (!validId(id)) throw new TicketError(404, "Ticket not found.");
    await dbConnect();
    const t = await SupportTicket.findById(id).lean();
    if (!t) throw new TicketError(404, "Ticket not found.");
    if (t.unreadByAdmin) {
        await SupportTicket.updateOne({ _id: t._id }, { $set: { unreadByAdmin: false } });
        t.unreadByAdmin = false;
    }
    return t;
}

// { status?: "in_progress" | "replied" | "completed", body?, link? }. A reply without a status marks it "replied".
// Completed tickets are final (no reopening): 409.
export async function adminUpdateTicket(id, input = {}, adminName = "") {
    const hasMessage = cleanBody(input.body) !== "" || cleanLink(input.link) !== "";
    const status = input.status ? String(input.status) : "";
    if (status && !ADMIN_SET_STATUSES.includes(status)) throw new TicketError(400, "Unknown status.");
    if (!hasMessage && !status) throw new TicketError(400, "Write a reply or pick a status.");
    if (hasMessage) {
        const errors = messageErrors(input);
        if (Object.keys(errors).length) throw new TicketError(400, "Please check the highlighted fields.", { errors });
    }
    if (!validId(id)) throw new TicketError(404, "Ticket not found.");
    await dbConnect();
    const current = await SupportTicket.findById(id).lean();
    if (!current) throw new TicketError(404, "Ticket not found.");
    if (!current.open) throw new TicketError(409, "This ticket is completed and can't be changed.");

    const next = status || "replied";
    const now = new Date();
    const set = { status: next, unreadByAdmin: false };
    if (hasMessage || next === "completed") set.unreadByCustomer = true;
    if (next === "completed") Object.assign(set, { open: false, completedAt: now, completedBy: "admin" });
    const update = { $set: set };
    const message = hasMessage
        ? { senderRole: "admin", senderName: String(adminName || TEAM_NAME).trim().slice(0, 120), body: cleanBody(input.body), link: cleanLink(input.link), createdAt: now }
        : null;
    if (message) update.$push = { messages: message };

    const t = await SupportTicket.findOneAndUpdate({ _id: current._id, open: true }, update, { new: true }).lean();
    if (!t) throw new TicketError(409, "This ticket is completed and can't be changed.");

    const url = dashboardUrl();
    sendLater([
        message && t.clientEmail ? { to: t.clientEmail, ...mails.customerTicketReplyEmail({ ticket: t, message, url }) } : null,
        next === "completed" && t.clientEmail ? { to: t.clientEmail, ...mails.customerTicketCompletedEmail({ ticket: t, url }) } : null,
    ]);
    return t;
}

// admin → Clients → one customer: a short read-only list
export async function clientTicketSummaries(clientId, limit = 20) {
    const list = await SupportTicket.find({ clientId: String(clientId) }).select("-messages").sort({ createdAt: -1 }).limit(limit).lean();
    return list.map((t) => ({ id: String(t._id), ticketNumber: t.ticketNumber, subject: t.subject, category: t.category, status: t.status, unreadByAdmin: Boolean(t.unreadByAdmin), createdAt: t.createdAt, updatedAt: t.updatedAt }));
}
