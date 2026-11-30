import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.kintone = {
  $PLUGIN_ID: 'test-plugin-id',
  app: { getId: () => null },
  mobile: { app: { getId: () => null } },
  getLoginUser: () => ({ language: 'ja' }),
} as unknown as typeof kintone;
if (typeof location === 'undefined') {
  (globalThis as { location?: Location }).location = { pathname: '/k/1/' } as Location;
}

const loadModules = async () => ({
  ...(await import('./plugin')),
  ...(await import('./tooltip-warnings')),
});

test('isTooltipContentEmpty: 空HTML・空白のみを空と判定し、テキストまたは画像は非空と判定する', async () => {
  const { isTooltipContentEmpty } = await loadModules();
  assert.equal(isTooltipContentEmpty(''), true);
  assert.equal(isTooltipContentEmpty('<p></p>'), true);
  assert.equal(isTooltipContentEmpty('<p>&nbsp;  </p>'), true);
  assert.equal(isTooltipContentEmpty('<p>入力例</p>'), false);
  assert.equal(isTooltipContentEmpty('<p><img src="https://example.com/a.png" /></p>'), false);
});

test('getConditionWarnings: 存在しないフィールドコードを警告する', async () => {
  const { getConditionWarnings, getNewCondition } = await loadModules();
  const condition = {
    ...getNewCondition(),
    fieldCode: 'deleted_field',
    label: '<p>ヒント</p>',
  };

  const warnings = getConditionWarnings(condition, [condition], new Set(['existing_field']));

  assert.deepEqual(
    warnings.map((w) => w.code),
    ['missing-field']
  );
});

test('getConditionWarnings: フィールド一覧未読み込み時(null)は missing-field を出さない', async () => {
  const { getConditionWarnings, getNewCondition } = await loadModules();
  const condition = {
    ...getNewCondition(),
    fieldCode: 'any_field',
    label: '<p>ヒント</p>',
  };

  const warnings = getConditionWarnings(condition, [condition], null);
  assert.equal(warnings.length, 0);
});

test('getConditionWarnings: 同一フィールドかつ同一対象画面の有効設定の重複を検出する', async () => {
  const { getConditionWarnings, getNewCondition } = await loadModules();
  const first = {
    ...getNewCondition(),
    id: 'a',
    fieldCode: 'title',
    label: '<p>ヒント1</p>',
    targetEvents: ['create', 'edit'] as ('create' | 'edit')[],
    enabled: true,
  };
  const second = {
    ...getNewCondition(),
    id: 'b',
    fieldCode: 'title',
    label: '<p>ヒント2</p>',
    targetEvents: ['edit', 'detail'] as ('edit' | 'detail')[],
    enabled: true,
  };
  const disabledThird = {
    ...getNewCondition(),
    id: 'c',
    fieldCode: 'title',
    label: '<p>ヒント3</p>',
    targetEvents: ['create'] as 'create'[],
    enabled: false,
  };

  const all = [first, second, disabledThird];
  const fields = new Set(['title']);

  assert.deepEqual(
    getConditionWarnings(first, all, fields).map((w) => w.code),
    ['duplicate-field']
  );
  assert.match(getConditionWarnings(first, all, fields)[0]?.message ?? '', /編集/);
  assert.equal(getConditionWarnings(disabledThird, all, fields).length, 0);
});

test('getConditionWarnings: 重複対象画面ラベルの順序が格納順によらず固定される', async () => {
  const { getConditionWarnings, getNewCondition } = await loadModules();
  const first = {
    ...getNewCondition(),
    id: 'a',
    fieldCode: 'title',
    label: '<p>ヒント1</p>',
    targetEvents: ['index', 'create'] as ('index' | 'create')[],
    enabled: true,
  };
  const second = {
    ...getNewCondition(),
    id: 'b',
    fieldCode: 'title',
    label: '<p>ヒント2</p>',
    targetEvents: ['index', 'create'] as ('index' | 'create')[],
    enabled: true,
  };

  const warnings = getConditionWarnings(first, [first, second], new Set(['title']));
  assert.match(warnings[0]?.message ?? '', /追加・一覧/);
});

test('getConditionWarnings: 対象画面未選択・ヒント未入力を検出する', async () => {
  const { getConditionWarnings, getNewCondition } = await loadModules();
  const condition = {
    ...getNewCondition(),
    fieldCode: 'title',
    label: '<p></p>',
    targetEvents: [],
  };

  const warnings = getConditionWarnings(condition, [condition], new Set(['title']));
  assert.deepEqual(
    warnings.map((w) => w.code),
    ['no-target-events', 'empty-content']
  );
});
