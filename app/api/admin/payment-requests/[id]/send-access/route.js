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
import { linkSubscriptionsToUser } from "@/app/lib/billing";

export const dynamic = "force-dynamic";

const fail = (status, error, extra) => NextResponse.json({ success: false, error, ...extra }, { status });

// Creates the customer's dashboard account (or sets a new password on the existing one),
// signs out any of its other sessions, then emails the payment confirmation + login details.
async function upsertCustomerAccount({ email, name, password }) {
    const ctx = await auth.$context;
    const hash = await ctx.password.hash(password);
    const existing = await ctx.internalAdapter.findUserByEmail(email);

    // The admin account is never turned into (or reset as) a customer login
    if (existing?.user?.role === "admin") {
        throw Object.assign(new Error("admin-email"), { adminEmail: true });
    }
    if (existing?.user) {
        const userId = existing.user.id;
        if (await ctx.internalAdapter.findCredentialAccount(userId)) {
            await ctx.internalAdapter.updatePassword(userId, hash);
        } else {
            await ctx.internalAdapter.createAccount({ userId, providerId: "credential", accountId: userId, password: hash });
        }
        await ctx.internalAdapter.deleteUserSessions(userId);
        return { userId, created: false };
    }

    // The team checked the payment, so the email counts as verified
    const user = await ctx.internalAdapter.createUser({ email, name, emailVerified: true }, { method: "admin" });
    await ctx.internalAdapter.linkAccount({ userId: user.id, providerId: "credential", accountId: user.id, password: hash });
    return { userId: user.id, created: true };
}

export async function POST(req, { params }) {
    if (!(await isAdminRequest(req))) return fail(401, "Unauthorized");

    try {
        const { id } = await params;
        if (!mongoose.isValidObjectId(id)) return fail(404, "Payment request not found");

        const body = await req.json().catch(() => ({}));
        const { data, errors } = validateAccessEmail(body);
        if (Object.keys(errors).length) return fail(400, "Please check the highlighted fields.", { errors });

        await dbConnect();
        const request = await PaymentRequest.findById(id).lean();
        if (!request) return fail(404, "Payment request not found");
        if (request.status !== "paid") return fail(400, "Mark the request as Paid before sending login details.");
        if (request.kind === "renewal") return fail(400, "This is a renewal: the customer already has a login.");

        // 1) Account first, so the emailed password always works
        const name = `${request.firstName} ${request.lastName}`.trim();
        const { userId, created } = await upsertCustomerAccount({ email: data.to, name, password: data.password });
        await PaymentRequest.updateOne({ _id: id }, { $set: { userId } });
        await linkSubscriptionsToUser({ userId, email: data.to, requestId: request._id });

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
            return fail(502, "The account is ready but the email couldn't be sent. Click Send again (it sets a new password).");
        }

        const updated = await PaymentRequest.findByIdAndUpdate(
            id,
            { $push: { accessEmails: { to: data.to, subject: data.subject, accountCreated: created, sentAt: new Date() } } },
            { new: true }
        ).lean();

        return NextResponse.json({ success: true, created, request: updated });
    } catch (err) {
        if (err?.adminEmail) return fail(400, "This email belongs to the admin account. Use a different email for the customer.");
        console.error("Error in POST /api/admin/payment-requests/[id]/send-access:", err);
        return fail(500, "Couldn't create the account. Please try again.");
    }
}
