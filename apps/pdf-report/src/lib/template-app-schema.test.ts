import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { describe, expect, it } from 'vitest';
import { getDefaultTemplateAppConfig } from '@/schema/plugin-config';
import {
  buildAutoMappingPatch,
  buildFreshStandardTemplateAppConfig,
  buildTemplateAppSettingsPath,
  TEMPLATE_APP_FIELD_DEFINITIONS,
  toKintoneFormFieldProperties,
} from './template-app-schema';

const makeField = (code: string, type: string, label = code): kintoneAPI.FieldProperty =>
  ({ code, type, label }) as unknown as kintoneAPI.FieldProperty;

describe('template-app-schema', () => {
  it('toKintoneFormFieldProperties は5つの標準フィールド定義を kintone REST API 形式で組み立てる', () => {
    const props = toKintoneFormFieldProperties(TEMPLATE_APP_FIELD_DEFINITIONS);

    expect(Object.keys(props)).toEqual([
      'template_name',
      'template_json',
      'base_pdf',
      'continuation_pdf',
      'custom_font',
    ]);
    expect(props.template_name).toEqual({
      type: 'SINGLE_LINE_TEXT',
      code: 'template_name',
      label: 'テンプレート名',
      required: true,
    });
    expect(props.template_json).toEqual({
      type: 'MULTI_LINE_TEXT',
      code: 'template_json',
      label: 'テンプレート定義JSON',
      required: false,
    });
    expect(props.base_pdf).toEqual({
      type: 'FILE',
      code: 'base_pdf',
      label: 'ベースPDF',
      required: false,
    });
    expect(props.continuation_pdf).toEqual({
      type: 'FILE',
      code: 'continuation_pdf',
      label: '続紙PDF',
      required: false,
    });
    expect(props.custom_font).toEqual({
      type: 'FILE',
      code: 'custom_font',
      label: 'カスタムフォント',
      required: false,
    });
  });

  it('buildFreshStandardTemplateAppConfig は標準フィールドが揃う新規アプリの割り当てを構築する', () => {
    const fields = [
      makeField('template_name', 'SINGLE_LINE_TEXT', 'テンプレート名'),
      makeField('template_json', 'MULTI_LINE_TEXT', 'テンプレート定義JSON'),
      makeField('base_pdf', 'FILE', 'ベースPDF'),
      makeField('continuation_pdf', 'FILE', '続紙PDF'),
      makeField('custom_font', 'FILE', 'カスタムフォント'),
    ];

    expect(buildFreshStandardTemplateAppConfig('123', fields)).toEqual({
      appId: '123',
      nameFieldCode: 'template_name',
      schemaFieldCode: 'template_json',
      basePdfFieldCode: 'base_pdf',
      continuationPdfFieldCode: 'continuation_pdf',
      fontFieldCode: 'custom_font',
    });
  });

  it('buildAutoMappingPatch は既存の有効割り当てを保持しつつ未設定の標準コードのみ補完する', () => {
    const fields = [
      makeField('custom_title', 'SINGLE_LINE_TEXT', 'カスタム名'),
      makeField('template_name', 'SINGLE_LINE_TEXT', 'テンプレート名'),
      makeField('template_json', 'FILE', '定義JSON(ファイル)'),
      makeField('base_pdf', 'SINGLE_LINE_TEXT', '型不一致'),
      makeField('custom_font', 'FILE', 'カスタムフォント'),
    ];

    const current = {
      ...getDefaultTemplateAppConfig(),
      appId: '10',
      nameFieldCode: 'custom_title',
    };

    expect(buildAutoMappingPatch(current, fields)).toEqual({
      schemaFieldCode: 'template_json',
      fontFieldCode: 'custom_font',
    });
  });

  it('buildAutoMappingPatch は他項目に割り当て済みの標準コードを重複割り当てしない', () => {
    const fields = [
      makeField('base_pdf', 'FILE', 'ベースPDF'),
      makeField('continuation_pdf', 'FILE', '続紙PDF'),
    ];

    const current = {
      ...getDefaultTemplateAppConfig(),
      appId: '10',
      // 既に別項目として continuation_pdf が割り当て済み
      basePdfFieldCode: 'continuation_pdf',
    };

    expect(buildAutoMappingPatch(current, fields)).toEqual({});
  });

  it('buildTemplateAppSettingsPath は通常・ゲストスペース両方の設定パスを生成し不正IDを拒否する', () => {
    expect(buildTemplateAppSettingsPath('42', '')).toBe(
      '/k/admin/app/flow?app=42#section=settings'
    );
    expect(buildTemplateAppSettingsPath('42', '9')).toBe(
      '/k/guest/9/admin/app/flow?app=42#section=settings'
    );
    expect(() => buildTemplateAppSettingsPath('abc', '')).toThrow('Invalid appId');
    expect(() => buildTemplateAppSettingsPath('42', 'xyz')).toThrow('Invalid spaceId');
  });
});
