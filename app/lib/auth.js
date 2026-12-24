// Authentication for customers and the admin (Better Auth: email + password, and Google for customers). Server only.
// Customer accounts are created by the team from admin → Payment requests, by the customer on /signup
// after confirming a code sent to their email (app/lib/signup.js), or by "Continue with Google" (Google has verified
// the email). Better Auth's own email sign-up endpoint stays off.
// The admin is a user with role "admin" (created once). Customers can never give themselves that role.
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { nextCookies } from "better-auth/next-js";
import { MongoClient, ObjectId } from "mongodb";
import { APIError } from "better-auth/api";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/app/lib/account";
import { buildAdminLoginAlertEmail, buildResetPasswordEmail } from "@/app/lib/accountEmails";
import { sendMail } from "@/app/lib/mailer";
import { SITE_URL } from "@/app/lib/seo";
import { appOrigin } from "@/app/lib/appUrl";

if (!process.env.MONGO_URI) throw new Error("Please define MONGO_URI in .env.local");

// One client per server process (dev hot reload would otherwise open a new pool each time)
const mongo = (globalThis.__authMongoClient ??= new MongoClient(process.env.MONGO_URI));

export const ADMIN_SESSION_SECONDS = 60 * 60 * 24; // 24 hours

// "Continue with Google" is on only when both keys are set (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET)
export const googleEnabled = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

const findUserDoc = (userId, projection) => {
    const id = String(userId);
    return mongo
        .db()
        .collection("user")
        .findOne({ _id: ObjectId.isValid(id) ? new ObjectId(id) : id }, { projection });
};

export const auth = betterAuth({
    appName: "AfterRender",
    // Base for every auth URL, including the links in reset emails. In production it must be the public
    // https://www host; if BETTER_AUTH_URL is missing there, fall back to it rather than trusting request headers.
    baseURL: process.env.BETTER_AUTH_URL || (process.env.NODE_ENV === "production" ? SITE_URL : undefined),
    secret: process.env.BETTER_AUTH_SECRET,
    // Same database as the rest of the site; Better Auth keeps its own collections (user, session, account, verification)
    database: mongodbAdapter(mongo.db(), { client: mongo }),

    emailAndPassword: {
        enabled: true,
        disableSignUp: true,
        minPasswordLength: PASSWORD_MIN,
        maxPasswordLength: PASSWORD_MAX,
        resetPasswordTokenExpiresIn: 60 * 60,
        // A reset signs the account out everywhere else
        revokeSessionsOnPasswordReset: true,
        // Single-use token, valid for resetPasswordTokenExpiresIn. A failed send is logged, not returned:
        // an error here would tell the caller that the email has an account.
        sendResetPassword: async ({ user, url }) => {
            try {
                const { html, text } = buildResetPasswordEmail({ name: user.name, url });
                await sendMail({ to: user.email, subject: "Reset your AfterRender password", html, text });
            } catch (err) {
                console.error("Password reset email failed:", err);
            }
        },
    },

    // Google sign-in. A Google account joins an existing account with the same email only when Google has verified
    // the email and our account's email is verified too (Better Auth's default linking rules); otherwise the person
    // is asked to log in with their password. A new email creates a customer account.
    ...(googleEnabled()
        ? {
              socialProviders: {
                  google: {
                      clientId: process.env.GOOGLE_CLIENT_ID,
                      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
                      prompt: "select_account",
                  },
              },
          }
        : {}),

    // role: "customer" (default), "editor" or "admin". input:false = it can never be set through the API by a user.
    user: {
        additionalFields: {
            role: { type: "string", defaultValue: "customer", input: false },
        },
    },

    session: {
        expiresIn: 60 * 60 * 24 * 7, // 7 days
        updateAge: 60 * 60 * 24, // refreshed at most once a day while in use
    },

    // Session cookies (one cookie for customers and the admin; the role decides access): HttpOnly, SameSite=Lax, Secure in production
    advanced: {
        useSecureCookies: process.env.NODE_ENV === "production",
        defaultCookieAttributes: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" },
    },

    // Brute-force protection on the sensitive endpoints (on in production). Stored in the database
    // so the limit holds across serverless instances.
    rateLimit: {
        enabled: process.env.NODE_ENV === "production",
        storage: "database",
        window: 60,
        max: 60,
        customRules: {
            "/sign-in/email": { window: 60, max: 5 },
            "/request-password-reset": { window: 60 * 5, max: 3 },
            "/reset-password": { window: 60 * 5, max: 5 },
        },
    },

    // Paused accounts (admin → Users → Pause login) can't start a new session. `blocked` lives on the user
    // document but isn't part of the Better Auth schema, so customers can't change it through update-user.
    databaseHooks: {
        // The admin account signs in with its password only: Google can never be attached to it
        account: {
            create: {
                before: async (account) => {
                    if (account.providerId === "credential") return;
                    const user = await findUserDoc(account.userId, { role: 1 });
                    if (user?.role === "admin") {
                        throw new APIError("FORBIDDEN", { message: "Admin accounts sign in with a password", code: "PASSWORD_ONLY" });
                    }
                },
            },
        },
        session: {
            create: {
                before: async (session) => {
                    const user = await findUserDoc(session.userId, { blocked: 1 });
                    if (user?.blocked) {
                        throw new APIError("FORBIDDEN", { message: "This account is paused", code: "ACCOUNT_PAUSED" });
                    }
                },
                // Every admin sign-in is emailed to the admin, so an unknown login is noticed right away
                after: async (session) => {
                    try {
                        const user = await findUserDoc(session.userId, { role: 1, email: 1, name: 1 });
                        if (user?.role !== "admin") return;
                        const { subject, html, text } = buildAdminLoginAlertEmail({
                            name: user.name,
                            at: session.createdAt || new Date(),
                            ip: session.ipAddress,
                            userAgent: session.userAgent,
                            resetUrl: `${appOrigin()}/forgot-password`,
                        });
                        await sendMail({ to: user.email, subject, html, text });
                    } catch (err) {
                        console.error("Admin sign-in alert email failed:", err);
                    }
                },
            },
        },
    },

    // Must stay last: lets server actions / route handlers set the session cookie
    plugins: [nextCookies()],
});

// The signed-in user (customer or admin) for the current request, or null
export async function getCurrentSession(headers) {
    try {
        return await auth.api.getSession({ headers });
    } catch (err) {
        console.error("Failed to read the session:", err);
        return null;
    }
}

export const isAdminUser = (user) => user?.role === "admin";
// Editors (role "editor") are created by the admin and work from /editor
export const isEditorUser = (user) => user?.role === "editor";
// Customers: every account that is not the admin or an editor (older accounts may have no role stored)
export const isCustomerUser = (user) => Boolean(user) && !isAdminUser(user) && !isEditorUser(user);
// Where each role lands after signing in
export const homeFor = (user) => (isAdminUser(user) ? "/admin" : isEditorUser(user) ? "/editor" : "/dashboard");
// Roles that are never a customer (used by database queries)
export const STAFF_ROLES = ["admin", "editor"];

// The signed-in customer, or null. The admin and editor accounts are never treated as customers.
export async function getCustomerSession(headers) {
    const session = await getCurrentSession(headers);
    return session && isCustomerUser(session.user) ? session : null;
}

// The signed-in editor, or null
export async function getEditorSession(headers) {
    const session = await getCurrentSession(headers);
    return session && isEditorUser(session.user) ? session : null;
}
