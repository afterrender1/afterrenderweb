// Site-wide media rules (client and server). Values are read at build time (NEXT_PUBLIC_*), so changing
// one needs a rebuild/redeploy.
//
// NEXT_PUBLIC_MEDIA_PROTECTION=on
//   Media protection mode, for when Cloudinary usage is critical: videos don't load at all, even when
//   clicked (a short "temporarily unavailable" note shows instead). Thumbnails keep working because
//   they come from the site's own image cache.
// NEXT_PUBLIC_ALLOW_INTRO_VIDEO=on
//   Allows the full-screen intro video that plays by itself on /website during the Halloween event.
//   Off by default: no video plays without a click unless this is explicitly approved.

export const MEDIA_PROTECTION = process.env.NEXT_PUBLIC_MEDIA_PROTECTION === "on";
export const ALLOW_INTRO_VIDEO = process.env.NEXT_PUBLIC_ALLOW_INTRO_VIDEO === "on";

export const MEDIA_PAUSED_MESSAGE = "Video playback is temporarily unavailable. Please check back soon.";
