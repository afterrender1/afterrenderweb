// Development safeguards: MAIL_MODE=log, the Cloudinary development namespace and the local cron guard.
// Each test also checks that production (no development settings) behaves exactly as before.
import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { transport } from "nodemailer";
// The real mailer (the "@/app/lib/mailer" alias is stubbed for route tests); its nodemailer is the stub
import { createTransport, mailLogMode, sendMail } from "../app/lib/mailer.js";
import { canModifyPublicId, cloudinaryNamespace, uploadFolder } from "@/app/lib/cloudinaryNamespace";
import cloudinary from "@/app/lib/cloudinary";
import { POST as uploadSignature } from "@/app/api/admin/upload-signature/route";

const { resolveTarget, localDevelopmentEnv, PRODUCTION_URL } = createRequire(import.meta.url)("../scripts/cron.js");

const saved = { ...process.env };
let logged = [];
const originalInfo = console.info;
beforeEach(() => {
    for (const k of ["MAIL_MODE", "CLOUDINARY_NAMESPACE", "APP_ENV", "SITE_URL", "BETTER_AUTH_URL", "CRON_SECRET"]) delete process.env[k];
    process.env.EMAIL_USER = "team@example.test";
    process.env.EMAIL_PASS = "test-only";
    transport.sent.length = 0;
    transport.fail = false;
    logged = [];
    console.info = (...args) => logged.push(args.join(" "));
});
afterEach(() => {
    console.info = originalInfo;
    process.env = { ...saved };
});

/* ---------- MAIL_MODE=log ---------- */

const accessEmail = {
    to: "customer@example.test",
    cc: ["team@example.test"],
    subject: "Your AfterRender login",
    text: "Email: customer@example.test\nPassword: Sup3r-Secret-Pass\nReset: https://example.test/reset-password?token=abc123TOKEN",
    html: "<p>Password: Sup3r-Secret-Pass</p>",
};

test("MAIL_MODE=log: sendMail reports delivery, sends nothing and logs no body, password or token", async () => {
    process.env.MAIL_MODE = "log";
    delete process.env.EMAIL_PASS; // works even without credentials
    assert.equal(mailLogMode(), true);
    await sendMail(accessEmail);
    assert.equal(transport.sent.length, 0);
    assert.equal(logged.length, 1);
    assert.match(logged[0], /not sent \(MAIL_MODE=log\)/);
    assert.match(logged[0], /customer@example\.test/);
    assert.match(logged[0], /Your AfterRender login/);
    assert.doesNotMatch(logged[0], /Sup3r-Secret-Pass|abc123TOKEN|reset-password/);
});

test("MAIL_MODE=log: routes' own transports are simulated too, with a nodemailer-like result", async () => {
    process.env.MAIL_MODE = "LOG ";
    const info = await createTransport({ service: "gmail", auth: { user: "x", pass: "y" } }).sendMail({ ...accessEmail, to: { name: "Sam", address: "sam@example.test" } });
    assert.equal(transport.sent.length, 0);
    assert.match(info.messageId, /@mail-log\.local>$/);
    assert.deepEqual(info.accepted, ["sam@example.test", "team@example.test"]);
    assert.deepEqual(info.rejected, []);
    assert.doesNotMatch(logged.join("\n"), /Sup3r-Secret-Pass|abc123TOKEN/);
});

test("without MAIL_MODE (production) mail goes through nodemailer exactly as before", async () => {
    assert.equal(mailLogMode(), false);
    await createTransport({ service: "gmail" }).sendMail(accessEmail);
    await sendMail(accessEmail);
    assert.equal(transport.sent.length, 2);
    assert.equal(logged.length, 0);
});

/* ---------- Cloudinary namespace ---------- */

test("production keeps its folders and may modify any asset", () => {
    process.env.NODE_ENV = "production";
    assert.equal(cloudinaryNamespace(), "");
    assert.equal(uploadFolder("blogs"), "blogs");
    assert.equal(canModifyPublicId("avatars/abc"), true);
});

