import mongoose from "mongoose";

// Live activity feed for admin → Dashboard (requests, deliveries, approvals, assignments)
const ActivitySchema = new mongoose.Schema(
    {
        type: { type: String, required: true },
        text: { type: String, required: true },
        videoId: { type: String, default: null },
        clientId: { type: String, default: null },
        editorId: { type: String, default: null },
    },
    // Indexes are created by scripts/migrate-video-indexes.mjs, never automatically against the live database
    { timestamps: true, collection: "activities", autoIndex: false }
);

ActivitySchema.index({ createdAt: -1 });

if (process.env.NODE_ENV !== "production") delete mongoose.models.Activity;

export default mongoose.models.Activity || mongoose.model("Activity", ActivitySchema);
