import { NextResponse } from "next/server";
import dbConnect from "@/app/lib/db";
import Onboarding from "@/app/models/Onboarding";
import { getCustomerSession } from "@/app/lib/auth";
import { validateOnboarding } from "@/app/lib/onboarding";

export const dynamic = "force-dynamic";

const fail = (status, error, extra) => NextResponse.json({ success: false, error, ...extra }, { status });

// The signed-in customer submits their onboarding form (once). The account comes from the
// session cookie only, so nobody can submit for someone else.
export async function POST(req) {
    const session = await getCustomerSession(req.headers);
    if (!session) return fail(401, "Please log in again.");

    const body = await req.json().catch(() => null);
    if (!body) return fail(400, "Invalid request");

    const { data, errors } = validateOnboarding(body);
    if (Object.keys(errors).length) return fail(400, "Please check the highlighted fields.", { errors });

    try {
        await dbConnect();
        const { user } = session;
        if (await Onboarding.exists({ userId: user.id })) {
            return fail(409, "You've already completed onboarding. Message our team if anything changed.");
        }
        await Onboarding.create({ userId: user.id, email: user.email, ...data });
        return NextResponse.json({ success: true });
    } catch (err) {
        // Two submits at once: the unique index stops the second
        if (err?.code === 11000) return fail(409, "You've already completed onboarding.");
        console.error("Error in POST /api/dashboard/onboarding:", err);
        return fail(500, "We couldn't save your answers. Please try again.");
    }
}
