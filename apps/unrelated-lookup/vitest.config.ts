import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '#edition': path.resolve(__dirname, './src/edition/oss.ts'),
      '#edition-desktop': path.resolve(__dirname, './src/edition/desktop-oss.ts'),
    },
  },
  test: {
    setupFiles: ['./vitest.setup.ts'],
  },
});
