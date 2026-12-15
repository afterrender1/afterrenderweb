import { fail, ok, isAdmin } from "@/app/lib/adminApi";
import { getCloudinaryUsage } from "@/app/lib/cloudinaryUsage";
import { getMediaSettings } from "@/app/lib/mediaSettings";

export const dynamic = "force-dynamic";

// Cloudinary credit usage for the admin dashboard (cached; ?refresh=1 asks for fresh numbers)
export async function GET(req) {
    if (!(await isAdmin(req))) return fail(401, "Unauthorized");
    try {
        const force = new URL(req.url).searchParams.get("refresh") === "1";
        const usage = await getCloudinaryUsage({ force });
        return ok({ usage, mediaProtection: (await getMediaSettings()).protection });
    } catch (err) {
        console.error("GET /api/admin/cloudinary-usage:", err.message);
        return fail(502, "Couldn't load Cloudinary usage right now.");
    }
}
