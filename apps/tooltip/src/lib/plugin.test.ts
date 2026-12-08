import assert from 'node:assert/strict';
import { test } from 'vitest';

const loadPlugin = () => import('./plugin');

test('migrateConfig: v5 -> v6 で既存個別デザインを維持しつつ新フィールドを補完する', async () => {
  const { DEFAULT_MAX_WIDTH, getDefaultCommonConfig, migrateConfig } = await loadPlugin();
  const migrated = migrateConfig({
    version: 5,
    conditions: [
      {
        id: 'cond-1',
        fieldCode: 'customer_name',
        label: '<p>顧客名を入力</p>',
        type: 'icon',
        emoji: '😀',
        iconType: 'warning',
        iconColor: '#ff0000',
        targetEvents: ['create', 'edit'],
        backgroundColor: '#112233',
        foregroundColor: '#ffffff',
        contentMode: 'richText',
        html: '',
      },
    ],
  });

  assert.equal(migrated.version, 6);
  assert.deepEqual(migrated.common, getDefaultCommonConfig());
  assert.equal(migrated.conditions.length, 1);

  const [condition] = migrated.conditions;
  assert.ok(condition);
  assert.equal(condition.enabled, true);
  assert.equal(condition.useCommonDesign, false);
  assert.equal(condition.iconType, 'warning');
  assert.equal(condition.iconColor, '#ff0000');
  assert.equal(condition.iconSize, 'md');
  assert.equal(condition.trigger, 'hover');
  assert.equal(condition.placement, 'auto');
  assert.equal(condition.maxWidth, DEFAULT_MAX_WIDTH);
  assert.equal(condition.backgroundColor, '#112233');
  assert.equal(condition.foregroundColor, '#ffffff');
});

test('migrateConfig: v1 -> v6 まで連鎖的にマイグレーションできる', async () => {
  const { migrateConfig } = await loadPlugin();
  const migrated = migrateConfig({
    version: 1,
    conditions: [{ field: 'title', label: '1行目\n2行目' }],
  });

  assert.equal(migrated.version, 6);
  assert.equal(migrated.conditions[0]?.fieldCode, 'title');
  assert.equal(migrated.conditions[0]?.label, '1行目<br>2行目');
  assert.equal(migrated.conditions[0]?.enabled, true);
  assert.equal(migrated.conditions[0]?.useCommonDesign, false);
  assert.equal(migrated.conditions[0]?.trigger, 'hover');
});

test('migrateConfig: label が欠損した v1 / バージョン未指定データでもクラッシュせず安全に正規化する', async () => {
  const { migrateConfig } = await loadPlugin();
  const migrated = migrateConfig({
    version: 1,
    conditions: [{ field: 'title' } as { field: string; label: string }],
  });

  assert.equal(migrated.version, 6);
  assert.equal(migrated.conditions.length, 1);
  assert.equal(migrated.conditions[0]?.fieldCode, 'title');
  assert.equal(migrated.conditions[0]?.label, '');

  const migratedUnknown = migrateConfig({
    conditions: [{ id: 'other-plugin-condition' }],
  } as unknown as Parameters<typeof migrateConfig>[0]);

  assert.equal(migratedUnknown.version, 6);
  assert.equal(migratedUnknown.conditions.length, 1);
  assert.equal(migratedUnknown.conditions[0]?.fieldCode, '');
  assert.equal(migratedUnknown.conditions[0]?.label, '');

  const migratedStringVersion = migrateConfig({
    version: '1',
    conditions: [{ field: 'str_ver_field', label: '行1\n行2' }],
  } as unknown as Parameters<typeof migrateConfig>[0]);

  assert.equal(migratedStringVersion.version, 6);
  assert.equal(migratedStringVersion.conditions[0]?.fieldCode, 'str_ver_field');
  assert.equal(migratedStringVersion.conditions[0]?.label, '行1<br>行2');
});

test('sanitizePluginConfig / migrateConfig: null や配列が混入した v6 条件配列も安全に除外して正規化する', async () => {
  const { createConfig, migrateConfig, sanitizePluginConfig } = await loadPlugin();
  const base = createConfig();
  const validCondition = base.conditions[0];
  assert.ok(validCondition);
  validCondition.fieldCode = 'valid_field';

  const corrupted = {
    version: 6,
    common: base.common,
    conditions: [validCondition, null, undefined, ['invalid-array']],
  } as unknown as Parameters<typeof sanitizePluginConfig>[0];

  const sanitized = sanitizePluginConfig(corrupted, { sanitizeHtml: (value) => value });
  assert.equal(sanitized.conditions.length, 1);
  assert.equal(sanitized.conditions[0]?.fieldCode, 'valid_field');

  const migrated = migrateConfig(corrupted);
  assert.equal(migrated.conditions.length, 1);
  assert.equal(migrated.conditions[0]?.fieldCode, 'valid_field');
});

test('restorePluginConfigResult: conditions を持たない不正な保存設定時は初期設定へフォールバックし error を返す', async () => {
  const { restorePluginConfigResult } = await loadPlugin();
  const globalRecord = globalThis as unknown as {
    kintone?: { plugin?: { app?: { getConfig?: (id: string) => Record<string, string> } } };
  };
  const prevKintone = globalRecord.kintone;
  globalRecord.kintone = {
    plugin: {
      app: {
        getConfig: () => ({ config: JSON.stringify({ foo: 'bar' }) }),
      },
    },
  };

  try {
    const result = restorePluginConfigResult();
    assert.ok(result.error instanceof Error);
    assert.equal(result.config.version, 6);
    assert.equal(result.config.conditions.length, 1);
  } finally {
    globalRecord.kintone = prevKintone;
  }
});

