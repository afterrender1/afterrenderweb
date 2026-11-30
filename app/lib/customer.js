// Customer data for the dashboard (server only). Cached per request so the sidebar and the page
// share one lookup. Always keyed by the signed-in user's id; never by anything from the URL.
import { cache } from "react";
import dbConnect from "@/app/lib/db";
import Onboarding from "@/app/models/Onboarding";
import PaymentRequest from "@/app/models/PaymentRequest";

export const getOnboarding = cache(async (userId) => {
    await dbConnect();
    return Onboarding.findOne({ userId }).lean();
});

export const getLatestOrder = cache(async (userId, email) => {
    await dbConnect();
    return PaymentRequest.findOne({ $or: [{ userId }, { email }] })
        .sort({ createdAt: -1 })
        .select("phone instagram")
        .lean();
});
