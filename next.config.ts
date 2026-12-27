import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep Cache Components off so local preview without Clerk keys can still
  // render the public page and setup banner during `next build`.
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
