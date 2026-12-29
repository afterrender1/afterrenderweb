// Support tickets: customers only see and change their own tickets, one open ticket at a time (also under parallel
// submits), the status flow, completed tickets are final, links must be http(s), admin routes need the admin.
// In-memory store: no MongoDB. Emails go to the mailer stub.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import SupportTicket from "@/app/models/SupportTicket";
import Counter from "@/app/models/Counter";
import { memoryModel } from "./support/memoryStore.mjs";
import { authState } from "@/app/lib/auth";
import { sent } from "@/app/lib/mailer";
import { GET as listMine, POST as openTicket } from "@/app/api/dashboard/tickets/route";
import { POST as replyRoute } from "@/app/api/dashboard/tickets/[id]/reply/route";
import { POST as closeRoute } from "@/app/api/dashboard/tickets/[id]/close/route";
import { GET as adminList } from "@/app/api/admin/tickets/route";
import { GET as adminGet, PATCH as adminPatch } from "@/app/api/admin/tickets/[id]/route";
import { cleanLink, ticketErrors } from "@/app/lib/ticketShared";
import { teamNewTicketEmail } from "@/app/lib/ticketEmails";

const stores = [SupportTicket, Counter].map(memoryModel);
let seq = 0;
// A fresh customer per test, so the in-memory rate limits never carry over
const customer = (name = "Sam Lee") => {
    seq += 1;
    return { id: `u-${seq}`, email: `c${seq}@example.test`, name, emailVerified: true };
};
const as = (user) => (authState.session = user ? { user } : null);

beforeEach(() => {
    for (const s of stores) s.clear();
    authState.reset();
    sent.length = 0;
    globalThis.__testAdminRequest = undefined;
});

const req = (url, method = "GET", body) =>
    new Request(`http://localhost${url}`, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
const ctx = (id) => ({ params: Promise.resolve({ id }) });
const NEW = { category: "video", subject: "Music is too loud", body: "Please lower the music on my last reel." };

const open = (body = NEW) => openTicket(req("/api/dashboard/tickets", "POST", body));
const reply = (id, body) => replyRoute(req(`/api/dashboard/tickets/${id}/reply`, "POST", body), ctx(id));
const close = (id) => closeRoute(req(`/api/dashboard/tickets/${id}/close`, "POST"), ctx(id));
const patch = (id, body) => adminPatch(req(`/api/admin/tickets/${id}`, "PATCH", body), ctx(id));

test("signed out: every customer route is 401", async () => {
    assert.equal((await listMine(req("/api/dashboard/tickets"))).status, 401);
    assert.equal((await open()).status, 401);
    assert.equal((await reply("0123456789abcdef01234567", { body: "hi" })).status, 401);
    assert.equal((await close("0123456789abcdef01234567")).status, 401);
    assert.equal(await SupportTicket.countDocuments({}), 0);
});

test("admin routes need the admin", async () => {
    globalThis.__testAdminRequest = false;
    assert.equal((await adminList(req("/api/admin/tickets"))).status, 401);
    assert.equal((await adminGet(req("/api/admin/tickets/x"), ctx("0123456789abcdef01234567"))).status, 401);
    assert.equal((await patch("0123456789abcdef01234567", { status: "completed" })).status, 401);
});

test("opening a ticket: numbered, owned by the session user, team emailed (escaped)", async () => {
    const me = as(customer("Sam <b>Lee</b>")).user;
    const res = await open({ ...NEW, subject: "  Music   <script>x</script> ", clientId: "someone-else", status: "completed" });
    assert.equal(res.status, 201);
    const { ticket } = await res.json();
    assert.equal(ticket.ticketNumber, "TK-00001");
    assert.equal(ticket.status, "submitted");
    assert.equal(ticket.messages.length, 1);
    const [row] = await SupportTicket.find({}).lean();
    assert.equal(row.clientId, me.id);
    assert.equal(row.clientEmail, me.email);
    assert.equal(row.unreadByAdmin, true);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].to, "team@example.test");
    assert.ok(!sent[0].html.includes("<script>") && !sent[0].html.includes("<b>Lee"));
    assert.ok(sent[0].html.includes("&lt;script&gt;"));
});

