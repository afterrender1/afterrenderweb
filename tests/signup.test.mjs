// app/lib/signup.js: email code → verify → create account, against the Better Auth stub and the mail stub
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { auth, authState } from "@/app/lib/auth";
import { sent, mailControl } from "@/app/lib/mailer";
import { sendSignupCode, verifySignupCode, createSignupAccount, SignupError, SIGNUP_CODE } from "@/app/lib/signup";

// Test-only secret (codes are hashed with it; without one, sign-up codes are disabled)
const TEST_SECRET = "test-only-signup-secret";
process.env.BETTER_AUTH_SECRET = TEST_SECRET;
const ctx = await auth.$context;
const EMAIL = "new.client@example.com";
const codeFrom = (mail) => mail.text.match(/code: (\d{6})/)[1];
const wrong = (code) => String((Number(code) + 1) % 1e6).padStart(6, "0");
const rejects = (promise, status, pattern) =>
    assert.rejects(promise, (err) => err instanceof SignupError && err.status === status && (!pattern || pattern.test(err.message)));

beforeEach(() => {
    authState.reset();
    sent.length = 0;
    mailControl.fail = false;
});

test("happy path: code by email, verify, create a verified customer with a hashed password", async () => {
    const res = await sendSignupCode(ctx, "  New.Client@Example.com ");
    assert.equal(res.email, EMAIL);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].to, EMAIL);
    const code = codeFrom(sent[0]);
    assert.match(code, /^\d{6}$/);
    // Only a hash is stored, never the code
    assert.ok(![...authState.verifications.values()][0].value.includes(code));

    await verifySignupCode(ctx, EMAIL, code);
    await createSignupAccount(ctx, { email: EMAIL, code, name: "  Jane   Cooper ", password: "a-good-password" });

    const user = authState.users.get(EMAIL);
    assert.equal(user.name, "Jane Cooper");
    assert.equal(user.role, "customer");
    assert.equal(user.emailVerified, true);
    assert.equal(authState.passwords.get(user.id), "hash:a-good-password");
    assert.equal(authState.verifications.size, 0, "the code is used up");
    await rejects(createSignupAccount(ctx, { email: EMAIL, code, name: "Jane", password: "a-good-password" }), 400);
});

test("existing account: same answer, a 'log in instead' email, no code and no new account", async () => {
    authState.users.set(EMAIL, { id: "u-old", email: EMAIL, name: "Old", role: "customer" });
    const res = await sendSignupCode(ctx, EMAIL);
    assert.equal(res.email, EMAIL);
    assert.match(sent[0].subject, /already have an AfterRender account/);
    assert.doesNotMatch(sent[0].text, /code: \d{6}/);
    await rejects(verifySignupCode(ctx, EMAIL, "123456"), 400);
    assert.deepEqual(authState.calls, []);
});

test("admin email never gets a sign-up code", async () => {
    authState.users.set("boss@example.com", { id: "u-admin", email: "boss@example.com", name: "Admin", role: "admin" });
    await sendSignupCode(ctx, "boss@example.com");
    assert.doesNotMatch(sent[0].text, /code: \d{6}/);
});

test("no BETTER_AUTH_SECRET: no code is issued (no built-in fallback key)", async () => {
    delete process.env.BETTER_AUTH_SECRET;
    try {
        await assert.rejects(sendSignupCode(ctx, EMAIL), /BETTER_AUTH_SECRET is not set/);
        assert.equal(sent.length, 0);
        assert.equal(authState.verifications.size, 0);
    } finally {
        process.env.BETTER_AUTH_SECRET = TEST_SECRET;
    }
});

