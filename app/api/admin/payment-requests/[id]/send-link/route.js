import { NextResponse } from "next/server";
import mongoose from "mongoose";
import nodemailer from "nodemailer";
import dbConnect from "@/app/lib/db";
import PaymentRequest from "@/app/models/PaymentRequest";
import { ADMIN_COOKIE, isValidSessionToken } from "@/app/lib/adminAuth";
import { validatePaymentLinkEmail } from "@/app/lib/checkout";
import { buildPaymentLinkEmail } from "@/app/lib/paymentLinkEmail";

export const dynamic = "force-dynamic";

// Emails the payment link to the customer, then records it on the request (status → link sent)
export async function POST(req, { params }) {
    if (!isValidSessionToken(req.cookies.get(ADMIN_COOKIE)?.value)) {
        return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    try {
        const { id } = await params;
        if (!mongoose.isValidObjectId(id)) {
            return NextResponse.json({ success: false, error: "Payment request not found" }, { status: 404 });
        }

        const body = await req.json().catch(() => ({}));
        const { data, errors } = validatePaymentLinkEmail(body);
        if (Object.keys(errors).length) {
            return NextResponse.json({ success: false, error: "Please check the highlighted fields.", errors }, { status: 400 });
        }

        if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
            return NextResponse.json({ success: false, error: "Email isn't configured on the server (EMAIL_USER / EMAIL_PASS)." }, { status: 500 });
        }

        await dbConnect();
        const request = await PaymentRequest.findById(id).lean();
        if (!request) {
            return NextResponse.json({ success: false, error: "Payment request not found" }, { status: 404 });
        }

        const { html, text } = buildPaymentLinkEmail(request, data);
        const transporter = nodemailer.createTransport({
            service: "gmail",
            auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
        });
        const replyTo = process.env.RECEIVER_EMAIL || process.env.EMAIL_USER;

        try {
            await transporter.sendMail({
                from: `"AfterRender" <${process.env.EMAIL_USER}>`,
                to: data.to,
                ...(data.cc.length ? { cc: data.cc } : {}),
                replyTo,
                subject: data.subject,
                html,
                text,
            });
        } catch (err) {
            console.error("Send payment link: email failed:", err);
            return NextResponse.json(
                { success: false, error: "The email couldn't be sent. Check the address and try again." },
                { status: 502 }
            );
        }

        const sentAt = new Date();
        const updated = await PaymentRequest.findByIdAndUpdate(
            id,
            {
                $set: {
                    paymentLink: data.paymentUrl,
                    read: true,
                    // A paid or cancelled request keeps its status if a link is re-sent
                    ...(request.status === "new" ? { status: "link_sent" } : {}),
                },
                $push: {
                    linkEmails: { to: data.to, cc: data.cc, subject: data.subject, paymentUrl: data.paymentUrl, sentAt },
                },
            },
            { new: true }
        ).lean();

        return NextResponse.json({ success: true, request: updated || request });
    } catch (err) {
        console.error("Error in POST /api/admin/payment-requests/[id]/send-link:", err);
        return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
}
