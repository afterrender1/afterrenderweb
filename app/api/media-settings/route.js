import { NextResponse } from "next/server";
import { getMediaSettings } from "@/app/lib/mediaSettings";

export const dynamic = "force-dynamic";

// Public, read-only: whether videos may load (media protection) and which video files to use.
// Only two booleans; cached briefly by browsers and any CDN.
export async function GET() {
    const { protection, renditions } = await getMediaSettings();
    return NextResponse.json(
        { protection, renditions },
        { headers: { "Cache-Control": "public, max-age=30, s-maxage=30, stale-while-revalidate=60" } }
    );
}
