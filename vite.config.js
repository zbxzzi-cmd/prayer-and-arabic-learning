import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',

      // SW is fully disabled during development — prevents HMR conflicts and stale cache
      devOptions: {
        enabled: false,
      },

      // Auto-generate icons from source SVG at build time.
      // Produces: favicon.ico, pwa-192x192.png, pwa-512x512.png,
      //           maskable-icon-512x512.png, apple-touch-icon-180x180.png
      pwaAssets: {
        disabled: false,
        preset: 'minimal',
        image: 'public/vite.svg',
        overrideManifestIcons: true,
      },

      // Web app manifest defined inline — no separate manifest.json file
      manifest: {
        name: 'Prayer & Arabic Learning',
        short_name: 'SalatLearn',
        description: 'Learn Salat recitation and Arabic pronunciation with Tajweed guidance',
        start_url: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#8CAE96',
        background_color: '#FDFBF7',
        lang: 'en',
        // Placeholder entries — replaced at build time by pwaAssets generator
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },

      workbox: {
        // Precache the app shell + teacher phrase .wav clips (excluding large _expl clips)
        // so all verses stay playable offline even before being opened online.
        globPatterns: ['**/*.{js,css,html,ico,svg,woff,woff2,png}', 'custom_audio/rec_*.wav'],
        globIgnores: ['**/*_expl*'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,

        // SPA shell fallback for client-side routing.
        // /api/* is explicitly excluded — never let the SW intercept Express responses.
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/^\/api\//],

        runtimeCaching: [
          // SPA navigation — NetworkFirst; API routes are never intercepted
          {
            urlPattern: ({ request, url }) =>
              request.mode === 'navigate' && !url.pathname.startsWith('/api/'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'app-shell',
              networkTimeoutSeconds: 3,
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          // JS bundles and CSS — NetworkFirst so code changes ship immediately
          {
            urlPattern: ({ request }) =>
              ['style', 'script', 'worker'].includes(request.destination),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'static-assets',
              networkTimeoutSeconds: 3,
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          // App images and web fonts — NetworkFirst
          {
            urlPattern: ({ request, url }) =>
              ['image', 'font'].includes(request.destination) &&
              !url.pathname.startsWith('/api/'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'media-assets',
              networkTimeoutSeconds: 3,
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          // Teacher-recorded audio (/custom_audio/*) — NetworkFirst so new recordings
          // are always fetched fresh; cached version used only when offline
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/custom_audio/'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'teacher-audio',
              networkTimeoutSeconds: 5,
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          // Local ONNX Runtime WASM binaries — CacheFirst so offline PWA never loses AI engine
          {
            urlPattern: ({ url }) => url.pathname.endsWith('.wasm'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'ort-wasm-assets',
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],

  server: {
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
})
