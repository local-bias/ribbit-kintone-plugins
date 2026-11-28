import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'happy-dom',
    // 既定では CSS が空文字に置き換えられ、`?inline` で読み込んだ共通スタイルを検証できないため
    css: true,
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