test("one open ticket at a time: 409, and allowed again once completed", async () => {
    as(customer());
    const first = (await (await open()).json()).ticket;
    const dup = await open({ ...NEW, subject: "Another thing" });
    assert.equal(dup.status, 409);
    assert.equal(await SupportTicket.countDocuments({}), 1);

    assert.equal((await close(first.id)).status, 200);
    const again = await open({ ...NEW, subject: "Another thing" });
    assert.equal(again.status, 201);
    assert.equal((await again.json()).ticket.ticketNumber, "TK-00002");
});

test("parallel double submit never creates two open tickets", async () => {
    as(customer());
    const results = await Promise.all([open(), open(), open()]);
    const codes = results.map((r) => r.status).sort();
    assert.deepEqual(codes, [201, 409, 409]);
    assert.equal(await SupportTicket.countDocuments({ open: true }), 1);
});

test("isolation: another customer can't read, reply to or close my ticket", async () => {
    const mine = as(customer()).user;
    const { ticket } = await (await open()).json();
    as(customer("Other"));
    assert.equal((await reply(ticket.id, { body: "sneaky" })).status, 404);
    assert.equal((await close(ticket.id)).status, 404);
    const theirs = await (await listMine(req("/api/dashboard/tickets"))).json();
    assert.equal(theirs.activeTicket, null);
    assert.deepEqual(theirs.history, []);
    const row = await SupportTicket.findById(ticket.id).lean();
    assert.equal(row.messages.length, 1);
    assert.equal(row.status, "submitted");
    assert.equal(row.clientId, mine.id);
    assert.equal((await reply("not-an-id", { body: "x" })).status, 404);
});

test("status flow: submitted → in_progress → replied → (customer reply) in_progress → completed", async () => {
    as(customer());
    const { ticket } = await (await open()).json();

    let res = await patch(ticket.id, { status: "in_progress" });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).ticket.status, "in_progress");

    sent.length = 0;
    res = await patch(ticket.id, { body: "We're on it, new version tonight.", link: "https://drive.google.com/x" });
    const replied = (await res.json()).ticket;
    assert.equal(replied.status, "replied");
    assert.equal(replied.unreadByCustomer, true);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].to, ticket && (await SupportTicket.findById(ticket.id).lean()).clientEmail);

    // The customer sees the unread reply (sidebar count), and viewing clears it
    let summary = await (await listMine(req("/api/dashboard/tickets?summary=1"))).json();
    assert.equal(summary.unreadCount, 1);
    const view = await (await listMine(req("/api/dashboard/tickets"))).json();
    assert.equal(view.activeTicket.status, "replied");
    assert.equal(view.activeTicket.messages[1].senderName, "AfterRender Team");
    summary = await (await listMine(req("/api/dashboard/tickets?summary=1"))).json();
    assert.equal(summary.unreadCount, 0);

    res = await reply(ticket.id, { body: "Thanks! One more tweak please." });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).ticket.status, "in_progress");
    assert.equal((await SupportTicket.findById(ticket.id).lean()).unreadByAdmin, true);

    // Opening it in admin clears the team's unread
    const full = await (await adminGet(req(`/api/admin/tickets/${ticket.id}`), ctx(ticket.id))).json();
    assert.equal(full.ticket.messages.length, 3);
    assert.equal((await SupportTicket.findById(ticket.id).lean()).unreadByAdmin, false);

    sent.length = 0;
    res = await patch(ticket.id, { status: "completed" });
    const done = (await res.json()).ticket;
    assert.equal(done.status, "completed");
    assert.equal(done.completedBy, "admin");
    assert.equal(sent.length, 1);
    assert.match(sent[0].subject, /resolved/);

    const after = await (await listMine(req("/api/dashboard/tickets"))).json();
    assert.equal(after.activeTicket, null);
    assert.equal(after.history.length, 1);
});

