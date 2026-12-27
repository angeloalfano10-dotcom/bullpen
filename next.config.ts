import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  // Konva can also run on a server through "canvas", which this app never does.
  webpack: (config) => {
    config.externals = [...config.externals, { canvas: "canvas" }];
    return config;
  },
  // Old bookmarks from the previous layout.
  redirects: async () => [
    { source: "/dashboard/:path*", destination: "/app", permanent: false },
    { source: "/new", destination: "/app", permanent: false },
    { source: "/welcome", destination: "/", permanent: false },
  ],
};

export default nextConfig;
