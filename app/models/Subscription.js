import mongoose from "mongoose";

// One subscription line per customer plan (a customer can have several).
// Created when a subscription payment request is marked Paid; renewals extend it.
const SubscriptionSchema = new mongoose.Schema(
    {
        userId: { type: String, default: null, index: true }, // set once the dashboard login exists
        email: { type: String, required: true, lowercase: true, trim: true, index: true },
        customerName: { type: String, default: "" },

        planId: { type: String, required: true },
        planName: { type: String, required: true },
        periodId: { type: String, required: true },
        periodLabel: { type: String, required: true },
        months: { type: Number, required: true },
        unitPrice: { type: Number, required: true }, // monthly price of the current plan

        startedAt: { type: Date, required: true },
        currentPeriodStart: { type: Date, required: true },
        currentPeriodEnd: { type: Date, required: true, index: true },
        cancelAtPeriodEnd: { type: Boolean, default: false },
        cancelledAt: { type: Date, default: null },

        requestIds: { type: [mongoose.Schema.Types.ObjectId], default: [] }, // payment requests that paid for it

        // Cron bookkeeping: which period end each email was already sent for
        reminderSentFor: { type: Date, default: null },
        endedNoticeFor: { type: Date, default: null },

        events: { type: [{ at: { type: Date, default: Date.now }, text: String, _id: false }], default: [] },
    },
    { timestamps: true, collection: "subscriptions" }
);

if (process.env.NODE_ENV !== "production") delete mongoose.models.Subscription;

export default mongoose.models.Subscription || mongoose.model("Subscription", SubscriptionSchema);
