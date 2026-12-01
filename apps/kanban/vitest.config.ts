import { createAppVitestConfig } from '@repo/vitest-config';

export default createAppVitestConfig(import.meta.url, {
  aliases: {
    '#edition': './src/edition/oss.ts',
  },
});
