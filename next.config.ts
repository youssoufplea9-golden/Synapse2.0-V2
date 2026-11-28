import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Standalone output for Docker deployment
  output: "standalone",

  // React strict mode for development
  reactStrictMode: true,

  // Powered by header disabled for security
  poweredByHeader: false,

  // Compress responses
  compress: true,

  // Image optimization
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com", // Google OAuth avatars
      },
      {
        protocol: "https",
        hostname: "avatars.githubusercontent.com", // GitHub avatars
      },
    ],
  },

  // Security headers (supplementing Nginx)
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-DNS-Prefetch-Control",
            value: "on",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
        ],
      },
      {
        // Prevent caching of API routes
        source: "/api/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "no-store, no-cache, must-revalidate",
          },
        ],
      },
    ];
  },

  // Webpack customizations
  webpack: (config, { isServer }) => {
    // Suppress warnings for optional dependencies
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
      };
    }
    return config;
  },

  // Experimental features for Next.js 15
  experimental: {
    // Server Actions
    serverActions: {
      bodySizeLimit: "2mb",
      allowedOrigins: [
        process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
      ].map((url) => new URL(url).host),
    },
    // Optimized package imports
    optimizePackageImports: [
      "@supabase/supabase-js",
      "framer-motion",
      "lucide-react",
      "date-fns",
      "zod",
    ],
  },
};

export default nextConfig;
