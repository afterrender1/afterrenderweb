/** @type {import('next').NextConfig} */
const nextConfig = {
  // Don't advertise the framework (SEO audit: "X-Powered-By header is sent")
  poweredByHeader: false,

  // One host only: afterrender.com 301 -> www.afterrender.com (same path and query), so Google
  // doesn't see two copies of every page. Matches only the bare host, so www can never loop.
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'afterrender.com' }],
        destination: 'https://www.afterrender.com/:path*',
        // Explicit 301 (permanent: true would send 308; Google treats both the same, audit tools ask for 301)
        statusCode: 301,
      },
      // Admin page was renamed (older notification emails link to the old path)
      // /applynow was renamed; keep old links and ads working
      { source: '/applynow', destination: '/apply-now-for-ultimate-editting', statusCode: 301 },
      { source: '/admin/purchases', destination: '/admin/payment-requests', permanent: false },
    ];
  },

  experimental: {
    // Inline the (small) CSS into the HTML so it doesn't block first paint
    inlineCss: true,
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    // Optimized images (most come from Cloudinary) stay in the server's disk cache (.next/cache/images)
    // for 30 days: Cloudinary is asked for each image + width + format once per 30 days instead of once per
    // visitor, as long as that cache survives (it is lost if a deployment starts from a fresh checkout).
    // Cloudinary URLs are versioned (…/v123/…), so a replaced image gets a new URL and a fresh entry.
    minimumCacheTTL: 2592000,
    // Hard cap for that disk cache (least recently used entries are evicted). Without it Next.js lets the
    // cache grow to half of the free disk space, which on shared hosting could eat the storage quota.
    // The site needs only tens of MB; an evicted image is simply fetched from Cloudinary again.
    maximumDiskCacheSize: 500_000_000,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'img.youtube.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'i.ytimg.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        pathname: '/**',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
        ],
      },
    ];
  },
};

export default nextConfig;