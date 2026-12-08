/** @type {import('next').NextConfig} */
const nextConfig = {
  // Next 14's equivalent of expireTime: bound stale HTML to another five minutes.
  experimental: { swrDelta: 300 },
  reactStrictMode: true,
  images: {
    formats: ['image/avif', 'image/webp'],
  },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value:
              'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: '/offshore', destination: '/services/offshore-call-center-staffing', permanent: true },
      { source: '/outbound', destination: '/roles/outbound-sales-agents', permanent: true },
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www.callcenterstaffing.net' }],
        destination: 'https://callcenterstaffing.net/:path*',
        permanent: true,
      },
      {
        source: '/testimonials',
        destination: '/case-studies',
        permanent: true,
      },
      // Evergreen URLs: the year was stripped from these slugs so the URLs do
      // not need rewriting (and losing their equity) every January. The old
      // dated paths are indexed, so they redirect permanently.
      { source: '/blog/best-call-center-outsourcing-companies-2026', destination: '/blog/best-call-center-outsourcing-companies', permanent: true },
      { source: '/blog/best-customer-service-outsourcing-companies-2026', destination: '/blog/best-customer-service-outsourcing-companies', permanent: true },
      { source: '/blog/bpo-companies-directory-2026', destination: '/blog/bpo-companies-directory', permanent: true },
      { source: '/blog/bpo-vs-call-center-outsourcing-2026', destination: '/blog/bpo-vs-call-center-outsourcing', permanent: true },
      { source: '/blog/call-center-outsourcing-for-small-business-2026', destination: '/blog/call-center-outsourcing-for-small-business', permanent: true },
      { source: '/blog/call-center-staffing-best-practices-2026', destination: '/blog/call-center-staffing-best-practices', permanent: true },
      { source: '/blog/call-center-staffing-cost-2026', destination: '/blog/call-center-staffing-cost', permanent: true },
      { source: '/blog/ecommerce-customer-service-outsourcing-2026', destination: '/blog/ecommerce-customer-service-outsourcing', permanent: true },
      { source: '/blog/healthcare-call-center-outsourcing-2026', destination: '/blog/healthcare-call-center-outsourcing', permanent: true },
      { source: '/blog/inbound-call-center-outsourcing-2026', destination: '/blog/inbound-call-center-outsourcing', permanent: true },
      { source: '/blog/nearshore-call-center-outsourcing-2026', destination: '/blog/nearshore-call-center-outsourcing', permanent: true },
      { source: '/blog/offshore-call-center-outsourcing-2026', destination: '/blog/offshore-call-center-outsourcing', permanent: true },
      { source: '/blog/outbound-call-center-outsourcing-2026', destination: '/blog/outbound-call-center-outsourcing', permanent: true },
      // Guides in dashboard-guides.json with their own `path` were also served
      // at /blog/<slug> (same content, two URLs). Send the copy to the real URL.
      { source: '/blog/pricing', destination: '/pricing', permanent: true },
      { source: '/blog/real-estate', destination: '/industries/real-estate', permanent: true },
      { source: '/blog/omnichannel-customer-support-staffing', destination: '/services/omnichannel-customer-support-staffing', permanent: true },
      { source: '/blog/talent-sourcing-call-center', destination: '/services/talent-sourcing-call-center', permanent: true },
      { source: '/blog/lead-generation-agents', destination: '/services/lead-generation-agents', permanent: true },
      { source: '/blog/liveops-alternatives', destination: '/compare/liveops-alternatives', permanent: true },
      { source: '/blog/south-carolina', destination: '/locations/south-carolina', permanent: true },
      { source: '/blog/utah', destination: '/locations/utah', permanent: true },
      // Old WordPress URLs.
      { source: '/home', destination: '/', permanent: true },
      { source: '/category/:slug*', destination: '/blog', permanent: true },
      { source: '/tag/:slug*', destination: '/blog', permanent: true },
      { source: '/author/:slug*', destination: '/about', permanent: true },
    ];
  },
};

export default nextConfig;
