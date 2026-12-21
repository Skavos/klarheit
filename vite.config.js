import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const base = process.env.BASE_PATH || '/';

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192.png', 'pwa-512.png'],
      manifest: {
        name: 'Klarheit — GTD Cockpit',
        short_name: 'Klarheit',
        description: 'Minimalistisches GTD-Cockpit mit Nextcloud-CalDAV-Sync für Kalender & Tasks.',
        lang: 'de',
        theme_color: '#121211',
        background_color: '#121211',
        display: 'standalone',
        orientation: 'portrait',
        start_url: base,
        scope: base,
        // Langes Drücken aufs App-Icon: direkt erfassen oder in die Inbox
        shortcuts: [
          {
            name: 'Erfassen',
            short_name: 'Erfassen',
            description: 'Neue Aufgabe in die Inbox',
            url: `${base}?capture=1`,
            icons: [{ src: 'pwa-192.png', sizes: '192x192', type: 'image/png' }]
          },
          {
            name: 'Inbox',
            short_name: 'Inbox',
            url: `${base}?view=inbox`,
            icons: [{ src: 'pwa-192.png', sizes: '192x192', type: 'image/png' }]
          }
        ],
        // Android „Teilen → Klarheit“: Text oder Link landet vorausgefüllt im Erfassen-Fenster
        share_target: {
          action: base,
          method: 'GET',
          params: { title: 'title', text: 'text', url: 'url' }
        },
        icons: [
          {
            src: 'pwa-192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'pwa-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest}'],
        // Schriften nach dem ersten Laden lokal halten → schneller Start, auch offline gleiche Optik
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.origin === 'https://fonts.googleapis.com',
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'google-fonts-css' }
          },
          {
            urlPattern: ({ url }) => url.origin === 'https://fonts.gstatic.com',
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-files',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] }
            }
          }
        ]
      }
    })
  ]
});
