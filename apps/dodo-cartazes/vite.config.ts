import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';

/**
 * `vite build --mode standalone` gera UM único arquivo HTML (fontes e código embutidos)
 * que abre com dois cliques no computador, sem servidor e sem internet. Sem PWA nesse modo.
 */

export default defineConfig(({ mode }) => ({
  base: './',
  define: { __STANDALONE__: JSON.stringify(mode === 'standalone') },
  resolve: mode === 'standalone'
    ? { alias: { 'virtual:pwa-register': fileURLToPath(new URL('./src/stubs/pwa-register.ts', import.meta.url)) } }
    : {},
  plugins: [
    react(),
    mode === 'standalone' ? viteSingleFile() : VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Dodó Cartazes',
        short_name: 'Cartazes',
        description: 'Criação e impressão de cartazes de preços — Comercial Dodó',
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
      workbox: {
        // fontes TTF também ficam em cache para funcionar offline
        globPatterns: ['**/*.{js,css,html,svg,png,ttf,woff2,webmanifest}'],
        // módulos opcionais do jsPDF (html2canvas, dompurify, canvg) não são usados
        globIgnores: ['**/html2canvas-*.js', '**/purify.es-*.js', '**/index.es-*.js'],
        // o Dodó Express mora na subpasta express/ do mesmo endereço: não responder por ele
        navigateFallbackDenylist: [/\/express(\/|$)/],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
    }),
  ],
  build: mode === 'standalone'
    ? { outDir: 'dist-standalone', assetsInlineLimit: () => true, chunkSizeWarningLimit: 4000 }
    : { chunkSizeWarningLimit: 900 },
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 },
}));
