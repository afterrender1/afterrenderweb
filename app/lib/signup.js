// Self sign-up with an email code. Server only.
//
// 1. send:   a 6-digit code is emailed (an email that already has an account gets a "log in instead" email,
//            and the response is the same, so the form never reveals who has an account)
// 2. verify: the code is checked (5 wrong tries and it's gone)
// 3. create: code checked again and consumed once, then the customer account is created with their password
//
// Codes live in Better Auth's own `verification` collection (no new collection), hashed with the auth secret.
// Better Auth's public sign-up endpoint stays disabled: accounts are only created here, after the code.
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { EMAIL_RE } from "@/app/lib/checkout";
import { passwordProblem } from "@/app/lib/account";
import { buildAccountExistsEmail, buildSignupCodeEmail } from "@/app/lib/accountEmails";
import { sendMail } from "@/app/lib/mailer";
import { appOrigin, loginUrl } from "@/app/lib/appUrl";

export const SIGNUP_CODE = {
    length: 6,
    ttlMs: 10 * 60 * 1000, // a code works for 10 minutes
    resendMs: 60 * 1000, // one new code per minute
    maxSends: 5, // codes per email until the last one expires
    maxAttempts: 5, // wrong tries per code
};
export const NAME_MAX = 80;

export class SignupError extends Error {
    constructor(status, message, extra = {}) {
        super(message);
        this.status = status;
        this.extra = extra;
    }
}

const WRONG_CODE = "That code isn't right or has expired. Check the email, or request a new code.";

const identifierFor = (email) => `signup-code:${email}`;
const hashCode = (email, code) => createHmac("sha256", process.env.BETTER_AUTH_SECRET || "afterrender-signup").update(`${email}:${code}`).digest("hex");
const sameHash = (a, b) => typeof a === "string" && typeof b === "string" && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

const parse = (row) => {
    try {
        return JSON.parse(row.value);
    } catch {
        return null;
    }
};

export const cleanEmail = (value) => String(value ?? "").trim().toLowerCase();
export const cleanName = (value) => String(value ?? "").replace(/\s+/g, " ").trim();
export const cleanCode = (value) => String(value ?? "").replace(/\D/g, "");

export function emailProblem(email) {
    if (!email) return "Enter your email.";
    if (email.length > 254 || !EMAIL_RE.test(email)) return "That doesn't look like an email address (name@example.com).";
    return null;
}

export function nameProblem(name) {
    if (!name) return "Enter your name.";
    if (name.length > NAME_MAX) return `Keep it under ${NAME_MAX} characters.`;
    return null;
}

// Step 1. `ctx` is Better Auth's context (await auth.$context).
export async function sendSignupCode(ctx, rawEmail, now = Date.now()) {
    const email = cleanEmail(rawEmail);
    const problem = emailProblem(email);
    if (problem) throw new SignupError(400, problem, { field: "email" });

    const adapter = ctx.internalAdapter;
    const identifier = identifierFor(email);
    const previous = await adapter.findVerificationValue(identifier);
    const prev = previous && new Date(previous.expiresAt).getTime() > now ? parse(previous) : null;

    if (prev) {
        const wait = Math.ceil((prev.sentAt + SIGNUP_CODE.resendMs - now) / 1000);
        if (wait > 0) throw new SignupError(429, `Please wait ${wait} seconds before asking for a new code.`, { retryAfter: wait });
        if (prev.sends >= SIGNUP_CODE.maxSends) throw new SignupError(429, "Too many codes for this email. Please try again in 10 minutes.");
    }

    const existing = await adapter.findUserByEmail(email);
    const code = existing?.user ? null : String(randomInt(0, 10 ** SIGNUP_CODE.length)).padStart(SIGNUP_CODE.length, "0");
    const value = { hash: code ? hashCode(email, code) : null, attempts: 0, sends: (prev?.sends || 0) + 1, sentAt: now };

    await adapter.deleteVerificationByIdentifier(identifier);
    await adapter.createVerificationValue({ identifier, value: JSON.stringify(value), expiresAt: new Date(now + SIGNUP_CODE.ttlMs) });

    const mail = code
        ? buildSignupCodeEmail({ code, minutes: SIGNUP_CODE.ttlMs / 60000 })
        : buildAccountExistsEmail({ loginUrl: loginUrl(), resetUrl: `${appOrigin()}/forgot-password` });
    try {
        await sendMail({ to: email, ...mail });
    } catch (err) {
        await adapter.deleteVerificationByIdentifier(identifier).catch(() => {});
        console.error("Sign-up code email failed:", err);
        throw new SignupError(502, "We couldn't send the email just now. Please try again in a moment.");
    }
    return { email, resendIn: SIGNUP_CODE.resendMs / 1000 };
}

