/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Output standalone for Azure App Service
  // Note: Disabled on Windows dev environment due to symlink permission issues
  // Enable in production: output: 'standalone',
};

module.exports = nextConfig;
