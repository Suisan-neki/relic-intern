import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // review/ のプロンプトは実行時にファイルとして読むので、デプロイ時に API ルートへ同梱する
  outputFileTracingIncludes: {
    "/api/review": ["./review/**/*"],
    "/api/cross": ["./review/**/*"],
  },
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
