import mongoose from "mongoose";
import { REQUEST_STATUS_IDS } from "@/app/lib/checkout";

// Every payment link email sent to the customer from admin → Payment requests
const LinkEmailSchema = new mongoose.Schema(
    {
        to: { type: String, required: true },
        cc: { type: [String], default: [] },
        subject: { type: String, required: true },
        paymentUrl: { type: String, required: true },
        sentAt: { type: Date, default: Date.now },
    },
    { _id: false }
);

// Every "payment confirmed + login details" email (the password itself is never stored here)
const AccessEmailSchema = new mongoose.Schema(
    {
        to: { type: String, required: true },
        subject: { type: String, required: true },
        accountCreated: { type: Boolean, default: false },
        // Payment confirmation only (customer already had a login, no password in it)
        confirmation: { type: Boolean, default: false },
        sentAt: { type: Date, default: Date.now },
    },
    { _id: false }
);

// A checkout request from /checkout. Prices are stored as they were when the customer checked out.
const PaymentRequestSchema = new mongoose.Schema(
    {
        firstName: { type: String, required: true, trim: true },
        lastName: { type: String, required: true, trim: true },
        email: { type: String, required: true, trim: true, lowercase: true },
        phone: { type: String, required: true, trim: true },
        instagram: { type: String, trim: true, default: "" },

        itemType: { type: String, enum: ["subscription", "package"], required: true },
        itemId: { type: String, required: true },
        itemName: { type: String, required: true },
        periodId: { type: String, default: null },
        periodLabel: { type: String, default: "" },
        billingCycle: { type: String, default: "" },
        months: { type: Number, default: null },
        basePrice: { type: Number, required: true },
        discountPercent: { type: Number, default: 0 },
        unitPrice: { type: Number, required: true },
        total: { type: Number, required: true },

        status: { type: String, enum: REQUEST_STATUS_IDS, default: "new" },
        read: { type: Boolean, default: false },
        // Notification email to the team when the request came in
        emailSent: { type: Boolean, default: false },

        // Latest payment link sent to the customer, plus every send
        paymentLink: { type: String, default: "" },
        linkEmails: { type: [LinkEmailSchema], default: [] },
        paidAt: { type: Date, default: null },

        // Customer dashboard account (Better Auth user id) and every login email sent
        userId: { type: String, default: null, index: true },

        // "AR-00012": shown on invoices and in both panels
        invoiceNumber: { type: String, default: null, index: true },
        // "new" = first order from checkout, "renewal" = next period of an existing subscription
        kind: { type: String, enum: ["new", "renewal"], default: "new" },
        renewsSubscriptionId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
        // Subscription this request created or extended when marked Paid, and how to undo it
        subscriptionId: { type: mongoose.Schema.Types.ObjectId, default: null },
        subscriptionEffect: { type: mongoose.Schema.Types.Mixed, default: null },
        // On Demand packages: videos delivered so far (set by the team)
        videosDelivered: { type: Number, default: 0, min: 0 },
        // The customer already had a dashboard login when this was marked Paid
        existingAccount: { type: Boolean, default: false },
        accessEmails: { type: [AccessEmailSchema], default: [] },
    },
    { timestamps: true, collection: "paymentrequests" }
);

PaymentRequestSchema.index({ createdAt: -1 });
// Customer dashboard looks requests up by email
PaymentRequestSchema.index({ email: 1 });

// In dev, hot reload keeps the old compiled model, so schema edits would be ignored
if (process.env.NODE_ENV !== "production") delete mongoose.models.PaymentRequest;

export default mongoose.models.PaymentRequest || mongoose.model("PaymentRequest", PaymentRequestSchema);
