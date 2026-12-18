import { describe, expect, it } from 'vitest';
import { createEmptyTemplateAppConfig } from '@/schema/plugin-config';
import { buildTemplateListQuery, escapeKintoneQueryString } from './template-repository';

describe('template-repository query helpers', () => {
  it('escapeKintoneQueryString がバックスラッシュとダブルクォートをエスケープする', () => {
    expect(escapeKintoneQueryString('A"B\\C')).toBe('A\\"B\\\\C');
  });

  it('buildTemplateListQuery が対象アプリIDとカテゴリを安全に組み立てる', () => {
    const templateApp = {
      ...createEmptyTemplateAppConfig(),
      appId: '10',
      nameFieldCode: 'template_name',
      dataFieldCode: 'template_data',
      targetAppIdFieldCode: 'target_app_id',
      categoryFieldCode: 'template_category',
    };

    expect(
      buildTemplateListQuery({
        templateApp,
        currentAppId: '42',
        categoryFilter: '営業"重要"',
      })
    ).toBe('(target_app_id = "42" or target_app_id = "") and template_category = "営業\\"重要\\""');
  });

  it('不正なアプリIDや危険文字を含むフィールドコードはクエリに含めない', () => {
    const templateApp = {
      ...createEmptyTemplateAppConfig(),
      targetAppIdFieldCode: 'bad field',
      categoryFieldCode: 'cat',
    };

    expect(
      buildTemplateListQuery({
        templateApp,
        currentAppId: '42 or 1=1',
        categoryFilter: '通常',
      })
    ).toBe('cat = "通常"');
  });
});
