import mongoose from "mongoose";

// A customer's onboarding answers (one per dashboard account). Submitting it unlocks "Your edits".
const OnboardingSchema = new mongoose.Schema(
    {
        userId: { type: String, required: true, unique: true },
        email: { type: String, required: true, lowercase: true, trim: true },
        wantsShorts: { type: Boolean, required: true },
        wantsLongForm: { type: Boolean, required: true },
        wantsShortsFromLong: { type: Boolean, required: true },
        driveLink: { type: String, required: true, trim: true },
        inspirationLink: { type: String, default: "", trim: true },
        colorTheme: { type: String, default: "", trim: true },
        instagram: { type: String, default: "", trim: true },
    },
    { timestamps: true, collection: "onboardings" }
);

// In dev, hot reload keeps the old compiled model, so schema edits would be ignored
if (process.env.NODE_ENV !== "production") delete mongoose.models.Onboarding;

export default mongoose.models.Onboarding || mongoose.model("Onboarding", OnboardingSchema);
