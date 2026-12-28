import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  // Konva can also run on a server through "canvas", which this app never does.
  webpack: (config) => {
    config.externals = [...config.externals, { canvas: "canvas" }];
    return config;
  },
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
      ],
    },
    {
      source: "/q/:path*",
      headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
    },
  ],
  // Old bookmarks from the previous layout.
  redirects: async () => [
    { source: "/dashboard/:path*", destination: "/app", permanent: false },
    { source: "/new", destination: "/app", permanent: false },
    { source: "/welcome", destination: "/", permanent: false },
  ],
};

export default nextConfig;
