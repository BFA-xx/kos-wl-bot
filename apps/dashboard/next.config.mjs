/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    // Keep the Prisma client server-only and unbundled (Next 14 key).
    serverComponentsExternalPackages: ["@prisma/client"],
    // Allow importing the workspace db package from the monorepo root.
    externalDir: true,
    // The font of the picture shown under a shared raffle link.
    outputFileTracingIncludes: { "/r/**": ["./assets/fonts/*.ttf"] },
  },
};

export default nextConfig;
