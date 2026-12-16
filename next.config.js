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
    return ["personal-loan", "home-loan", "loan-against-property", "car-loan", "used-car-loan", "two-wheeler-loan", "gold-loan"]
      .map((p) => ({ source: `/${p}`, destination: "/unsecured-loans", permanent: false }));
  },
};

module.exports = nextConfig;
