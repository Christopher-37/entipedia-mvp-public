/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@entipedia/core", "@entipedia/db", "@entipedia/ui", "@entipedia/utils"],
  experimental: {
    typedRoutes: true,
  },
};

module.exports = nextConfig;
