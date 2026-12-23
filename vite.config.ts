/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './', // relative paths so it works under GitHub Pages' /<repo>/ subpath
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['fonts/*.woff2', 'icon.svg'],
      manifest: {
        name: 'دفترچه‌ی ساخت',
        short_name: 'دفترچه',
        description: 'حساب خرج و سهم شریک‌ها در پروژه‌های ساختمانی کوچک',
        lang: 'fa',
        dir: 'rtl',
        theme_color: '#B45309',
        background_color: '#FAF7F2',
        display: 'standalone',
        start_url: './',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,woff2,wasm}'], maximumFileSizeToCacheInBytes: 5 * 1024 * 1024 },
    }),
  ],
  optimizeDeps: { exclude: ['@sqlite.org/sqlite-wasm'] },
  worker: { format: 'es' },
  server: { port: 5173 },
  test: { environment: 'node', include: ['tests/unit/**/*.test.ts'] },
});
