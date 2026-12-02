import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { createStore } from 'jotai';
import { describe, expect, test, vi } from 'vitest';
import { createConfig, getNewCondition } from '@/lib/plugin';
import { ALL_FIELDS_TAB_ID } from '@/lib/tab-visibility';
import {
  currentRecordAtom,
  currentScreenAtom,
  missingRequiredFieldCodesAtom,
  pluginConfigAtom,
  selectedConditionAtom,
  selectedTabIdAtom,
  selectedTabIndexAtom,
  visiblePluginConditionsAtom,
} from './public-state';

vi.mock('@/lib/global', () => ({
  GUEST_SPACE_ID: undefined,
  isDev: false,
  isProd: true,
  LANGUAGE: 'ja',
  LOGIN_USER: { code: 'taro', language: 'ja', name: '田中 太郎' },
  PLUGIN_ID: 'test-plugin-id',
}));

const record = (value: string): kintoneAPI.RecordData =>
  ({ 種別: { type: 'SINGLE_LINE_TEXT', value } }) as kintoneAPI.RecordData;

describe('visiblePluginConditionsAtom', () => {
  test('レコードを更新しても同期的に表示対象を返す', () => {
    const testStore = createStore();
    const condition = {
      ...getNewCondition(),
      tabName: '見積',
      displayConditions: [
        { fieldCode: '種別', conditionType: 'equal' as const, conditionValue: '見積' },
      ],
    };
    testStore.set(pluginConfigAtom, { ...createConfig(), conditions: [condition] });
    testStore.set(currentScreenAtom, 'create');
    testStore.set(currentRecordAtom, record('見積'));

    const visible = testStore.get(visiblePluginConditionsAtom);
    expect(visible).toEqual([condition]);
    expect(visible).not.toBeInstanceOf(Promise);
    expect(testStore.get(selectedConditionAtom)).toBe(condition);

    testStore.set(currentRecordAtom, record('請求'));
    expect(testStore.get(visiblePluginConditionsAtom)).toEqual([]);
    expect(testStore.get(selectedConditionAtom)).toBeNull();
  });

  test('選択中より前のタブが条件で消えても、ID一致で選択中タブを維持する', () => {
    const testStore = createStore();
    const first = {
      ...getNewCondition(),
      id: 'tab-1',
      tabName: '見積',
      displayConditions: [
        { fieldCode: '種別', conditionType: 'equal' as const, conditionValue: '見積' },
      ],
    };
    const second = { ...getNewCondition(), id: 'tab-2', tabName: '共通' };
    const third = { ...getNewCondition(), id: 'tab-3', tabName: '履歴' };

    testStore.set(pluginConfigAtom, { ...createConfig(), conditions: [first, second, third] });
    testStore.set(currentScreenAtom, 'edit');
    testStore.set(currentRecordAtom, record('見積'));
    testStore.set(selectedTabIdAtom, 'tab-2');

    expect(testStore.get(selectedConditionAtom)?.id).toBe('tab-2');
    expect(testStore.get(selectedTabIndexAtom)).toBe(1);

    // 先頭の「見積」タブが非表示になっても、「共通」タブの選択が維持される
    testStore.set(currentRecordAtom, record('請求'));
    expect(testStore.get(visiblePluginConditionsAtom).map((c) => c.id)).toEqual(['tab-2', 'tab-3']);
    expect(testStore.get(selectedConditionAtom)?.id).toBe('tab-2');
    expect(testStore.get(selectedTabIndexAtom)).toBe(0);
  });

  test('「すべて表示」タブ設定が有効な場合、指定位置に差し込まれる(通常タブ0件時は差し込まない)', () => {
    const testStore = createStore();
    const conditional = {
      ...getNewCondition(),
      id: 'tab-1',
      tabName: '見積',
      displayConditions: [
        { fieldCode: '種別', conditionType: 'equal' as const, conditionValue: '見積' },
      ],
    };
    const base = createConfig();
    testStore.set(pluginConfigAtom, {
      ...base,
      common: { ...base.common, allFieldsTabPosition: 'last' },
      conditions: [conditional],
    });
    testStore.set(currentScreenAtom, 'edit');
    testStore.set(currentRecordAtom, record('見積'));

    expect(testStore.get(visiblePluginConditionsAtom).map((c) => c.id)).toEqual([
      'tab-1',
      ALL_FIELDS_TAB_ID,
    ]);

    testStore.set(currentRecordAtom, record('請求'));
    expect(testStore.get(visiblePluginConditionsAtom)).toEqual([]);
  });
});

describe('missingRequiredFieldCodesAtom', () => {
  test('詳細画面では必須フィールド未入力チェックを行わず空配列を返す', async () => {
    const testStore = createStore();
    testStore.set(currentScreenAtom, 'detail');
    testStore.set(currentRecordAtom, record(''));

    expect(await testStore.get(missingRequiredFieldCodesAtom)).toEqual([]);
  });
});
