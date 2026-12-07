import { createAppVitestConfig } from '@repo/vitest-config';

export default createAppVitestConfig(import.meta.url, {
  aliases: {
    '#edition': './src/edition/oss.ts',
    '#edition-desktop': './src/edition/desktop-oss.ts',
  },
  include: ['src/**/*.test.{ts,tsx}'],
});
