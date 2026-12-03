import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Hide the floating dev badge: it overlaps the sidebar footer in demos.
  devIndicators: false,
};

export default nextConfig;
