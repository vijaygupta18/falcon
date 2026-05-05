import type { NextConfig } from 'next';

const config: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@falcon/auth', '@falcon/db', '@falcon/types', '@falcon/ui'],
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
  images: {
    remotePatterns: [{ protocol: 'https', hostname: '**.googleusercontent.com' }],
  },
};

export default config;
