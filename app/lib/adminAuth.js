// Admin authentication (.env credentials). Server only.
//
// Credentials: ADMIN_EMAIL / ADMIN_PASSWORD (server-only env vars, never NEXT_PUBLIC_*).
// Session: "<expiresAt>.<signature>" in an HttpOnly cookie. The expiry is inside the signed value,
// so the server rejects it after 24 hours even if the browser keeps the cookie.
// Changing ADMIN_PASSWORD signs every admin out. Fully separate from customer (Better Auth) sessions.
import crypto from "crypto";

export const ADMIN_COOKIE = "admin_session";
export const ADMIN_SESSION_SECONDS = 60 * 60 * 24; // 24 hours

const hmac = (value, key) => crypto.createHmac("sha256", key).update(value).digest("hex");

// Compares hashes, so neither the length nor the content leaks through timing
const safeEqual = (a, b) => {
    const bufA = Buffer.from(hmac(String(a), "compare"));
    const bufB = Buffer.from(hmac(String(b), "compare"));
    return crypto.timingSafeEqual(bufA, bufB) && String(a) === String(b);
};

const getCredentials = () => ({
    email: process.env.ADMIN_EMAIL || "",
    password: process.env.ADMIN_PASSWORD || "",
});

export const isAdminConfigured = () => {
    const { email, password } = getCredentials();
    return Boolean(email && password);
};

export const checkCredentials = (email, password) => {
    const creds = getCredentials();
    if (!creds.email || !creds.password) return false;
    // Evaluate both so a wrong email and a wrong password take the same time
    const emailOk = safeEqual(String(email).trim().toLowerCase(), creds.email.trim().toLowerCase());
    const passwordOk = safeEqual(String(password), creds.password);
    return emailOk && passwordOk;
};

const sign = (expiresAt) => {
    const { email, password } = getCredentials();
    return hmac(`admin-session:v2:${email.trim().toLowerCase()}:${expiresAt}`, password);
};

export const createSessionToken = () => {
    const expiresAt = Date.now() + ADMIN_SESSION_SECONDS * 1000;
    return `${expiresAt}.${sign(expiresAt)}`;
};

export const isValidSessionToken = (token) => {
    if (!token || !isAdminConfigured()) return false;
    const [expires, signature, ...rest] = String(token).split(".");
    if (!signature || rest.length) return false;
    const expiresAt = Number(expires);
    const now = Date.now();
    // Expired, or claims a lifetime longer than we ever issue
    if (!Number.isFinite(expiresAt) || expiresAt <= now || expiresAt > now + ADMIN_SESSION_SECONDS * 1000 + 60_000) return false;
    return safeEqual(signature, sign(expiresAt));
};

// Cookie settings for the admin session (customer cookies are managed by Better Auth separately)
export const adminCookieOptions = (maxAge = ADMIN_SESSION_SECONDS) => ({
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge,
});
