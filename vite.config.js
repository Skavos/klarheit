import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const base = process.env.BASE_PATH || '/';

export default defineConfig({
  base,
  build: { rollupOptions: { input: ['index.html', 'sichern.html'] } },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt', // wann eine neue Version übernimmt, entscheidet main.jsx
      includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192.png', 'pwa-512.png'],
      manifest: {
        name: 'Klarheit',
        short_name: 'Klarheit',
        description: 'Tagesplan, Aufgaben und Termine, mit der eigenen Nextcloud abgeglichen.',
        lang: 'de',
        theme_color: '#0B2318',
        background_color: '#0B2318',
        display: 'standalone',
        orientation: 'portrait',
        start_url: base,
        scope: base,
        // Langes Drücken aufs App-Icon: direkt erfassen oder in den Eingang
        shortcuts: [
          {
            name: 'Erfassen',
            short_name: 'Erfassen',
            description: 'Neue Aufgabe in den Eingang',
            url: `${base}?capture=1`,
            icons: [{ src: 'pwa-192.png', sizes: '192x192', type: 'image/png' }]
          },
          {
            name: 'Eingang',
            short_name: 'Eingang',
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
        // Über diese Seite sichern sich die anderen Apps; statt ihrer darf nie die ganze App kommen
        navigateFallbackDenylist: [/sichern\.html/],
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest}', '**/{commissioner,besley}-latin-wght-*.woff2']
      }
    })
  ]
});