test("completed tickets are final: customer reply/close and admin edits are 409", async () => {
    as(customer());
    const { ticket } = await (await open()).json();
    assert.equal((await close(ticket.id)).status, 200);
    assert.equal((await SupportTicket.findById(ticket.id).lean()).completedBy, "customer");
    assert.equal((await reply(ticket.id, { body: "hello?" })).status, 409);
    assert.equal((await close(ticket.id)).status, 409);
    assert.equal((await patch(ticket.id, { body: "reopen?" })).status, 409);
    assert.equal((await patch(ticket.id, { status: "in_progress" })).status, 409);
});

test("admin list filters and counts", async () => {
    as(customer());
    const a = (await (await open()).json()).ticket;
    await close(a.id);
    as(customer());
    await open({ ...NEW, category: "billing", subject: "Invoice question" });
    const res = await adminList(req("/api/admin/tickets?status=all"));
    const data = await res.json();
    assert.equal(data.tickets.length, 2);
    assert.equal(data.counts.open, 1);
    assert.equal(data.counts.completed, 1);
    assert.equal(data.counts.submitted, 1);
    assert.equal(data.unreadCount, 2);
    const openOnly = await (await adminList(req("/api/admin/tickets"))).json();
    assert.equal(openOnly.tickets.length, 1);
    assert.equal(openOnly.tickets[0].messages, undefined);
    assert.equal((await patch(a.id, { status: "bogus" })).status, 400);
    assert.equal((await patch("0123456789abcdef01234567", { status: "replied" })).status, 404);
});

test("links must be http(s); bad input is 400 with field errors", async () => {
    as(customer());
    for (const link of ["javascript:alert(1)", "data:text/html,hi", "ftp://x.test/a", "not a url", "//evil.test"]) {
        const res = await open({ ...NEW, link });
        assert.equal(res.status, 400, link);
        assert.ok((await res.json()).errors.link);
    }
    let res = await open({ category: "nope", subject: "x", body: "  " });
    const body = await res.json();
    assert.equal(res.status, 400);
    assert.ok(body.errors.category && body.errors.subject && body.errors.body);
    assert.equal((await open({ ...NEW, body: "x".repeat(2001) })).status, 400);
    assert.equal(await SupportTicket.countDocuments({}), 0);

    res = await open({ ...NEW, link: "https://drive.google.com/file/1" });
    const { ticket } = await res.json();
    assert.equal(ticket.messages[0].link, "https://drive.google.com/file/1");
    assert.equal((await reply(ticket.id, { body: "see this", link: "javascript:void(0)" })).status, 400);
    assert.equal((await patch(ticket.id, { body: "here", link: "javascript:alert(1)" })).status, 400);

    assert.equal(cleanLink("http://example.test/a b"), null);
    assert.equal(cleanLink(""), "");
    assert.deepEqual(ticketErrors(NEW), {});
});

test("opening tickets is rate limited per customer", async () => {
    as(customer());
    const codes = [];
    for (let i = 0; i < 7; i++) {
        const res = await open();
        codes.push(res.status);
        const t = (await res.json()).ticket;
        if (t) await close(t.id);
    }
    assert.deepEqual(codes.slice(0, 5), [201, 201, 201, 201, 201]);
    assert.equal(codes[5], 429);
});

test("emails escape customer text", () => {
    const mail = teamNewTicketEmail({
        ticket: { ticketNumber: "TK-00009", clientName: "<img src=x>", clientEmail: "a@b.test", category: "other", subject: "\"><svg onload=1>" },
        message: { body: "<a href='javascript:1'>x</a>", link: "https://ok.test/?q=<x>" },
        url: "https://example.test/admin/tickets",
    });
    assert.ok(!/<img src=x>|<svg|<a href='javascript/.test(mail.html));
});
