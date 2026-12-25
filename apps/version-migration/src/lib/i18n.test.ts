import { describe, expect, it } from 'vitest';
import { t } from './i18n';

describe('version-migration i18n', () => {
  it('migration.notification の文言を取得できる', () => {
    const message = t('migration.notification');
    expect(typeof message).toBe('string');
    expect(message.length).toBeGreaterThan(0);
  });
});
