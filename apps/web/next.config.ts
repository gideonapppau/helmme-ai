import type { NextConfig } from "next";
const config: NextConfig = {
  transpilePackages: ["@helmme/context-engine"],
  // The icon pack has thousands of icons. Load only the ones we use.
  experimental: { optimizePackageImports: ["@hugeicons/core-free-icons"] },
  serverExternalPackages: ["pg"],
  poweredByHeader: false,
  headers: async () => [{
    source: "/:path*",
    headers: [
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    ],
  }],
};
export default config;
