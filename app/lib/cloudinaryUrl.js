// Image URLs for Cloudinary media.
//
// Images are served through the Next.js image optimizer (/_next/image), not straight from Cloudinary:
// the site's own server fetches each Cloudinary image once per size, keeps it in its image cache
// (images.minimumCacheTTL in next.config) and serves the right-sized AVIF/WebP to every visitor from
// there. Cloudinary bandwidth then no longer grows with the number of visitors, and no new Cloudinary
// transformations are created per width.
// Non-Cloudinary URLs, SVGs and anything the optimizer can't take are returned unchanged.

// The widths the optimizer accepts (Next.js defaults: images.imageSizes + images.deviceSizes)
const OPTIMIZER_WIDTHS = [32, 48, 64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920, 2048, 3840];
const QUALITY = 75; // the only quality allowed by default (images.qualities)

export const isCloudinaryUrl = (url) => typeof url === "string" && /^https:\/\/res\.cloudinary\.com\//.test(url);

const optimizable = (url) => isCloudinaryUrl(url) && url.includes("/image/upload/") && !/\.svg(\?|$)/i.test(url);

// The smallest allowed width that still covers the requested one
const optimizerWidth = (width) => OPTIMIZER_WIDTHS.find((w) => w >= width) || OPTIMIZER_WIDTHS[OPTIMIZER_WIDTHS.length - 1];

const optimizerUrl = (url, width) => `/_next/image?url=${encodeURIComponent(url)}&w=${optimizerWidth(width)}&q=${QUALITY}`;

// A right-sized image for a plain <img>. Without a width the largest common width is used.
export const cloudinaryImage = (url, { width = 1920 } = {}) => {
    if (!url || !isCloudinaryUrl(url)) return url;
    if (!optimizable(url)) {
        // SVGs: unchanged (the optimizer refuses them; Cloudinary would only re-encode a vector)
        return url;
    }
    return optimizerUrl(url, width);
};

// srcset for a plain <img>, with the widths rounded to the optimizer's sizes (duplicates removed)
export const cloudinarySrcSet = (url, widths) => {
    if (!optimizable(url)) return undefined;
    const unique = [...new Set(widths.map(optimizerWidth))];
    return unique.map((w) => `${optimizerUrl(url, w)} ${w}w`).join(", ");
};

// Still frame of a Cloudinary video, as a JPEG at most `width` px wide. Always the same transformation
// (first frame, one width per use), so Cloudinary generates it once and then serves it from its cache.
// Pass the result to next/image (or cloudinaryImage) so visitors get it from the site's image cache.
export const cloudinaryVideoPoster = (videoUrl, width = 640) => {
    if (!isCloudinaryUrl(videoUrl) || !videoUrl.includes("/video/upload/")) return null;
    const [base, rest] = videoUrl.split("/video/upload/");
    // Drop any existing transformation segments, keep the version + public id
    const parts = rest.split("/");
    while (parts.length > 1 && (parts[0].includes(",") || /^[a-z]{1,3}_[^/]+$/.test(parts[0]))) parts.shift();
    const path = parts.join("/").replace(/\.[a-z0-9]{2,5}(\?.*)?$/i, "");
    return `${base}/video/upload/so_0,w_${width},c_limit,q_auto/${path}.jpg`;
};

// The one delivery transformation for click-to-play videos: H.264 (plays in every browser; many
// originals are HEVC), quality "good", longest side at most 1280 px. Every current video is 16:9, 9:16 or
// smaller, so the output stays within Cloudinary's SD tier (<= 921,600 px: 2 transformations per second
// of video). Keep this string identical in scripts/generate-video-renditions.mjs (it generates the same
// renditions in advance, so visitors never trigger the processing).
export const PLAYBACK_TRANSFORMATION = "c_limit,h_1280,q_auto:good,vc_h264,w_1280";

// Optimized rendition of an original Cloudinary video URL (…/video/upload/v123/id.ext), or the URL
// unchanged when it isn't one (YouTube, other hosts, URLs that already carry a transformation).
export const cloudinaryPlaybackUrl = (url) => {
    if (!isCloudinaryUrl(url)) return url;
    const m = url.match(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/video\/upload\/)(v\d+\/[^?#]+?)(?:\.[a-z0-9]{2,5})?(?:[?#].*)?$/i);
    if (!m) return url;
    return `${m[1]}${PLAYBACK_TRANSFORMATION}/${m[2]}.mp4`;
};

// A profile photo URL we uploaded (/api/profile/avatar), or null. user.image can also be set through
// Better Auth's own update-user endpoint, so anything else is ignored: no outside URLs load in the
// dashboard or the admin panel, and next/image never gets a host it doesn't allow.
// Production stores avatars/<id>; development adds one namespace folder first (afterrender-dev/avatars/<id>,
// see cloudinaryNamespace.js), so one optional folder segment is allowed before "avatars".
const AVATAR_URL = /^https:\/\/res\.cloudinary\.com\/[\w-]+\/image\/upload\/(?:v\d+\/)?(?:[\w-]+\/)?avatars\/[\w-]+\.(?:jpe?g|png|webp)$/i;
export const avatarSrc = (url) => (typeof url === "string" && AVATAR_URL.test(url) ? url : null);
