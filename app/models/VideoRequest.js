import mongoose from "mongoose";

export const VIDEO_STATUSES = ["queued", "editing", "review", "changes", "delivered", "cancelled"];
// Still being worked on (counts toward the editor's queue and the package's open videos)
export const OPEN_VIDEO_STATUSES = ["queued", "editing", "review", "changes"];

const VersionSchema = new mongoose.Schema(
    {
        link: { type: String, required: true, trim: true },
        note: { type: String, default: "", trim: true },
        at: { type: Date, default: Date.now },
        by: { type: String, default: "" }, // user id of the editor (or admin) who sent it
    },
    { _id: false }
);

const ChangeRequestSchema = new mongoose.Schema({ note: { type: String, required: true, trim: true }, at: { type: Date, default: Date.now } }, { _id: false });

const EventSchema = new mongoose.Schema(
    { at: { type: Date, default: Date.now }, type: { type: String, required: true }, by: { type: String, default: "" }, text: { type: String, default: "" } },
    { _id: false }
);

// One video a customer asked for. A request with several videos shares one batchId; each video has its own card.
// Footage and the final video are links only (Drive, Dropbox, Frame.io…): nothing is uploaded or hosted here.
const VideoRequestSchema = new mongoose.Schema(
    {
        batchId: { type: String, required: true },
        clientId: { type: String, required: true },
        clientEmail: { type: String, required: true, lowercase: true, trim: true },
        clientName: { type: String, default: "" },
        editorId: { type: String, default: null },
        editorName: { type: String, default: "" },

        title: { type: String, required: true, trim: true },
        format: { type: String, required: true },
        brief: { type: String, default: "", trim: true },
        footageLink: { type: String, required: true, trim: true },
        referenceLink: { type: String, default: "", trim: true },

        status: { type: String, enum: VIDEO_STATUSES, default: "queued" },
        dueAt: { type: Date, required: true },
        // The plan or package this video is billed to
        planRef: {
            // "test" = the $15 test edit (id is its payment request)
            kind: { type: String, enum: ["subscription", "package", "test"], required: true },
            id: { type: String, required: true },
            planId: { type: String, default: "" },
            name: { type: String, default: "" },
        },
        // Counted once on the package ("+1 delivered") the first time it goes out for review
        counted: { type: Boolean, default: false },
        // Test edits: the client asked for their $15 back ("requested") and the team sent it ("refunded")
        refund: { type: String, enum: ["", "requested", "refunded"], default: "" },

        versions: { type: [VersionSchema], default: [] },
        changeRequests: { type: [ChangeRequestSchema], default: [] },
        startedAt: { type: Date, default: null },
        firstDeliveredAt: { type: Date, default: null },
        reviewAt: { type: Date, default: null },
        deliveredAt: { type: Date, default: null },
        cancelledAt: { type: Date, default: null },
        events: { type: [EventSchema], default: [] },
    },
    // Indexes are created by scripts/migrate-video-indexes.mjs, never automatically against the live database
    { timestamps: true, collection: "videorequests", autoIndex: false }
);

VideoRequestSchema.index({ clientId: 1, createdAt: -1 });
VideoRequestSchema.index({ editorId: 1, status: 1 });
VideoRequestSchema.index({ status: 1, dueAt: 1 });
VideoRequestSchema.index({ "planRef.id": 1, status: 1 });
// Delivered history lists (newest first), for everyone / one client / one editor
VideoRequestSchema.index({ status: 1, deliveredAt: -1 });
VideoRequestSchema.index({ clientId: 1, status: 1, deliveredAt: -1 });
VideoRequestSchema.index({ editorId: 1, status: 1, deliveredAt: -1 });

if (process.env.NODE_ENV !== "production") delete mongoose.models.VideoRequest;

export default mongoose.models.VideoRequest || mongoose.model("VideoRequest", VideoRequestSchema);
