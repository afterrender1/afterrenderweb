import { NextResponse } from "next/server";
import { createAdminAccount, setupAllowed, validateAdminSetup } from "@/app/lib/adminSetup";

export const dynamic = "force-dynamic";

// ONE-TIME: creates the admin account. Development only, and only while no admin exists. Delete after use.
export async function POST(req) {
    if (!(await setupAllowed())) return NextResponse.json({ success: false, error: "Not available" }, { status: 404 });

    const { data, errors } = validateAdminSetup(await req.json().catch(() => ({})));
    if (Object.keys(errors).length) return NextResponse.json({ success: false, error: "Please check the highlighted fields.", errors }, { status: 400 });

    try {
        await createAdminAccount(data);
        return NextResponse.json({ success: true });
    } catch (err) {
        if (err?.status === 409) return NextResponse.json({ success: false, error: err.message }, { status: 409 });
        console.error("Admin setup failed:", err);
        return NextResponse.json({ success: false, error: "Couldn't create the admin account." }, { status: 500 });
    }
}
