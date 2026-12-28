import { NextResponse } from "next/server";
import { getCustomerSession } from "@/app/lib/auth";
import { getEditItems, getLatestOrder, getOnboarding } from "@/app/lib/customer";
import { verifiedEmail } from "@/app/lib/owner";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "private, no-store" };

// The signed-in customer's onboarding brief and the items the team shared (for the dashboard's SWR cache)
export async function GET(req) {
    const session = await getCustomerSession(req.headers);
    if (!session) return NextResponse.json({ success: false, error: "Please log in again." }, { status: 401, headers: noStore });

    try {
        const { user } = session;
        const onboarding = await getOnboarding(user.id);
        if (!onboarding) {
            const order = await getLatestOrder(user.id, verifiedEmail(user)).catch(() => null);
            return NextResponse.json({ success: true, onboarding: null, items: [], defaultInstagram: order?.instagram || "" }, { headers: noStore });
        }

        const items = await getEditItems(user.id);
        return NextResponse.json(
            {
                success: true,
                onboarding: {
                    createdAt: onboarding.createdAt,
                    wantsShorts: onboarding.wantsShorts,
                    wantsLongForm: onboarding.wantsLongForm,
                    wantsShortsFromLong: onboarding.wantsShortsFromLong,
                    driveLink: onboarding.driveLink,
                    inspirationLink: onboarding.inspirationLink,
                    colorTheme: onboarding.colorTheme,
                    instagram: onboarding.instagram,
                },
                items: items.map((i) => ({ _id: i._id, title: i.title, link: i.link, note: i.note, createdAt: i.createdAt })),
                defaultInstagram: "",
            },
            { headers: noStore }
        );
    } catch (err) {
        console.error("Error in GET /api/dashboard/edits:", err);
        return NextResponse.json({ success: false, error: "Couldn't load your edits." }, { status: 500, headers: noStore });
    }
}
