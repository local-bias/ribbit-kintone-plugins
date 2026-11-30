import { createAppVitestConfig } from '@repo/vitest-config';

export default createAppVitestConfig(import.meta.url, {
  environment: 'happy-dom',
  aliases: {
    '#edition': './src/edition/oss.ts',
    '#edition-desktop': './src/edition/desktop-oss.ts',
  },
  include: ['src/**/*.test.{ts,tsx}'],
});
