import { describe, expect, it } from 'vitest';
import {
  createConfig,
  getNewCondition,
  LatestPluginConfigSchema,
  migrateConfig,
} from './plugin-config';

describe('corporate-number plugin-config schema', () => {
  it('createConfig() が有効な最新スキーマの初期設定を返す', () => {
    const config = createConfig();
    const parsed = LatestPluginConfigSchema.safeParse(config);
    expect(parsed.success).toBe(true);
    expect(config.version).toBe(1);
    expect(config.common.enableCorporateApi).toBe(true);
    expect(config.common.enableInvoiceApi).toBe(true);
    expect(config.conditions).toHaveLength(1);
    expect(config.conditions[0]?.overwriteMode).toBe('always');
    expect(config.conditions[0]?.postCodeFormat).toBe('withHyphen');
    expect(config.conditions[0]?.statusLabels.invoiceValid).toBe('登録済');
  });

  it('migrateConfig() は最新設定をそのまま保持する', () => {
    const config = createConfig();
    config.common.applicationId = '1234567890123';
    config.conditions[0] = {
      ...getNewCondition(),
      memo: '取引先マスタ',
      corporateNumberFieldCode: 'corporate_no',
      invoiceNumberFieldCode: 'invoice_no',
    };
    const migrated = migrateConfig(config);
    expect(migrated).toEqual(config);
  });

  it('migrateConfig() は欠落フィールドをデフォルト値で補完する', () => {
    const partial = {
      version: 1,
      common: {
        applicationId: '9999999999999',
      },
      conditions: [
        {
          id: 'cond-1',
          memo: '部分設定',
          corporateNumberFieldCode: 'corp_num',
          mappings: {
            name: 'company_name',
          },
          statusLabels: {
            invoiceValid: '課税事業者',
          },
        },
      ],
    };

    const migrated = migrateConfig(partial);
    expect(migrated.common.applicationId).toBe('9999999999999');
    expect(migrated.common.enableCorporateApi).toBe(true);
    expect(migrated.conditions).toHaveLength(1);
    expect(migrated.conditions[0]?.mappings.name).toBe('company_name');
    expect(migrated.conditions[0]?.mappings.postCode).toBe('');
    expect(migrated.conditions[0]?.statusLabels.invoiceValid).toBe('課税事業者');
    expect(migrated.conditions[0]?.statusLabels.invoiceUnregistered).toBe('未登録');
  });

  it('migrateConfig() は不正な入力に対してデフォルト設定へフォールバックする', () => {
    const migrated = migrateConfig(null);
    expect(LatestPluginConfigSchema.safeParse(migrated).success).toBe(true);
    expect(migrated.conditions).toHaveLength(1);
  });
});
