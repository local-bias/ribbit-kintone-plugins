import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '#edition': path.resolve(__dirname, 'src/edition/plus.ts'),
    },
  },
  test: {
    environment: 'node',
  },
});
