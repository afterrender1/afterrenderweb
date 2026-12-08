// Adds Cloudinary delivery transformations (auto format/quality + resize) to an
// image URL, so the browser gets a right-sized WebP/AVIF instead of the original.
// Non-Cloudinary URLs are returned unchanged.
export const cloudinaryImage = (url, { width } = {}) => {
    if (!url || !url.includes("res.cloudinary.com") || !url.includes("/image/upload/")) return url;
    const transforms = ["f_auto", "q_auto", width && `w_${width}`, width && "c_limit"].filter(Boolean).join(",");
    return url.replace("/image/upload/", `/image/upload/${transforms}/`);
};

export const cloudinarySrcSet = (url, widths) =>
    widths.map((w) => `${cloudinaryImage(url, { width: w })} ${w}w`).join(", ");

// A profile photo URL we uploaded (/api/profile/avatar), or null. user.image can also be set through
// Better Auth's own update-user endpoint, so anything else is ignored: no outside URLs load in the
// dashboard or the admin panel, and next/image never gets a host it doesn't allow.
const AVATAR_URL = /^https:\/\/res\.cloudinary\.com\/[\w-]+\/image\/upload\/(?:v\d+\/)?avatars\/[\w-]+\.(?:jpe?g|png|webp)$/i;
export const avatarSrc = (url) => (typeof url === "string" && AVATAR_URL.test(url) ? url : null);
