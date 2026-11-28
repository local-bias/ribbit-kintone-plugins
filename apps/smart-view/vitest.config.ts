import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '#edition': fileURLToPath(new URL('./src/edition/oss.ts', import.meta.url)),
      '#edition-config': fileURLToPath(new URL('./src/edition/config-oss.ts', import.meta.url)),
      '#edition-desktop': fileURLToPath(new URL('./src/edition/desktop-oss.ts', import.meta.url)),
    },
  },
  test: {
    environment: 'happy-dom',
    environmentOptions: {
      happyDOM: {
        // currentAppIdAtom 等が参照する kintone のアプリURLを再現する
        url: 'https://example.cybozu.com/k/1/',
      },
    },
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
