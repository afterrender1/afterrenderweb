import { NextResponse } from "next/server";
import dbConnect from "@/app/lib/db";
import CustomerProfile from "@/app/models/CustomerProfile";
import Onboarding from "@/app/models/Onboarding";
import { getCustomerSession } from "@/app/lib/auth";
import { validateContact } from "@/app/lib/profile";

export const dynamic = "force-dynamic";

const fail = (status, error, extra) => NextResponse.json({ success: false, error, ...extra }, { status });

// The signed-in customer saves their phone number and Instagram. The account comes from the session cookie only, so
// nobody can change someone else's profile; email and member-since are never accepted here. Name and photo go through
// Better Auth (name) and /api/profile/avatar (photo), as before.
export async function PATCH(req) {
    const session = await getCustomerSession(req.headers);
    if (!session) return fail(401, "Please log in again.");

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") return fail(400, "Invalid request");

    const { data, errors } = validateContact(body);
    if (Object.keys(errors).length) return fail(400, "Please check the highlighted fields.", { errors });

    try {
        await dbConnect();
        const userId = String(session.user.id);
        await CustomerProfile.findOneAndUpdate({ userId }, { $set: data }, { upsert: true, new: true, runValidators: true });
        // The team reads the Instagram handle from the onboarding answers too: keep it current there
        await Onboarding.updateOne({ userId }, { $set: { instagram: data.instagram } });
        return NextResponse.json({ success: true, profile: data });
    } catch (err) {
        // Two first saves at once: the unique index stops the second, and the first one already saved
        if (err?.code === 11000) return fail(409, "Your profile was just saved. Please reload and try again.");
        console.error("Error in PATCH /api/dashboard/profile:", err);
        return fail(500, "We couldn't save your details. Please try again.");
    }
}
