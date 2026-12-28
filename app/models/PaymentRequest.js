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

// $15 test edit: what the client asked for (the video is created from this once the order is paid and both the
// clip and the brief are in). Orders from the ads page box may come without them: the dashboard asks for them.
const TestEditSchema = new mongoose.Schema(
    {
        title: { type: String, default: "", trim: true },
        footageLink: { type: String, default: "", trim: true },
        brief: { type: String, default: "", trim: true },
        referenceLink: { type: String, default: "", trim: true },
    },
    { _id: false }
);

// Manual refund of a test edit. `details` (where to send the money) is removed once it's refunded.
const RefundSchema = new mongoose.Schema(
    {
        status: { type: String, enum: ["requested", "refunded"], required: true },
        method: { type: String, default: "" },
        details: { type: String, default: "" },
        reason: { type: String, default: "" },
        requestedAt: { type: Date, default: null },
        refundedAt: { type: Date, default: null },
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

        // "test" = the $15 test edit ordered from the client dashboard
        itemType: { type: String, enum: ["subscription", "package", "test"], required: true },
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
        invoiceNumber: { type: String, default: null },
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
        // One id per checkout attempt from the browser: a retry or double-click returns the order already saved
        checkoutKey: { type: String, default: undefined },
        // Test edit credit taken off `total` (first plan or package after an approved test edit)
        creditApplied: { type: Number, default: 0, min: 0 },
        // Invoice number of the purchase that credit came from (ads page plans: the $15 video or a pack)
        creditFrom: { type: String, default: undefined },
        // "ads" = Standard / Premium / Dedicated Editor from the ads landing page. Set by the server from the plan, never
        // from the browser. Missing on everything else.
        source: { type: String, enum: ["ads"], default: undefined },
        // $15 test edit only: the brief, the video made once it's paid, and a refund if the client asked for one
        testEdit: { type: TestEditSchema, default: undefined },
        videoId: { type: mongoose.Schema.Types.ObjectId, default: null },
        refund: { type: RefundSchema, default: undefined },
    },
    // Indexes are created by scripts/migrate-billing-indexes.mjs, never automatically against the live database
    { timestamps: true, collection: "paymentrequests", autoIndex: false }
);

PaymentRequestSchema.index({ createdAt: -1 });
// Customer dashboard looks requests up by email
PaymentRequestSchema.index({ email: 1 });

// Statuses of a request that is still waiting for payment
export const OPEN_STATUSES = ["new", "link_sent"];

// Integrity constraints enforced by MongoDB. The partial filters keep paid and cancelled history out of them.
export const INDEX_NAMES = {
    invoiceNumber: "invoiceNumber_unique",
    openOrder: "one_open_order_per_plan",
    openRenewal: "one_open_renewal_per_subscription",
    checkoutKey: "checkoutKey_unique",
};
// Every invoice number is used once
PaymentRequestSchema.index({ invoiceNumber: 1 }, { name: INDEX_NAMES.invoiceNumber, unique: true, partialFilterExpression: { invoiceNumber: { $type: "string" } } });
// One unpaid first order per customer email and subscription plan (packages can be bought again)
PaymentRequestSchema.index(
    { email: 1, itemId: 1 },
    { name: INDEX_NAMES.openOrder, unique: true, partialFilterExpression: { kind: "new", itemType: "subscription", status: { $in: OPEN_STATUSES } } }
);
// One unpaid renewal invoice per subscription (other subscriptions of the same customer stay independent)
PaymentRequestSchema.index(
    { renewsSubscriptionId: 1 },
    { name: INDEX_NAMES.openRenewal, unique: true, partialFilterExpression: { kind: "renewal", status: { $in: OPEN_STATUSES } } }
);
PaymentRequestSchema.index({ checkoutKey: 1 }, { name: INDEX_NAMES.checkoutKey, unique: true, partialFilterExpression: { checkoutKey: { $type: "string" } } });

// MongoDB duplicate-key error, optionally for one named index
export const isDuplicateKey = (err, indexName) =>
    err?.code === 11000 && (!indexName || String(err.message || "").includes(indexName) || Object.keys(err.keyPattern || {}).join(",") === indexKeyOf(indexName));
const indexKeyOf = (name) => {
    const found = PaymentRequestSchema.indexes().find(([, opts]) => opts.name === name);
    return found ? Object.keys(found[0]).join(",") : "";
};

// In dev, hot reload keeps the old compiled model, so schema edits would be ignored
if (process.env.NODE_ENV !== "production") delete mongoose.models.PaymentRequest;

export default mongoose.models.PaymentRequest || mongoose.model("PaymentRequest", PaymentRequestSchema);
