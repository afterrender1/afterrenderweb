import mongoose from "mongoose";

// Something the team shares with a customer on their "My videos" page under Shared files (a link, a file, a note)
const EditItemSchema = new mongoose.Schema(
    {
        userId: { type: String, required: true, index: true },
        title: { type: String, required: true, trim: true },
        link: { type: String, default: "", trim: true },
        note: { type: String, default: "", trim: true },
    },
    { timestamps: true, collection: "edititems" }
);

if (process.env.NODE_ENV !== "production") delete mongoose.models.EditItem;

export default mongoose.models.EditItem || mongoose.model("EditItem", EditItemSchema);
