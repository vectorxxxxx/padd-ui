import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  eslint: {
    dirs: ["app", "components", "hooks", "lib", "providers"]
  },
  experimental: {
    reactCompiler: true,
    optimizePackageImports: ["lucide-react", "framer-motion"]
  }
};

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

export default withNextIntl(nextConfig);
