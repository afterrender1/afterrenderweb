// Admin works videos like an editor (POST /api/admin/videos/[id]/action): start, deliver, undo, unstart and
// "mark delivered", on assigned and unassigned videos. Same counters, $15 refund window and activity log as the editor.
// In-memory store: no MongoDB. Emails go to the mailer stub.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import VideoRequest from "@/app/models/VideoRequest";
import PaymentRequest from "@/app/models/PaymentRequest";
import Activity from "@/app/models/Activity";
import Counter from "@/app/models/Counter";
import { memoryModel } from "./support/memoryStore.mjs";
import { sent } from "@/app/lib/mailer";
import { POST as action } from "@/app/api/admin/videos/[id]/action/route";
import { PATCH as adminPatch } from "@/app/api/admin/videos/[id]/route";
import { editorAction, editorVideo, adminVideo } from "@/app/lib/videos";
import { nextInvoiceNumber } from "@/app/lib/billing";
import { refundDeadline } from "@/app/lib/testEdit";

const stores = [VideoRequest, PaymentRequest, Activity, Counter].map(memoryModel);

beforeEach(() => {
    for (const s of stores) s.clear();
    sent.length = 0;
    globalThis.__testAdminRequest = undefined;
    globalThis.__testAdminSession = { user: { email: "admin@example.test", name: "Ops" } };
});

const EDITOR = { id: "ed-1", name: "Eddie" };
const video = (extra = {}) =>
    VideoRequest.create({
        batchId: "b1",
        clientId: "c-1",
        clientEmail: "client@example.test",
        clientName: "Cleo",
        title: "Spring reel",
        format: "short",
        footageLink: "https://drive.example/f",
        dueAt: new Date(Date.now() + 86400000),
        planRef: { kind: "subscription", id: "sub-1", planId: "ads_standard", name: "Standard" },
        ...extra,
    });
const pack = async () =>
    PaymentRequest.create({ firstName: "Cleo", lastName: "C", email: "client@example.test", phone: "-", basePrice: 179, unitPrice: 179, total: 179, invoiceNumber: await nextInvoiceNumber(), itemType: "package", itemId: "ads_standard_5", billingCycle: "One-time payment", itemName: "Standard · 5 videos", status: "paid", videosDelivered: 0 });

const run = (id, body) => action(new Request(`http://localhost/api/admin/videos/${id}/action`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }), { params: Promise.resolve({ id: String(id) }) });
const ok = async (id, body) => {
    const res = await run(id, body);
    const data = await res.json();
    assert.equal(res.status, 200, `${body.action}: ${data.error}`);
    return data.video;
};
const LINK = "https://frame.example/v1";

test("admin routes need the admin", async () => {
    const v = await video();
    globalThis.__testAdminRequest = false;
    assert.equal((await run(v._id, { action: "start" })).status, 401);
    const patch = await adminPatch(new Request(`http://localhost/api/admin/videos/${v._id}`, { method: "PATCH", body: JSON.stringify({ status: "cancelled" }) }), { params: Promise.resolve({ id: String(v._id) }) });
    assert.equal(patch.status, 401);
    assert.equal((await VideoRequest.findById(v._id).lean()).status, "queued");
});

for (const assigned of [false, true]) {
    test(`admin start → deliver → undo on an ${assigned ? "assigned" : "unassigned"} video`, async () => {
        const v = await video(assigned ? { editorId: EDITOR.id, editorName: EDITOR.name } : {});
        let out = await ok(v._id, { action: "start" });
        assert.equal(out.status, "editing");
        assert.ok(out.startedAt);
        assert.equal(sent.filter((m) => /Editing started/.test(m.subject)).length, 1);

        out = await ok(v._id, { action: "deliver", link: LINK, note: "First cut" });
        assert.equal(out.status, "review");
        assert.equal(out.versions.length, 1);
        assert.equal(out.deliveryLink, LINK);
        assert.ok(out.firstDeliveredAt && out.reviewAt);
        const row = await VideoRequest.findById(v._id).lean();
        assert.equal(row.versions[0].by, "admin");
        assert.equal(row.editorId, assigned ? EDITOR.id : null);
        assert.equal(sent.filter((m) => /ready/i.test(m.subject)).length, 1);

        out = await ok(v._id, { action: "undo" });
        assert.equal(out.status, "editing");
        assert.equal(out.versions.length, 0);
        assert.equal(out.firstDeliveredAt, null);

        // Started by mistake: back to the queue (only before any delivery)
        out = await ok(v._id, { action: "undo" });
        assert.equal(out.status, "queued");
        // Starting again doesn't email the client a second time
        await ok(v._id, { action: "start" });
        assert.equal(sent.filter((m) => /Editing started/.test(m.subject)).length, 1);

        const log = (await Activity.find({}).lean()).map((a) => a.text);
        assert.ok(log.some((t) => t.startsWith("Ops (admin) started")));
        assert.ok(log.some((t) => t.startsWith("Ops (admin) delivered")));
        assert.ok(log.some((t) => t.startsWith("Ops (admin) undid")));
        const events = (await VideoRequest.findById(v._id).lean()).events.map((e) => [e.by, e.text]);
        assert.ok(events.some(([by, t]) => by === "admin" && /by the team/.test(t)));
    });
}