// Checks the code; a wrong one uses up a try. Returns the stored row (needed to consume it in step 3).
async function checkCode(adapter, email, rawCode, now) {
    const code = cleanCode(rawCode);
    if (code.length !== SIGNUP_CODE.length) throw new SignupError(400, `Enter the ${SIGNUP_CODE.length}-digit code from the email.`, { field: "code" });

    const identifier = identifierFor(email);
    const row = await adapter.findVerificationValue(identifier);
    const data = row && new Date(row.expiresAt).getTime() > now ? parse(row) : null;
    if (!data?.hash) throw new SignupError(400, WRONG_CODE, { field: "code" });

    if (!sameHash(data.hash, hashCode(email, code))) {
        const attempts = data.attempts + 1;
        if (attempts >= SIGNUP_CODE.maxAttempts) {
            await adapter.deleteVerificationByIdentifier(identifier);
            throw new SignupError(400, "Too many wrong tries. Request a new code.", { field: "code", expired: true });
        }
        await adapter.updateVerificationByIdentifier(identifier, { value: JSON.stringify({ ...data, attempts }) });
        throw new SignupError(400, WRONG_CODE, { field: "code" });
    }
    return row;
}

// Step 2
export async function verifySignupCode(ctx, rawEmail, rawCode, now = Date.now()) {
    const email = cleanEmail(rawEmail);
    if (emailProblem(email)) throw new SignupError(400, "Start again with your email.", { restart: true });
    await checkCode(ctx.internalAdapter, email, rawCode, now);
    return { email };
}

// Step 3: creates the customer account (role "customer" by default, email verified by the code)
export async function createSignupAccount(ctx, input = {}, now = Date.now()) {
    const email = cleanEmail(input.email);
    const name = cleanName(input.name);
    const password = String(input.password ?? "");
    if (emailProblem(email)) throw new SignupError(400, "Start again with your email.", { restart: true });

    const errors = {};
    const badName = nameProblem(name);
    if (badName) errors.name = badName;
    const badPassword = passwordProblem(password);
    if (badPassword) errors.password = `${badPassword}.`;
    if (Object.keys(errors).length) throw new SignupError(400, "Please check the highlighted fields.", { errors });

    const adapter = ctx.internalAdapter;
    const row = await checkCode(adapter, email, input.code, now);

    if ((await adapter.findUserByEmail(email))?.user) {
        throw new SignupError(409, "This email already has an account. Log in instead.", { exists: true });
    }
    // Single use: of two requests racing with the same code, only one gets the row
    const consumed = await adapter.consumeVerificationValue(identifierFor(email));
    if (!consumed || consumed.value !== row.value) throw new SignupError(400, WRONG_CODE, { field: "code", expired: true });

    try {
        const user = await adapter.createUser({ email, name, emailVerified: true });
        await adapter.linkAccount({ userId: user.id, providerId: "credential", accountId: user.id, password: await ctx.password.hash(password) });
        return { email };
    } catch (err) {
        if (err?.code === 11000 || /duplicate|already exists/i.test(String(err?.message || ""))) {
            throw new SignupError(409, "This email already has an account. Log in instead.", { exists: true });
        }
        throw err;
    }
}
