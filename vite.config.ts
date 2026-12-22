import { defineConfig } from 'vitest/config';

// `base: './'` keeps every asset path relative, so the built game can be put in
// any folder of any static host without rebuilding.
export default defineConfig({
  base: './',
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  build: {
    target: 'es2022',
    // Phaser alone is larger than Vite's default warning limit.
    chunkSizeWarningLimit: 2500,
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
});
