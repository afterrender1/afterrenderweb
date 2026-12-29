import mongoose from "mongoose";

// Contact details a customer edits on their own profile page (one per dashboard account). Name and photo live on the
// Better Auth user; the email is the login and never changes here. Orders keep the phone and Instagram they were
// placed with: this record is what the customer says is current.
const CustomerProfileSchema = new mongoose.Schema(
    {
        userId: { type: String, required: true, unique: true },
        phone: { type: String, default: "", trim: true },
        instagram: { type: String, default: "", trim: true },
    },
    { timestamps: true, collection: "customerprofiles" }
);

// In dev, hot reload keeps the old compiled model, so schema edits would be ignored
if (process.env.NODE_ENV !== "production") delete mongoose.models.CustomerProfile;

export default mongoose.models.CustomerProfile || mongoose.model("CustomerProfile", CustomerProfileSchema);
