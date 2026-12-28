import { getCustomerSession } from "@/app/lib/auth";
import { cancelTestEditOrder, createTestEditOrder, getTestEdit, saveTestEditDetails } from "@/app/lib/testEdits";
import { json, fail, readJson, videoError } from "@/app/lib/videoApi";

export const dynamic = "force-dynamic";

const unauthorized = () => fail(401, "Please log in again.");

// The signed-in client's $15 test edit: can they order one, the order, its video and the plan credit
export async function GET(req) {
    const session = await getCustomerSession(req.headers);
    if (!session) return unauthorized();
    try {
        return json({ testEdit: await getTestEdit(session.user) });
    } catch (err) {
        return videoError(err, "GET /api/dashboard/test-edit");
    }
}

// { action: "order", title?, footageLink, brief, referenceLink?, phone }, { action: "details", title?, footageLink, brief,
// referenceLink? } (an order from the ads page box that has no clip / brief yet) or { action: "cancel" } (unpaid only)
export async function POST(req) {
    const session = await getCustomerSession(req.headers);
    if (!session) return unauthorized();
    try {
        const body = await readJson(req);
        if (body.action === "order") await createTestEditOrder(session.user, body);
        else if (body.action === "details") await saveTestEditDetails(session.user, body);
        else if (body.action === "cancel") await cancelTestEditOrder(session.user);
        else return fail(400, "Unknown action.");
        return json({ testEdit: await getTestEdit(session.user) }, body.action === "order" ? 201 : 200);
    } catch (err) {
        return videoError(err, "POST /api/dashboard/test-edit");
    }
}
