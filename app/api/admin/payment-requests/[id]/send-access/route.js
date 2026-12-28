import { NextResponse } from "next/server";
import mongoose from "mongoose";
import dbConnect from "@/app/lib/db";
import PaymentRequest from "@/app/models/PaymentRequest";
import { isAdminRequest } from "@/app/lib/adminAuth";
import { auth } from "@/app/lib/auth";
import { validateAccessEmail } from "@/app/lib/account";
import { buildAccessEmail } from "@/app/lib/accountEmails";
import { sendMail } from "@/app/lib/mailer";
import { loginUrl } from "@/app/lib/appUrl";
import { customerName } from "@/app/lib/checkout";
import { linkSubscriptionsToUser, sendOrderConfirmation, BillingError } from "@/app/lib/billing";

export const dynamic = "force-dynamic";

const fail = (status, error, extra) => NextResponse.json({ success: false, error, ...extra }, { status });

// A paid $15 test edit that was waiting for a login starts once it's linked (when its clip and brief are in).
// Never blocks sending the login: a failure here is logged and the dashboard retries when the customer opens it.
async function startTestEdit(request) {
    if (request.itemType !== "test") return;
    try {
        const { activateTestEdit } = await import("@/app/lib/testEdits");
        await activateTestEdit(request._id);
    } catch (err) {
        console.error("Send access: starting the test edit failed:", err);
    }
}

// What the admin can do from "Send login":
//   create         (default) a NEW customer: creates the dashboard account with this password and emails it
//   instructions   an EXISTING account: emails the order confirmation with the login link and the self-service
//                  "forgot password" link. Password, sessions and credentials are not touched.
//   reset_password an EXISTING account, only with confirmReset: true: sets this password, signs out every session
//                  and emails the new login details (an explicit, separate admin action)
const MODES = ["create", "instructions", "reset_password"];

const isDuplicateEmail = (err) => err?.code === 11000 || /duplicate|already exists/i.test(String(err?.message || ""));

async function createCustomerAccount(ctx, { email, name, password }) {
    // The team checked the payment, so the email counts as verified
    const user = await ctx.internalAdapter.createUser({ email, name, emailVerified: true }, { method: "admin" });
    await ctx.internalAdapter.linkAccount({ userId: user.id, providerId: "credential", accountId: user.id, password: await ctx.password.hash(password) });
    return user.id;
}

async function resetCustomerPassword(ctx, userId, password) {
    const hash = await ctx.password.hash(password);
    if (await ctx.internalAdapter.findCredentialAccount(userId)) await ctx.internalAdapter.updatePassword(userId, hash);
    else await ctx.internalAdapter.createAccount({ userId, providerId: "credential", accountId: userId, password: hash });
    await ctx.internalAdapter.deleteUserSessions(userId);
}

export async function POST(req, { params }) {
    if (!(await isAdminRequest(req))) return fail(401, "Unauthorized");

    try {
        const { id } = await params;
        if (!mongoose.isValidObjectId(id)) return fail(404, "Payment request not found");

        const body = await req.json().catch(() => ({}));
        const mode = MODES.includes(body.mode) ? body.mode : "create";
        const { data, errors } = validateAccessEmail(body);
        // Login instructions only need the address (the email itself is the standard order confirmation)
        const relevant = mode === "instructions" ? (errors.to ? { to: errors.to } : {}) : errors;
        if (Object.keys(relevant).length) return fail(400, "Please check the highlighted fields.", { errors: relevant });
        if (mode === "reset_password" && body.confirmReset !== true) {
            return fail(400, "Confirm that you want to replace this customer's password.", { code: "confirm_reset" });
        }

        await dbConnect();
        const request = await PaymentRequest.findById(id).lean();
        if (!request) return fail(404, "Payment request not found");
        if (request.status !== "paid") return fail(400, "Mark the request as Paid before sending login details.");
        if (request.kind === "renewal") return fail(400, "This is a renewal: the customer already has a login.");

        const ctx = await auth.$context;
        const existing = await ctx.internalAdapter.findUserByEmail(data.to);
        // The admin account is never turned into (or reset as) a customer login
        if (existing?.user?.role === "admin") return fail(400, "This email belongs to the admin account. Use a different email for the customer.");
        if (existing?.user?.role === "editor") return fail(400, "This email belongs to an editor account. Use a different email for the customer.");

        if (mode === "instructions") {
            if (!existing?.user) return fail(409, "No dashboard login exists for this email yet. Send login details to create one.", { code: "no_account" });
            const userId = existing.user.id;
            await PaymentRequest.updateOne({ _id: id }, { $set: { userId } });
            await linkSubscriptionsToUser({ userId, email: data.to, requestId: request._id });
            await startTestEdit(request);
            try {
                const updated = await sendOrderConfirmation(id, data.to);
                return NextResponse.json({ success: true, created: false, mode, request: updated.toObject ? updated.toObject() : updated });
            } catch (err) {
                if (err instanceof BillingError) return fail(err.status, err.message);
                console.error("Send access: instructions email failed:", err);
                return fail(502, "The login instructions email couldn't be sent. Try again in a moment.");
            }
        }

        // 1) Account first, so the emailed password always works
        let userId;
        let created = false;
        if (mode === "create") {
            if (existing?.user) {
                return fail(409, "This email already has a dashboard login. Its password won't be changed: send login instructions instead.", { code: "existing_account" });
            }
            const name = customerName(request.firstName, request.lastName);
            try {
                userId = await createCustomerAccount(ctx, { email: data.to, name, password: data.password });
                created = true;
            } catch (err) {
                // Created by another request a moment ago: treat it as the existing account it now is
                if (isDuplicateEmail(err)) return fail(409, "This email already has a dashboard login. Its password won't be changed: send login instructions instead.", { code: "existing_account" });
                throw err;
            }
        } else {
            if (!existing?.user) return fail(409, "No dashboard login exists for this email yet. Send login details to create one.", { code: "no_account" });
            userId = existing.user.id;
            await resetCustomerPassword(ctx, userId, data.password);
        }
        await PaymentRequest.updateOne({ _id: id }, { $set: { userId } });
        await linkSubscriptionsToUser({ userId, email: data.to, requestId: request._id });
        await startTestEdit(request);

        // 2) Email
        const { html, text } = buildAccessEmail(request, {
            message: data.message,
            email: data.to,
            password: data.password,
            loginUrl: loginUrl(),
        });
        try {
            await sendMail({ to: data.to, subject: data.subject, html, text });
        } catch (err) {
            console.error("Send access: email failed:", err);
            return fail(502, "The login is ready but the email couldn't be sent. Send login instructions instead: the customer can set a password with the reset link.");
        }

        const updated = await PaymentRequest.findByIdAndUpdate(
            id,
            { $push: { accessEmails: { to: data.to, subject: data.subject, accountCreated: created, sentAt: new Date() } } },
            { new: true }
        ).lean();

        return NextResponse.json({ success: true, created, mode, request: updated });
    } catch (err) {
        console.error("Error in POST /api/admin/payment-requests/[id]/send-access:", err);
        return fail(500, "Couldn't send the login details. Please try again.");
    }
}
