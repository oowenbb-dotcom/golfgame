import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative base so the built site works from a GitHub Pages project URL
  // (https://<user>.github.io/<repo>/) as well as a custom domain.
  base: './',
  build: {
    target: 'es2020',
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    chunkSizeWarningLimit: 1200
  },
  server: { port: 5173, host: true },
  preview: { port: 4173, host: true },
  test: {
    environment: 'node',
    include: ['test/**/*.test.js'],
    reporters: ['default']
  }
});
