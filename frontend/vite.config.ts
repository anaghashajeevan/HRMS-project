// // frontend/vite.config.ts
// import { defineConfig } from 'vite'
// import react from '@vitejs/plugin-react'
// import tailwindcss from '@tailwindcss/vite'

// export default defineConfig({
//   // HRMS is served only beneath the authenticated SSO portal route.
//   base: '/hrms/',
//   plugins: [
//     react(),
//     tailwindcss(),
//   ],
//   server: {
//     proxy: {
//       '/hrms/api': {
//         target: 'http://127.0.0.1:8000',
//         changeOrigin: true,
//         rewrite: (path) => path.replace(/^\/hrms/, ''),
//       },
//     },
//   },
// })



// frontend/vite.config.ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // HRMS is served only beneath the authenticated SSO portal route.
  base: '/hrms/',
  // The SEUIC scanner uses an older Android WebView that cannot parse the
  // OKLCH colors emitted by Tailwind v4. Emit compatible RGB CSS instead.
  css: {
    transformer: 'lightningcss',
    lightningcss: {
      targets: { android: 80 << 16 },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // Deploy UI fixes to installed handheld PWAs immediately instead of
      // leaving a stale CSS bundle behind a manual update prompt.
      registerType: 'autoUpdate',
      useCredentials: true, // manifest is fetched with login cookies, since HRMS sits behind SSO
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'NL Tec HRMS',
        short_name: 'HRMS',
        description: 'Human Resource Management System',
        theme_color: '#ffffff',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/hrms/',
        scope: '/hrms/',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/hrms/index.html',
        navigateFallbackAllowlist: [/^\/hrms\//],
        navigateFallbackDenylist: [/^\/hrms\/api/],
        runtimeCaching: [
          {
            // HRMS holds payroll and personal data, so never cache API responses
            urlPattern: ({ url }) => url.pathname.startsWith('/hrms/api'),
            handler: 'NetworkOnly',
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  server: {
    proxy: {
      '/hrms/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/hrms/, ''),
      },
    },
  },
})
