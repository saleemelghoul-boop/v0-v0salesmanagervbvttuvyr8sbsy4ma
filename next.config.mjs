/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  webpack: (config, { isServer }) => {
    config.cache = {
      type: 'filesystem',
      buildDependencies: {
        config: [__filename],
      },
      cacheDirectory: '.next/cache/webpack',
      hashAlgorithm: 'sha512',
      name: isServer ? 'server' : 'client',
      maxAge: 1000 * 60 * 60 * 24 * 30, // 30 days
      managedPaths: ['node_modules'],
      version: '1.0.0',
    }
    return config
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://vercel.live https://*.vercel.app",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "img-src 'self' data: blob: https://*.supabase.co https://*.supabase.com https://*.vercel-storage.com https://hebbkx1anhila5yf.public.blob.vercel-storage.com",
              "font-src 'self' data: https://fonts.gstatic.com https://fonts.googleapis.com",
              "connect-src 'self' https://*.supabase.co https://*.supabase.com wss://*.supabase.co wss://*.supabase.com https://ogizfebsbbvswmavxzco.supabase.co https://api.v0.app https://v0.dev https://v0.app https://*.v0.app https://vercel.live https://vercel.com https://*.vercel.app https://*.vercel.com https://*.pusher.com wss://*.pusher.com https://*.blob.vercel-storage.com https://blobs.vusercontent.net https://*.vusercontent.net https://fides-vercel.us.fides.ethyca.com https://cdn-api.ethyca.com https://privacy-vercel.us.fides.ethyca.com https://*.sentry.io https://huggingface.co https://cdn.jsdelivr.net https://*.cr-relay.com https://wa.me https://api.whatsapp.com",
              "frame-src 'self' https://vercel.live",
              "worker-src 'self' blob:",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
            ].join('; '),
          },
        ],
      },
    ]
  },
}

export default nextConfig

