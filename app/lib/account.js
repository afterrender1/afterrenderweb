// Customer accounts: password rules, the strong password generator and the "login details" form.
// Pure (Web Crypto only): shared by the admin modal (browser) and the API (server).
import { EMAIL_RE, formatUsd, requestBillingText } from "@/app/lib/checkout";

export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;
// Passwords the team generates are longer than the minimum a customer may choose
export const GENERATED_MIN = 14;

// No look-alikes (0/O, 1/l/I) so the password is easy to type from an email
const SETS = {
    lower: "abcdefghijkmnpqrstuvwxyz",
    upper: "ABCDEFGHJKLMNPQRSTUVWXYZ",
    digit: "23456789",
    symbol: "!@#$%*?-_",
};
const ALL = SETS.lower + SETS.upper + SETS.digit + SETS.symbol;

// Uniform random index in [0, max) without modulo bias
const randomIndex = (max) => {
    const limit = Math.floor(0x100000000 / max) * max;
    const buf = new Uint32Array(1);
    let n;
    do {
        globalThis.crypto.getRandomValues(buf);
        n = buf[0];
    } while (n >= limit);
    return n % max;
};

const pick = (chars) => chars[randomIndex(chars.length)];

// 16 characters with at least one lowercase, uppercase, digit and symbol (cryptographically random)
export function generatePassword(length = 16) {
    const chars = [pick(SETS.lower), pick(SETS.upper), pick(SETS.digit), pick(SETS.symbol)];
    while (chars.length < length) chars.push(pick(ALL));
    for (let i = chars.length - 1; i > 0; i--) {
        const j = randomIndex(i + 1);
        [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    return chars.join("");
}

// For passwords a customer picks themselves (reset page)
export const passwordProblem = (password) => {
    if (!password) return "Enter a password";
    if (password.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters`;
    if (password.length > PASSWORD_MAX) return `Use at most ${PASSWORD_MAX} characters`;
    return null;
};

export const ACCESS_LIMITS = { subject: 150, message: 3000 };

// Admin "Send login & confirmation" form → cleaned values + a message per invalid field
export function validateAccessEmail(input = {}) {
    const data = {
        to: String(input.to ?? "").trim().toLowerCase(),
        password: String(input.password ?? ""),
        subject: String(input.subject ?? "").replace(/[\r\n]+/g, " ").trim(),
        message: String(input.message ?? "").replace(/\r\n/g, "\n").trim(),
    };

    const errors = {};
    if (!data.to) errors.to = "Login email is required";
    else if (!EMAIL_RE.test(data.to)) errors.to = "Enter a valid email address";

    if (!data.password) errors.password = "Password is required";
    else if (/\s/.test(data.password)) errors.password = "No spaces in the password";
    else if (data.password.length < GENERATED_MIN || data.password.length > PASSWORD_MAX)
        errors.password = `Use ${GENERATED_MIN}–${PASSWORD_MAX} characters`;

    if (!data.subject) errors.subject = "Subject is required";
    else if (data.subject.length > ACCESS_LIMITS.subject) errors.subject = `Keep the subject under ${ACCESS_LIMITS.subject} characters`;

    if (!data.message) errors.message = "Message is required";
    else if (data.message.length > ACCESS_LIMITS.message) errors.message = `Keep the message under ${ACCESS_LIMITS.message} characters`;

    return { data, errors };
}

// Pre-filled form for a paid request (the admin can edit everything)
export const accessEmailDefaults = (r) => ({
    to: r.email,
    password: generatePassword(),
    subject: "Welcome to AfterRender: your dashboard login",
    message: [
        `Hi ${r.firstName},`,
        "",
        `Thanks for getting started with AfterRender. Your invoice of ${formatUsd(r.total)} for the ${r.itemName} (${requestBillingText(r)}) is settled, and your membership is now active.`,
        "",
        "Your AfterRender dashboard is ready. Use the login details below to sign in.",
    ].join("\n"),
});
