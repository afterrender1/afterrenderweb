// Customer authentication (Better Auth, email + password). Server only.
// Accounts are created by the team from admin → Payment requests; nobody can sign up on their own.
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { nextCookies } from "better-auth/next-js";
import { MongoClient } from "mongodb";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/app/lib/account";
import { buildResetPasswordEmail } from "@/app/lib/accountEmails";
import { sendMail } from "@/app/lib/mailer";

if (!process.env.MONGO_URI) throw new Error("Please define MONGO_URI in .env.local");

// One client per server process (dev hot reload would otherwise open a new pool each time)
const mongo = (globalThis.__authMongoClient ??= new MongoClient(process.env.MONGO_URI));

export const auth = betterAuth({
    appName: "AfterRender",
    baseURL: process.env.BETTER_AUTH_URL,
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
        sendResetPassword: async ({ user, url }) => {
            const { html, text } = buildResetPasswordEmail({ name: user.name, url });
            await sendMail({ to: user.email, subject: "Reset your AfterRender password", html, text });
        },
    },

    session: {
        expiresIn: 60 * 60 * 24 * 7, // 7 days
        updateAge: 60 * 60 * 24, // refreshed at most once a day while in use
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

    // Must stay last: lets server actions / route handlers set the session cookie
    plugins: [nextCookies()],
});

// The signed-in customer for the current request, or null
export async function getCurrentSession(headers) {
    try {
        return await auth.api.getSession({ headers });
    } catch (err) {
        console.error("Failed to read the session:", err);
        return null;
    }
}
