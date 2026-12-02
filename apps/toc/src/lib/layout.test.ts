import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { describe, expect, it } from 'vitest';
import {
  buildAutoTocHeadingSpecs,
  buildFormLayoutCatalog,
  buildImportedConditions,
  buildManualTocHeadingSpecs,
  needsFormMetadata,
  parseLabelText,
} from './layout';
import { createConfig } from './plugin';

const labelField = (label: string, elementId?: string): kintoneAPI.LayoutField =>
  ({
    type: 'LABEL',
    label,
    ...(elementId ? { elementId } : {}),
  }) as kintoneAPI.LayoutField;

const spacerField = (elementId: string): kintoneAPI.LayoutField =>
  ({
    type: 'SPACER',
    elementId,
  }) as kintoneAPI.LayoutField;

const sampleLayout: kintoneAPI.Layout = [
  {
    type: 'ROW',
    fields: [
      labelField('<div><b>トップ見出し</b></div>', 'lbl_top'),
      labelField('   '), // 空ラベル（domIndexカウントのみ進める）
      spacerField('sp_top'),
      spacerField(''), // 要素IDなしスペースは除外
    ],
  },
  {
    type: 'GROUP',
    code: 'grp_basic',
    layout: [
      {
        type: 'ROW',
        fields: [labelField('<p>基本サブ見出し</p>'), spacerField('sp_in_basic')],
      },
    ],
  },
  {
    type: 'GROUP',
    code: 'grp_billing',
    layout: [
      {
        type: 'ROW',
        fields: [labelField('請求メモ', 'lbl_billing')],
      },
    ],
  },
];

const sampleProperties = {
  grp_basic: {
    type: 'GROUP',
    code: 'grp_basic',
    label: '基本情報',
    noLabel: false,
    openGroup: true,
  },
  grp_billing: {
    type: 'GROUP',
    code: 'grp_billing',
    label: '請求情報',
    noLabel: false,
    openGroup: false,
  },
} as unknown as kintoneAPI.FieldProperties;