test("development uploads go under afterrender-dev and can't touch anything outside it", () => {
    process.env.NODE_ENV = "development";
    assert.equal(uploadFolder("blogs"), "afterrender-dev/blogs");
    assert.equal(uploadFolder("avatars"), "afterrender-dev/avatars");
    assert.equal(canModifyPublicId("avatars/abc"), false);
    assert.equal(canModifyPublicId("afterrender-devX/avatars/abc"), false);
    assert.equal(canModifyPublicId("afterrender-dev/avatars/abc"), true);
});

test("CLOUDINARY_NAMESPACE also applies to a local production build, and must be a plain folder name", () => {
    process.env.NODE_ENV = "production";
    process.env.CLOUDINARY_NAMESPACE = "/afterrender-dev/";
    assert.equal(uploadFolder("events"), "afterrender-dev/events");
    assert.equal(canModifyPublicId("events/real"), false);
    process.env.CLOUDINARY_NAMESPACE = "../events";
    assert.throws(() => cloudinaryNamespace(), /may only contain/);
});

const signRequest = (body) => uploadSignature(new Request("https://example.test/api/admin/upload-signature", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));

test("signed browser uploads: the namespaced folder is what gets signed in development; unchanged in production", async () => {
    Object.assign(process.env, { CLOUDINARY_CLOUD_NAME: "demo", CLOUDINARY_API_KEY: "key", CLOUDINARY_API_SECRET: "secret" });
    process.env.NODE_ENV = "development";
    const dev = await (await signRequest({ folder: "portfolio" })).json();
    assert.equal(dev.folder, "afterrender-dev/portfolio");
    assert.equal(dev.signature, cloudinary.utils.api_sign_request({ folder: "afterrender-dev/portfolio", timestamp: dev.timestamp }, "secret"));
    // A signature for the real folder is not what was issued
    assert.notEqual(dev.signature, cloudinary.utils.api_sign_request({ folder: "portfolio", timestamp: dev.timestamp }, "secret"));
    assert.equal((await signRequest({ folder: "../avatars" })).status, 400);

    process.env.NODE_ENV = "production";
    const prod = await (await signRequest({ folder: "portfolio" })).json();
    assert.equal(prod.folder, "portfolio");
});

/* ---------- Cron ---------- */

test("production cron target is unchanged", () => {
    assert.deepEqual(resolveTarget({ CRON_SECRET: "s" }, null), { base: PRODUCTION_URL, secret: "s" });
    assert.deepEqual(resolveTarget({ SITE_URL: "https://www.afterrender.com/", CRON_SECRET: "s" }, null), { base: "https://www.afterrender.com", secret: "s" });
});

test("development cron only calls localhost and never falls back to the production site", () => {
    const devFile = { APP_ENV: "development", BETTER_AUTH_URL: "http://localhost:3000", CRON_SECRET: "local" };
    assert.deepEqual(resolveTarget({}, devFile), { base: "http://localhost:3000", secret: "local" });
    assert.match(resolveTarget({ SITE_URL: "https://www.afterrender.com" }, devFile).error, /Refusing to call www\.afterrender\.com/);
    assert.match(resolveTarget({ APP_ENV: "development" }, null).error, /needs SITE_URL or BETTER_AUTH_URL/);
    assert.match(resolveTarget({ APP_ENV: "development", BETTER_AUTH_URL: "https://afterrender.com" }, null).error, /Refusing/);
});

test(".env.local marks development only with APP_ENV=development", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cron-env-"));
    const file = path.join(dir, ".env.local");
    fs.writeFileSync(file, 'APP_ENV="development"\r\nBETTER_AUTH_URL=http://localhost:3000\r\n');
    assert.equal(localDevelopmentEnv(file).BETTER_AUTH_URL, "http://localhost:3000");
    fs.writeFileSync(file, "BETTER_AUTH_URL=https://www.afterrender.com\n");
    assert.equal(localDevelopmentEnv(file), null);
    assert.equal(localDevelopmentEnv(path.join(dir, "missing")), null);
    fs.rmSync(dir, { recursive: true });
});
