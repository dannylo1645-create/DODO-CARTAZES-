import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Publicado na subpasta express/ do mesmo endereço do Dodó Cartazes (ver .github/workflows/pages.yml).
export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Dodó Express',
        short_name: 'Express',
        description: 'Atalhos do hortifrúti e açougue para os caixas — Comercial Dodó',
        lang: 'pt-BR',
        theme_color: '#0b3570',
        background_color: '#f3f7fd',
        display: 'standalone',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  server: { host: true, port: 5174 },
  preview: { host: true, port: 4174 },
});
