// Customer profile contact details (PATCH /api/dashboard/profile): signed-in customers save their own phone and
// Instagram; email and member-since are never accepted; bad input is rejected with field errors; the onboarding
// Instagram follows the profile. In-memory store: no MongoDB.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import CustomerProfile from "@/app/models/CustomerProfile";
import Onboarding from "@/app/models/Onboarding";
import { memoryModel } from "./support/memoryStore.mjs";
import { authState } from "@/app/lib/auth";
import { PATCH } from "@/app/api/dashboard/profile/route";
import { validateContact, validateName } from "@/app/lib/profile";

const stores = [CustomerProfile, Onboarding].map(memoryModel);
const ME = { id: "u-me", email: "me@example.test", name: "Me", emailVerified: true };

beforeEach(() => {
    for (const s of stores) s.clear();
    authState.reset();
});

const patch = (body) =>
    PATCH(new Request("http://localhost/api/dashboard/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: typeof body === "string" ? body : JSON.stringify(body) }));

test("signed out: 401 and nothing saved", async () => {
    const res = await patch({ phone: "+1 555 123 4567" });
    assert.equal(res.status, 401);
    assert.equal(await CustomerProfile.countDocuments({}), 0);
});

test("saves the signed-in customer's own phone and Instagram (normalized), and updates them later", async () => {
    authState.session = { user: ME };
    let res = await patch({ phone: " +1 (555) 123-4567 ", instagram: "https://instagram.com/My.Handle/" });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body.profile, { phone: "+1 (555) 123-4567", instagram: "My.Handle" });

    res = await patch({ phone: "", instagram: "@other_one" });
    assert.equal(res.status, 200);
    const rows = await CustomerProfile.find({}).lean();
    assert.equal(rows.length, 1);
    assert.equal(rows[0].userId, "u-me");
    assert.equal(rows[0].phone, "");
    assert.equal(rows[0].instagram, "other_one");
});

test("email, userId and member-since in the body are ignored", async () => {
    authState.session = { user: ME };
    const res = await patch({ phone: "5551234567", email: "evil@example.test", userId: "someone-else", createdAt: "2001-01-01" });
    assert.equal(res.status, 200);
    const rows = await CustomerProfile.find({}).lean();
    assert.equal(rows.length, 1);
    assert.equal(rows[0].userId, "u-me");
    assert.equal(rows[0].email, undefined);
    assert.notEqual(String(rows[0].createdAt).slice(0, 4), "2001");
});

test("bad phone or handle: 400 with field errors, nothing saved", async () => {
    authState.session = { user: ME };
    const res = await patch({ phone: "call me", instagram: "not a handle!" });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.ok(body.errors.phone);
    assert.ok(body.errors.instagram);
    assert.equal(await CustomerProfile.countDocuments({}), 0);

    assert.equal((await patch("not json")).status, 400);
});

test("the onboarding Instagram follows the profile (own record only)", async () => {
    authState.session = { user: ME };
    const base = { email: "x@example.test", wantsShorts: true, wantsLongForm: false, wantsShortsFromLong: false, driveLink: "https://drive.google.com/x", instagram: "old" };
    await Onboarding.create({ userId: "u-me", ...base });
    await Onboarding.create({ userId: "u-other", ...base });
    await patch({ instagram: "new_handle" });
    assert.equal((await Onboarding.findOne({ userId: "u-me" }).lean()).instagram, "new_handle");
    assert.equal((await Onboarding.findOne({ userId: "u-other" }).lean()).instagram, "old");
});

test("validation rules match checkout", () => {
    assert.equal(validateName(" A "), "Enter your full name.");
    assert.equal(validateName("Sam Lee"), "");
    assert.ok(validateName("x".repeat(61)));
    assert.deepEqual(validateContact({ phone: "123" }).errors, { phone: "Enter a valid phone number." });
    assert.deepEqual(validateContact({}).errors, {});
});
