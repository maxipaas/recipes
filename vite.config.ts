import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeManifestIcons: false,
      manifest: {
        name: 'Rezeptbuch',
        short_name: 'Rezeptbuch',
        description: 'Rezeptbuch, gemeinsame Einkaufsliste und Rezepte einlesen',
        lang: 'de',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#F5F1EE',
        theme_color: '#F5F1EE',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallback: '/index.html',
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,woff2}'],
        globIgnores: ['**/logo.png'], // nur Vorlage für die Icons
        runtimeCaching: [
          {
            // Rezeptfotos aus Supabase Storage. Die Adresse enthält ein Zugangs-Token,
            // das sich ändert: deshalb ohne Query merken, damit Fotos auch offline da sind.
            urlPattern: ({ url }) => url.pathname.startsWith('/storage/v1/object/sign/recipe-images/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'recipe-images',
              expiration: { maxEntries: 400, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
              plugins: [
                {
                  cacheKeyWillBeUsed: async ({ request }) => {
                    const u = new URL(request.url)
                    return u.origin + u.pathname
                  },
                },
              ],
            },
          },
        ],
      },
    }),
  ],
})