test("parallel wrong guesses can't get past the try limit, and the code is gone after", async () => {
    await sendSignupCode(ctx, EMAIL);
    const code = codeFrom(sent[0]);
    // 30 guesses at once, the right code among them after the first 10 wrong ones
    const guesses = Array.from({ length: 30 }, (_, i) => (i === 10 ? code : String((Number(code) + 1 + i) % 1e6).padStart(6, "0")));
    const results = await Promise.allSettled(guesses.map((g) => verifySignupCode(ctx, EMAIL, g)));
    assert.ok(results.every((r) => r.status === "rejected"), "the right code arrived after the tries were used up: refused");
    assert.ok(results.some((r) => /Too many wrong tries/.test(r.reason.message)));
    assert.equal(authState.verifications.size, 0, "the code is deleted");
    await rejects(verifySignupCode(ctx, EMAIL, code), 400);
});

test("wrong codes use up tries; the 5th wrong try deletes the code", async () => {
    await sendSignupCode(ctx, EMAIL);
    const code = codeFrom(sent[0]);
    for (let i = 1; i < SIGNUP_CODE.maxAttempts; i++) await rejects(verifySignupCode(ctx, EMAIL, wrong(code)), 400, /isn't right/);
    await rejects(verifySignupCode(ctx, EMAIL, wrong(code)), 400, /Too many wrong tries/);
    await rejects(verifySignupCode(ctx, EMAIL, code), 400, /isn't right/);
});

test("expired code is refused", async () => {
    const t0 = Date.now();
    await sendSignupCode(ctx, EMAIL, t0);
    const code = codeFrom(sent[0]);
    await rejects(verifySignupCode(ctx, EMAIL, code, t0 + SIGNUP_CODE.ttlMs + 1), 400);
});

test("resend: wait a minute between codes, at most 5, and only the newest code works", async () => {
    const t0 = Date.now();
    await sendSignupCode(ctx, EMAIL, t0);
    await rejects(sendSignupCode(ctx, EMAIL, t0 + 10_000), 429, /wait 50 seconds/);
    for (let i = 1; i < SIGNUP_CODE.maxSends; i++) await sendSignupCode(ctx, EMAIL, t0 + i * SIGNUP_CODE.resendMs);
    await rejects(sendSignupCode(ctx, EMAIL, t0 + SIGNUP_CODE.maxSends * SIGNUP_CODE.resendMs), 429, /Too many codes/);

    const first = codeFrom(sent[0]);
    const last = codeFrom(sent.at(-1));
    if (first !== last) await rejects(verifySignupCode(ctx, EMAIL, first, t0 + 5 * SIGNUP_CODE.resendMs), 400);
    await verifySignupCode(ctx, EMAIL, last, t0 + 5 * SIGNUP_CODE.resendMs);
});

test("invalid input is rejected before anything is stored or sent", async () => {
    await rejects(sendSignupCode(ctx, "not-an-email"), 400);
    await rejects(sendSignupCode(ctx, ""), 400);
    assert.equal(sent.length, 0);
    assert.equal(authState.verifications.size, 0);

    await sendSignupCode(ctx, EMAIL);
    const code = codeFrom(sent[0]);
    await assert.rejects(createSignupAccount(ctx, { email: EMAIL, code, name: "", password: "short" }), (err) => {
        assert.deepEqual(Object.keys(err.extra.errors).sort(), ["name", "password"]);
        return true;
    });
    // Field errors don't burn the code
    await createSignupAccount(ctx, { email: EMAIL, code, name: "Jane", password: "a-good-password" });
});

test("a failed email leaves no code behind", async () => {
    mailControl.fail = true;
    await rejects(sendSignupCode(ctx, EMAIL), 502);
    assert.equal(authState.verifications.size, 0);
});

test("account created in the meantime (e.g. by the team) → 409, no duplicate", async () => {
    await sendSignupCode(ctx, EMAIL);
    const code = codeFrom(sent[0]);
    authState.users.set(EMAIL, { id: "u-team", email: EMAIL, name: "Team-made", role: "customer" });
    await rejects(createSignupAccount(ctx, { email: EMAIL, code, name: "Jane", password: "a-good-password" }), 409);
    assert.ok(!authState.calls.includes("createUser"));
});
