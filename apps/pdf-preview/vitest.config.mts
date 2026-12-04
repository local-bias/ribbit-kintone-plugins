import { createAppVitestConfig } from '@repo/vitest-config';

export default createAppVitestConfig(import.meta.url, {
  environment: 'happy-dom',
});
