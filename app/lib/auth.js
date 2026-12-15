// Authentication for customers and the admin (Better Auth, email + password). Server only.
// Customer accounts are created by the team from admin → Payment requests; nobody can sign up on their own.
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

    // role: "customer" (default) or "admin". input:false = it can never be set through the API by a user.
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

// The signed-in customer, or null. The admin account is never treated as a customer.
export async function getCustomerSession(headers) {
    const session = await getCurrentSession(headers);
    return session && !isAdminUser(session.user) ? session : null;
}
