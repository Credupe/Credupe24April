/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: true },
  // Performance
  compress: true,
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  allowedDevOrigins: [
     "localhost",
     "*.preview.emergentagent.com",
     "*.preview.emergentcf.cloud",
     "*.*.preview.emergentcf.cloud",
  ],
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "date-fns",
      "recharts",
      "framer-motion",
    ],
  },
  images: { unoptimized: true },
  async redirects() {
    const removed = ["personal-loan", "home-loan", "loan-against-property", "car-loan", "used-car-loan", "two-wheeler-loan", "gold-loan",
      "education-loan", "business-loan", "micro-loan", "credit-cards", "loan-intelligence", "study-in-india"];
    return [
      ...removed.map((p) => ({ source: `/${p}`, destination: "/unsecured-loans", permanent: false })),
      { source: "/study-abroad/:path*", destination: "/unsecured-loans", permanent: false },
      { source: "/study-in-india/:path*", destination: "/unsecured-loans", permanent: false },
      { source: "/mobile/:path*", destination: "/apply", permanent: false },
      { source: "/portfolio", destination: "/customer-dashboard", permanent: false },
      { source: "/employee-login", destination: "/login", permanent: false },
      { source: "/mobile-utility-tool/:slug(credit-card|education-loan)", destination: "/apply", permanent: false },
      { source: "/calculator/:slug((?!personal-loan).*)", destination: "/calculators", permanent: false },
    ];
  },
};

module.exports = nextConfig;
