/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@edutrack/shared'],
  output: 'standalone',
};

export default nextConfig;