describe('layout catalog & TOC spec builders', () => {
  it('parseLabelText はHTMLタグと余分な空白を除去する', () => {
    expect(parseLabelText('<div><span>見出し</span>\n  <strong>A</strong></div>')).toBe('見出し A');
    expect(parseLabelText('')).toBe('');
  });

  it('buildFormLayoutCatalog はグループ・ラベル・スペースを出現順とdomIndex付きで抽出する', () => {
    const catalog = buildFormLayoutCatalog(sampleLayout, sampleProperties);

    expect(catalog.groups).toEqual([
      { code: 'grp_basic', label: '基本情報', domIndex: 0 },
      { code: 'grp_billing', label: '請求情報', domIndex: 1 },
    ]);

    expect(catalog.totalLabelCount).toBe(4);
    expect(catalog.labels).toEqual([
      {
        elementId: 'lbl_top',
        text: 'トップ見出し',
        key: 'lbl_top',
        parentGroupCode: undefined,
        domIndex: 0,
      },
      {
        elementId: '',
        text: '基本サブ見出し',
        key: '基本サブ見出し',
        parentGroupCode: 'grp_basic',
        domIndex: 2,
      },
      {
        elementId: 'lbl_billing',
        text: '請求メモ',
        key: 'lbl_billing',
        parentGroupCode: 'grp_billing',
        domIndex: 3,
      },
    ]);

    expect(catalog.spaces).toEqual([
      { elementId: 'sp_top', parentGroupCode: undefined },
      { elementId: 'sp_in_basic', parentGroupCode: 'grp_basic' },
    ]);
  });

  it('buildAutoTocHeadingSpecs はグループ有効時に配下要素を level=1 にし、スペース上書きを無効化する', () => {
    const catalog = buildFormLayoutCatalog(sampleLayout, sampleProperties);
    const specs = buildAutoTocHeadingSpecs(
      catalog,
      { groups: true, labels: true, spaces: true },
      '#123456'
    );

    expect(specs.map((s) => ({ type: s.targetType, label: s.label, level: s.level }))).toEqual([
      { type: 'label', label: 'トップ見出し', level: 0 },
      { type: 'space', label: 'sp_top', level: 0 },
      { type: 'group', label: '基本情報', level: 0 },
      { type: 'label', label: '基本サブ見出し', level: 1 },
      { type: 'space', label: 'sp_in_basic', level: 1 },
      { type: 'group', label: '請求情報', level: 0 },
      { type: 'label', label: '請求メモ', level: 1 },
    ]);
    expect(specs.every((s) => s.renderHeading === false)).toBe(true);
    expect(specs.every((s) => s.color === '#123456')).toBe(true);
  });

  it('buildAutoTocHeadingSpecs は groups=false のとき配下要素を level=0 に揃える', () => {
    const catalog = buildFormLayoutCatalog(sampleLayout, sampleProperties);
    const specs = buildAutoTocHeadingSpecs(
      catalog,
      { groups: false, labels: true, spaces: false },
      '#123456'
    );

    expect(specs.every((s) => s.level === 0)).toBe(true);
    expect(specs.map((s) => s.parentGroupCode)).toEqual([undefined, 'grp_basic', 'grp_billing']);
  });

  it('buildManualTocHeadingSpecs は空ラベルの補完と親子階層を解決する', () => {
    const catalog = buildFormLayoutCatalog(sampleLayout, sampleProperties);
    const specs = buildManualTocHeadingSpecs(
      [
        {
          id: 'c1',
          targetType: 'group',
          targetKey: 'grp_basic',
          label: '',
          color: '#111111',
          renderHeading: false,
        },
        {
          id: 'c2',
          targetType: 'space',
          targetKey: 'sp_in_basic',
          label: 'カスタム名',
          color: '#222222',
          renderHeading: true,
        },
        {
          id: 'c3',
          targetType: 'label',
          targetKey: 'lbl_billing',
          label: '',
          color: '#333333',
          renderHeading: false,
        },
        {
          id: 'c4',
          targetType: 'space',
          targetKey: '',
          label: '未設定',
          color: '#444444',
          renderHeading: true,
        },
      ],
      catalog
    );

    expect(specs).toHaveLength(3);
    expect(specs[0]).toMatchObject({
      targetType: 'group',
      label: '基本情報',
      level: 0,
      renderHeading: false,
    });
    expect(specs[1]).toMatchObject({
      targetType: 'space',
      label: 'カスタム名',
      level: 1,
      parentGroupCode: 'grp_basic',
      renderHeading: true,
    });
    // grp_billing は目次に含まれていないので level=0 だが parentGroupCode は保持される
    expect(specs[2]).toMatchObject({
      targetType: 'label',
      label: '請求メモ',
      level: 0,
      parentGroupCode: 'grp_billing',
    });
  });

  it('buildImportedConditions は重複を除外し空行を整理して追加する', () => {
    const catalog = buildFormLayoutCatalog(sampleLayout, sampleProperties);
    const result = buildImportedConditions(
      catalog,
      [
        {
          id: 'existing-1',
          targetType: 'group',
          targetKey: 'grp_basic',
          label: '既存名',
          color: '#000000',
          renderHeading: false,
        },
        {
          id: 'empty-1',
          targetType: 'space',
          targetKey: '',
          label: '',
          color: '#aaaaaa',
          renderHeading: true,
        },
      ],
      ['group'],
      '#abcdef'
    );

    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({
      id: 'existing-1',
      targetType: 'group',
      targetKey: 'grp_basic',
      label: '既存名',
      color: '#000000',
      renderHeading: false,
    });
    expect(result[1]).toMatchObject({
      targetType: 'group',
      targetKey: 'grp_billing',
      label: '請求情報',
      color: '#abcdef',
      renderHeading: false,
    });
    expect(result[1]?.id).toBeTruthy();

    // 追加対象が0件のときは既存の空行も勝手に消さずに元の配列を返す
    const existingWithEmpty = [
      {
        id: 'g1',
        targetType: 'group' as const,
        targetKey: 'grp_basic',
        label: '基本情報',
        color: '#000000',
        renderHeading: false,
      },
      {
        id: 'g2',
        targetType: 'group' as const,
        targetKey: 'grp_billing',
        label: '請求情報',
        color: '#000000',
        renderHeading: false,
      },
      {
        id: 'empty-user-row',
        targetType: 'space' as const,
        targetKey: '',
        label: '',
        color: '#aaaaaa',
        renderHeading: true,
      },
    ];
    expect(buildImportedConditions(catalog, existingWithEmpty, ['group'])).toBe(existingWithEmpty);
  });

  it('needsFormMetadata は設定に応じて必要なメタデータ取得を判定する', () => {
    const autoConfig = createConfig();
    expect(needsFormMetadata(autoConfig)).toEqual({ needsLayout: true, needsFields: true });

    const spaceOnlyMinimal = {
      ...createConfig(),
      common: {
        ...createConfig().common,
        mode: 'manual' as const,
        autoOpenGroup: false,
        hideHiddenTargets: false,
      },
      conditions: [
        {
          id: 'c1',
          targetType: 'space' as const,
          targetKey: 'sp_1',
          label: 'A',
          color: '#aaa',
          renderHeading: true,
        },
      ],
    };
    expect(needsFormMetadata(spaceOnlyMinimal)).toEqual({ needsLayout: false, needsFields: false });
  });
});
