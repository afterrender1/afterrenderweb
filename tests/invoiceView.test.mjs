// Customer invoice PDF (GET /api/dashboard/invoices/[id]): a download by default, opened in the browser with ?view=1
// or ?inline=1. The owner check is the same either way: signed out → 401, someone else's invoice or a bad id → 404.
// In-memory store: no MongoDB.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { ObjectId } from "mongodb";
import PaymentRequest from "@/app/models/PaymentRequest";
import Counter from "@/app/models/Counter";
import { memoryModel } from "./support/memoryStore.mjs";
import { authState } from "@/app/lib/auth";
import { GET } from "@/app/api/dashboard/invoices/[id]/route";
import { nextInvoiceNumber } from "@/app/lib/billing";

const stores = [PaymentRequest, Counter].map(memoryModel);
const OWNER = { id: String(new ObjectId()), email: "owner@example.test", name: "Owner", emailVerified: true };

beforeEach(() => {
    for (const s of stores) s.clear();
    authState.reset();
});

const invoice = async (userId = OWNER.id, email = OWNER.email) =>
    PaymentRequest.create({
        firstName: "Owen",
        lastName: "Er",
        email,
        phone: "-",
        userId,
        itemType: "package",
        itemId: "short1",
        itemName: "1 short video",
        basePrice: 15,
        unitPrice: 15,
        total: 15,
        status: "paid",
        paidAt: new Date(),
        invoiceNumber: await nextInvoiceNumber(),
    });

const call = (id, query = "") => GET(new Request(`http://localhost/api/dashboard/invoices/${id}${query}`), { params: Promise.resolve({ id }) });

test("default request downloads the PDF (attachment)", async () => {
    authState.session = { user: OWNER };
    const r = await invoice();
    const res = await call(String(r._id));
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-type"), "application/pdf");
    assert.match(res.headers.get("content-disposition"), /^attachment; filename="AfterRender-[A-Za-z0-9-]+\.pdf"$/);
    assert.equal(res.headers.get("cache-control"), "private, no-store");
});

test("?view=1 and ?inline=1 open the PDF in the browser (inline); other values still download", async () => {
    authState.session = { user: OWNER };
    const r = await invoice();
    for (const q of ["?view=1", "?inline=1"]) {
        const res = await call(String(r._id), q);
        assert.equal(res.status, 200);
        assert.match(res.headers.get("content-disposition"), /^inline; filename="AfterRender-[A-Za-z0-9-]+\.pdf"$/);
    }
    const other = await call(String(r._id), "?view=yes");
    assert.match(other.headers.get("content-disposition"), /^attachment;/);
});

test("?view=1 keeps the owner checks: signed out 401, another customer's invoice or a bad id 404", async () => {
    const mine = await invoice();
    const theirs = await invoice(String(new ObjectId()), "someone@example.test");

    assert.equal((await call(String(mine._id), "?view=1")).status, 401);

    authState.session = { user: OWNER };
    assert.equal((await call(String(theirs._id), "?view=1")).status, 404);
    assert.equal((await call("not-an-id", "?view=1")).status, 404);
    assert.equal((await call(String(new ObjectId()), "?view=1")).status, 404);
});
