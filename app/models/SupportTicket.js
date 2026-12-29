import mongoose from "mongoose";

// Customer support tickets (dashboard → Messages, admin → Tickets). One open ticket per customer at a time.
// `open` mirrors status !== "completed": MongoDB partial indexes can't use $ne, so the one-open-ticket rule is a unique
// index on clientId over the open ones (two parallel submits can never both land). app/lib/tickets.js keeps both in step.
export const TICKET_STATUSES = ["submitted", "in_progress", "replied", "completed"];
export const TICKET_CATEGORIES = ["video", "billing", "technical", "other"];

const MessageSchema = new mongoose.Schema(
    {
        senderRole: { type: String, enum: ["customer", "admin"], required: true },
        senderName: { type: String, default: "", trim: true, maxlength: 120 },
        body: { type: String, required: true, minlength: 1, maxlength: 2000 },
        link: { type: String, default: "", maxlength: 500 },
        createdAt: { type: Date, default: Date.now },
    },
    { _id: true }
);

const SupportTicketSchema = new mongoose.Schema(
    {
        ticketNumber: { type: String, required: true, unique: true },
        clientId: { type: String, required: true }, // indexed by { clientId, createdAt } below
        clientEmail: { type: String, default: "", lowercase: true, trim: true },
        clientName: { type: String, default: "", trim: true },
        category: { type: String, enum: TICKET_CATEGORIES, required: true },
        subject: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
        status: { type: String, enum: TICKET_STATUSES, default: "submitted" },
        open: { type: Boolean, default: true },
        messages: { type: [MessageSchema], default: [] },
        unreadByAdmin: { type: Boolean, default: false },
        unreadByCustomer: { type: Boolean, default: false },
        completedAt: { type: Date, default: null },
        completedBy: { type: String, enum: ["customer", "admin", ""], default: "" },
    },
    { timestamps: true, collection: "supporttickets" }
);

SupportTicketSchema.index({ clientId: 1, createdAt: -1 });
SupportTicketSchema.index({ status: 1, updatedAt: -1 });
SupportTicketSchema.index({ clientId: 1 }, { unique: true, partialFilterExpression: { open: true }, name: "one_open_ticket_per_client" });

// In dev, hot reload keeps the old compiled model, so schema edits would be ignored
if (process.env.NODE_ENV !== "production") delete mongoose.models.SupportTicket;

export default mongoose.models.SupportTicket || mongoose.model("SupportTicket", SupportTicketSchema);
