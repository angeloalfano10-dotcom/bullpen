import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  // Old bookmarks from the previous layout.
  redirects: async () => [
    { source: "/dashboard/:path*", destination: "/", permanent: false },
    { source: "/new", destination: "/", permanent: false },
  ],
};

export default nextConfig;