test('resolveTooltipDesign: useCommonDesign に応じて共通設定または個別設定を返す', async () => {
  const { getDefaultCommonConfig, getNewCondition, resolveTooltipDesign } = await loadPlugin();
  const common = {
    ...getDefaultCommonConfig(),
    iconType: 'help' as const,
    iconColor: '#2563eb',
    iconSize: 'sm' as const,
    backgroundColor: '#1e40af',
    foregroundColor: '#eff6ff',
    trigger: 'click' as const,
    placement: 'bottom' as const,
    maxWidth: 520,
  };

  const sharedCondition = {
    ...getNewCondition(common),
    useCommonDesign: true,
    iconType: 'error' as const,
    trigger: 'hover' as const,
  };
  const customCondition = {
    ...getNewCondition(common),
    useCommonDesign: false,
    iconType: 'success' as const,
    iconSize: 'lg' as const,
    trigger: 'focus' as const,
    placement: 'right' as const,
    maxWidth: 240,
  };

  const resolvedShared = resolveTooltipDesign(sharedCondition, common);
  assert.equal(resolvedShared.iconType, 'help');
  assert.equal(resolvedShared.iconSize, 'sm');
  assert.equal(resolvedShared.trigger, 'click');
  assert.equal(resolvedShared.placement, 'bottom');
  assert.equal(resolvedShared.maxWidth, 520);

  const resolvedCustom = resolveTooltipDesign(customCondition, common);
  assert.equal(resolvedCustom.iconType, 'success');
  assert.equal(resolvedCustom.iconSize, 'lg');
  assert.equal(resolvedCustom.trigger, 'focus');
  assert.equal(resolvedCustom.placement, 'right');
  assert.equal(resolvedCustom.maxWidth, 240);
});

test('getNewCondition: 共通設定のデフォルトデザインと対象画面を引き継ぐ', async () => {
  const { getDefaultCommonConfig, getNewCondition } = await loadPlugin();
  const common = {
    ...getDefaultCommonConfig(),
    trigger: 'click' as const,
    iconType: 'help' as const,
    targetEvents: ['create', 'edit'] as ('create' | 'edit')[],
  };

  const condition = getNewCondition(common);
  assert.equal(condition.enabled, true);
  assert.equal(condition.useCommonDesign, true);
  assert.equal(condition.trigger, 'click');
  assert.equal(condition.iconType, 'help');
  assert.deepEqual(condition.targetEvents, ['create', 'edit']);
});

test('sanitizeMaxWidth: 範囲外や不正値を安全にクランプする', async () => {
  const { DEFAULT_MAX_WIDTH, MAX_MAX_WIDTH, MIN_MAX_WIDTH, sanitizeMaxWidth } = await loadPlugin();
  assert.equal(sanitizeMaxWidth(50), MIN_MAX_WIDTH);
  assert.equal(sanitizeMaxWidth(2000), MAX_MAX_WIDTH);
  assert.equal(sanitizeMaxWidth(360.4), 360);
  assert.equal(sanitizeMaxWidth(Number.NaN), DEFAULT_MAX_WIDTH);
  assert.equal(sanitizeMaxWidth('invalid'), DEFAULT_MAX_WIDTH);
});

test('sanitizePluginConfig: 不正な色コードやサイズをデフォルト値へ正規化する', async () => {
  const {
    createConfig,
    DEFAULT_BACKGROUND_COLOR,
    DEFAULT_FOREGROUND_COLOR,
    DEFAULT_ICON_COLOR,
    MAX_MAX_WIDTH,
    MIN_MAX_WIDTH,
    sanitizePluginConfig,
  } = await loadPlugin();
  const base = createConfig();
  base.common.backgroundColor = 'javascript:alert(1)';
  base.common.maxWidth = 9999;
  const firstCondition = base.conditions[0];
  assert.ok(firstCondition);
  firstCondition.iconColor = 'not-a-color';
  firstCondition.foregroundColor = 'rgb(0,0,0)';
  firstCondition.maxWidth = 10;

  const sanitized = sanitizePluginConfig(base, { sanitizeHtml: (value) => value });
  assert.equal(sanitized.common.backgroundColor, DEFAULT_BACKGROUND_COLOR);
  assert.equal(sanitized.common.maxWidth, MAX_MAX_WIDTH);
  assert.equal(sanitized.conditions[0]?.iconColor, DEFAULT_ICON_COLOR);
  assert.equal(sanitized.conditions[0]?.foregroundColor, DEFAULT_FOREGROUND_COLOR);
  assert.equal(sanitized.conditions[0]?.maxWidth, MIN_MAX_WIDTH);
});

test('sanitizeCondition: 欠損オブジェクトでも安全な既定値へ正規化する', async () => {
  const { sanitizeCondition } = await loadPlugin();
  const sanitized = sanitizeCondition({}, { sanitizeHtml: (value) => value });
  assert.ok(sanitized.id.length > 0);
  assert.equal(sanitized.fieldCode, '');
  assert.equal(sanitized.contentMode, 'richText');
  assert.equal(sanitized.enabled, true);
  assert.equal(sanitized.label, '');
  assert.equal(sanitized.html, '');
});

test('LatestPluginConditionSchema: HEX カラーコード制約を検証する', async () => {
  const { getNewCondition } = await loadPlugin();
  const { LatestPluginConditionSchema } = await import('../schema/plugin-config');

  const validShortHex = { ...getNewCondition(), iconColor: '#fff', backgroundColor: '#112233' };
  assert.equal(LatestPluginConditionSchema.safeParse(validShortHex).success, true);

  const invalidHex = { ...getNewCondition(), backgroundColor: 'red; position: fixed' };
  assert.equal(LatestPluginConditionSchema.safeParse(invalidHex).success, false);
});
