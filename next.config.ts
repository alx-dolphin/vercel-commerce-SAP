import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  experimental: {
    inlineCss: true,
  },
  images: {
    formats: ["image/avif", "image/webp"],
    localPatterns: [
      {
        // Allow any path and query string on media proxy route (SAP uses context parameter)
        pathname: "/api/media/**",
      },
    ],
    remotePatterns: [
      {
        // SAP Commerce Cloud media server
        protocol: "https",
        hostname: "*.cloudapp.azure.com",
      },
      {
        // SAP Commerce Cloud CDN (add your specific hostname)
        protocol: "https",
        hostname: "*.hybris.com",
      },
      {
        // KPS SAP Commerce 2211 sandbox
        protocol: "https",
        hostname: "*.uk.kps.com",
      },
    ],
  },
};

export default nextConfig;
