import path from 'path';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { aiApiPlugin } from './vite-plugin-ai-api';

export default defineConfig({
  server: {
    port: 3000,
    host: '0.0.0.0',
  },
  plugins: [react(), aiApiPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('react-leaflet') || id.includes('leaflet')) return 'maps';
          if (id.includes('recharts') || id.includes('d3-')) return 'charts';
          return undefined;
        },
      },
    },
  },
  // No API keys in client – Gemini is called only from /api/ai on the server
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
  test: {
    globals: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      exclude: ['node_modules/', 'vitest.setup.ts', '**/*.test.{ts,tsx}', '**/*.spec.{ts,tsx}', 'server/**'],
    },
    projects: [
      {
        test: {
          name: 'frontend',
          environment: 'jsdom',
          setupFiles: ['./vitest.setup.ts'],
          include: ['tests/frontend/**/*.{test,spec}.{ts,tsx}'],
          exclude: ['node_modules/**'],
        },
      },
      {
        test: {
          name: 'server',
          environment: 'node',
          include: ['tests/server/**/*.{test,spec}.{js,ts}'],
          exclude: ['node_modules/**'],
        },
      },
    ],
  },
});
