import type { NextConfig } from "next";

import widths from "./preview-widths.json";

const nextConfig: NextConfig = {
  output: "export",
  images: { deviceSizes: widths, imageSizes: [] },
  trailingSlash: true,
  devIndicators: false,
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