test("$15 test edit: admin delivery starts the 3-day refund window", async () => {
    const v = await video({ planRef: { kind: "test", id: "pr-test", planId: "test_edit", name: "$15 test edit" } });
    const out = await ok(v._id, { action: "deliver", link: LINK });
    const row = await VideoRequest.findById(v._id).lean();
    assert.ok(row.firstDeliveredAt);
    assert.equal(new Date(out.refundUntil).getTime(), refundDeadline(row.firstDeliveredAt).getTime());
    // A second version keeps the first delivery date
    await VideoRequest.updateOne({ _id: v._id }, { $set: { status: "changes" } });
    await ok(v._id, { action: "deliver", link: "https://frame.example/v2" });
    assert.equal(new Date((await VideoRequest.findById(v._id).lean()).firstDeliveredAt).getTime(), new Date(row.firstDeliveredAt).getTime());
});

test("video pack: deliver + undo + deliver counts the video once", async () => {
    const p = await pack();
    const v = await video({ planRef: { kind: "package", id: String(p._id), planId: "ads_standard_5", name: "Standard · 5 videos" } });
    const delivered = async () => (await PaymentRequest.findById(p._id).lean()).videosDelivered;
    await ok(v._id, { action: "deliver", link: LINK });
    assert.equal(await delivered(), 1);
    await ok(v._id, { action: "undo" });
    assert.equal(await delivered(), 0);
    await ok(v._id, { action: "deliver", link: LINK });
    assert.equal((await run(v._id, { action: "deliver", link: LINK })).status, 409);
    assert.equal(await delivered(), 1);
    // A second version doesn't count again either
    await VideoRequest.updateOne({ _id: v._id }, { $set: { status: "changes" } });
    await ok(v._id, { action: "deliver", link: "https://frame.example/v2" });
    assert.equal(await delivered(), 1);
    assert.equal((await VideoRequest.findById(v._id).lean()).counted, true);
});

test("mark delivered: only from review", async () => {
    const v = await video();
    let res = await run(v._id, { action: "complete" });
    assert.equal(res.status, 409);
    await ok(v._id, { action: "deliver", link: LINK });
    const out = await ok(v._id, { action: "complete" });
    assert.equal(out.status, "delivered");
    assert.ok(out.deliveredAt);
    res = await run(v._id, { action: "complete" });
    assert.equal(res.status, 409);
    res = await run(v._id, { action: "deliver", link: LINK });
    assert.equal(res.status, 409);
    assert.match((await res.json()).error, /already delivered/);
});

test("bad input: javascript: link 400, cancelled video 409, unknown action 400, bad id 404", async () => {
    const v = await video();
    for (const link of ["javascript:alert(1)", "not a link", "", "ftp://x.example/a"]) {
        const res = await run(v._id, { action: "deliver", link });
        assert.equal(res.status, 400, link);
    }
    assert.equal((await VideoRequest.findById(v._id).lean()).versions.length, 0);
    await VideoRequest.updateOne({ _id: v._id }, { $set: { status: "cancelled" } });
    let res = await run(v._id, { action: "deliver", link: LINK });
    assert.equal(res.status, 409);
    assert.match((await res.json()).error, /cancelled/);
    assert.equal((await run(v._id, { action: "start" })).status, 409);
    assert.equal((await run(v._id, { action: "undo" })).status, 409);
    assert.equal((await run(v._id, { action: "explode" })).status, 400);
    assert.equal((await run("nope", { action: "start" })).status, 404);
});

test("editors stay isolated: only their own videos, and no prices or refund state", async () => {
    const v = await video({ editorId: EDITOR.id, editorName: EDITOR.name, planRef: { kind: "test", id: "pr-test", planId: "test_edit", name: "$15 test edit" }, refund: "requested" });
    await assert.rejects(editorAction({ id: "ed-2", name: "Other" }, String(v._id), "start"), (e) => e.status === 404);
    const updated = await editorAction(EDITOR, String(v._id), "start");
    const shape = editorVideo(updated);
    assert.equal("refund" in shape, false);
    assert.equal("refundUntil" in shape, false);
    assert.equal(JSON.stringify(shape).match(/price|total|unitPrice/i), null);
    assert.equal(adminVideo(updated).refund, "requested");
    // The editor's own steps are still logged as the editor
    assert.ok((await Activity.find({}).lean()).some((a) => a.text === `Eddie started "Spring reel"` && a.editorId === EDITOR.id));
});
