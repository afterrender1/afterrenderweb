// Profile photo for the signed-in user (customer or admin).
// POST: multipart "file" (JPEG/PNG/WebP, cropped in the browser) → Cloudinary avatars/<userId> → user.image
// DELETE: removes the Cloudinary image and clears user.image
// One image per user (same public_id, overwritten), so repeated uploads never pile up in Cloudinary.
// Both are rate limited: 10 changes an hour per user, 30 per IP (app/lib/avatarLimit.js).
import { NextResponse } from "next/server";
import cloudinary from "@/app/lib/cloudinary";
import { canModifyPublicId, uploadFolder } from "@/app/lib/cloudinaryNamespace";
import { auth, getCurrentSession, isAdminUser } from "@/app/lib/auth";
import { getAdminSession } from "@/app/lib/adminAuth";
import { avatarLimitWait } from "@/app/lib/avatarLimit";

export const dynamic = "force-dynamic";

const MAX_BYTES = 3 * 1024 * 1024; // the browser sends a ~1024px crop, far below this
const FOLDER = "avatars";

const fail = (error, status) => NextResponse.json({ success: false, error }, { status });

// null when the user may go ahead, else the response to send (too many changes, or the limiter is down)
async function rateLimited(req, userId) {
    let wait;
    try {
        wait = await avatarLimitWait(req, userId);
    } catch (err) {
        // Fail closed: without the limiter, uploads to Cloudinary would be unlimited
        console.error("Avatar limit check failed:", err);
        return fail("Please try again in a moment.", 503);
    }
    if (!wait) return null;
    const minutes = Math.ceil(wait / 60);
    return NextResponse.json(
        { success: false, error: `Too many photo changes. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.` },
        { status: 429, headers: { "Retry-After": String(wait) } }
    );
}

// Signed-in user, or null. An admin session older than 24h doesn't count (same rule as every admin API).
async function signedInUser(req) {
    const session = await getCurrentSession(req.headers);
    if (!session?.user) return null;
    if (isAdminUser(session.user) && !(await getAdminSession(req.headers))) return null;
    return session.user;
}

// Real file type from the first bytes, not the client's claim
const sniffImage = (buf) => {
    if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg";
    if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
    if (buf.length > 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "webp";
    return null;
};

const publicIdFor = (userId) => String(userId).replace(/[^a-zA-Z0-9_-]/g, "");

// avatars/<id> in production; under the development namespace locally, so a local upload never overwrites a real avatar
const avatarPublicId = (publicId) => `${uploadFolder(FOLDER)}/${publicId}`;

const uploadBuffer = (buf, publicId) =>
    new Promise((resolve, reject) => {
        if (!canModifyPublicId(avatarPublicId(publicId))) return reject(new Error("Refusing to overwrite an asset outside the development namespace"));
        const stream = cloudinary.uploader.upload_stream(
            {
                folder: uploadFolder(FOLDER),
                public_id: publicId,
                overwrite: true,
                invalidate: true,
                resource_type: "image",
                // Stored square and small: avatars never show larger than this
                transformation: [{ width: 512, height: 512, crop: "fill", gravity: "auto" }],
            },
            (err, result) => (err ? reject(err) : resolve(result))
        );
        stream.end(buf);
    });

export async function POST(req) {
    const user = await signedInUser(req);
    if (!user) return fail("Please sign in again.", 401);
    const limited = await rateLimited(req, user.id);
    if (limited) return limited;

    if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
        return fail("Photo uploads aren't set up on the server.", 500);
    }

    let file;
    try {
        file = (await req.formData()).get("file");
    } catch {
        return fail("We couldn't read that upload.", 400);
    }
    if (!file || typeof file.arrayBuffer !== "function") return fail("Choose a photo to upload.", 400);
    if (file.size > MAX_BYTES) return fail("That photo is too large. Try a smaller one.", 413);

    const buf = Buffer.from(await file.arrayBuffer());
    if (!sniffImage(buf)) return fail("Use a JPG, PNG or WebP image.", 415);

    const publicId = publicIdFor(user.id);
    if (!publicId) return fail("We couldn't save your photo.", 400);

    let uploaded;
    try {
        uploaded = await uploadBuffer(buf, publicId);
    } catch (err) {
        console.error("Avatar upload to Cloudinary failed:", err);
        return fail("We couldn't upload your photo. Please try again.", 502);
    }

    try {
        // secure_url carries the version (v123…), so browsers fetch the new photo instead of a cached one
        await auth.api.updateUser({ body: { image: uploaded.secure_url }, headers: req.headers });
    } catch (err) {
        console.error("Saving the avatar URL failed:", err);
        return fail("Your photo uploaded but couldn't be saved. Please try again.", 500);
    }

    return NextResponse.json({ success: true, image: uploaded.secure_url });
}

export async function DELETE(req) {
    const user = await signedInUser(req);
    if (!user) return fail("Please sign in again.", 401);
    const limited = await rateLimited(req, user.id);
    if (limited) return limited;

    const publicId = publicIdFor(user.id);
    try {
        await auth.api.updateUser({ body: { image: null }, headers: req.headers });
    } catch (err) {
        console.error("Clearing the avatar failed:", err);
        return fail("We couldn't remove your photo. Please try again.", 500);
    }

    // The photo is already gone from the profile; a failed cleanup only leaves an unused file
    if (publicId && canModifyPublicId(avatarPublicId(publicId))) {
        await cloudinary.uploader.destroy(avatarPublicId(publicId), { invalidate: true, resource_type: "image" }).catch((err) => {
            console.error("Deleting the avatar from Cloudinary failed:", err);
        });
    }

    return NextResponse.json({ success: true, image: null });
}
