import { createAppVitestConfig } from '@repo/vitest-config';

export default createAppVitestConfig(import.meta.url, {
  kintoneSetup: false,
  include: ['src/**/*.test.ts'],
});
