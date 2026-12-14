import { createStore } from 'jotai';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createConfig } from '@/schema/plugin-config';

const { getAllAppsMock, getFormFieldsMock, fetchTemplateSummariesMock } = vi.hoisted(() => ({
  getAllAppsMock: vi.fn(),
  getFormFieldsMock: vi.fn(),
  fetchTemplateSummariesMock: vi.fn(),
}));

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@konomi-app/kintone-utilities')>();
  return {
    ...actual,
    getAllApps: getAllAppsMock,
    getFormFields: getFormFieldsMock,
  };
});

vi.mock('@/lib/template-repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/template-repository')>();
  return {
    ...actual,
    fetchTemplateSummaries: fetchTemplateSummariesMock,
  };
});

import { isDesignerModalOpenAtom } from './designer';
import {
  templateAppFieldsAtom,
  templateAppFieldsRefreshCountAtom,
  templateAppFieldsResultAtom,
  templateListRefreshCountAtom,
  templateSummariesAtom,
} from './kintone';
import {
  aiApiKeyInputAtom,
  aiBaseUrlAtom,
  aiModelAtom,
  aiProviderTypeAtom,
  aiSendPageImagesAtom,
  conditionMemoAtom,
  conditionNameAtom,
  conditionTemplateRecordIdAtom,
  customFontUrlAtom,
  fontDefaultPresetAtom,
  handlePluginConfigResetAtom,
  hasTemplateAppIdAtom,
  hasTemplateBasePdfFieldAtom,
  isAiApiKeyRegisteredAtom,
  isTemplateAppConfiguredAtom,
  pluginConfigAtom,
  selectedConditionIdAtom,
  selectTemplateAppAtom,
  selectTemplateRecordAtom,
  templateAppIdRawAtom,
  templateBasePdfFieldCodeAtom,
  templateNameFieldCodeAtom,
  templateSchemaFieldCodeAtom,
} from './plugin';

const createInitializedStore = (mutate?: (config: ReturnType<typeof createConfig>) => void) => {
  const store = createStore();
  const config = createConfig();
  mutate?.(config);
  store.set(pluginConfigAtom, config);
  return store;
};

describe('config states レンダリング最適化・非同期キャッシュ', () => {
  beforeEach(() => {
    getAllAppsMock.mockReset();
    getFormFieldsMock.mockReset();
    fetchTemplateSummariesMock.mockReset();
  });

  it('テンプレート管理アプリ未選択時は同期的に空オブジェクトを返し API を呼ばない', () => {
    const store = createInitializedStore();
    const fields = store.get(templateAppFieldsAtom);

    expect(fields).toEqual({});
    expect(fields instanceof Promise).toBe(false);
    expect(getFormFieldsMock).not.toHaveBeenCalled();
  });

  it('AI設定・フォント設定・他フィールド選択の変更で templateAppFieldsAtom が再評価・再取得されない', async () => {
    const app10Fields = {
      template_name: { type: 'SINGLE_LINE_TEXT', code: 'template_name', label: 'テンプレート名' },
      template_json: { type: 'MULTI_LINE_TEXT', code: 'template_json', label: '定義JSON' },
      base_pdf: { type: 'FILE', code: 'base_pdf', label: 'ベースPDF' },
    };
    getFormFieldsMock.mockResolvedValueOnce({ properties: app10Fields });

    const store = createInitializedStore((config) => {
      config.common.templateApp.appId = '10';
    });

    // 初回解決
    const initialValue = store.get(templateAppFieldsAtom);
    const resolved = await initialValue;
    expect(resolved).toEqual(app10Fields);
    expect(getFormFieldsMock).toHaveBeenCalledTimes(1);

    // 解決後は同一 Promise 参照が維持され、不要な再通知が起きないことを購読監視する
    const fieldsListener = vi.fn();
    const appIdListener = vi.fn();
    const hasAppIdListener = vi.fn();
    const schemaFieldListener = vi.fn();
    const fontPresetListener = vi.fn();
    const designerOpenListener = vi.fn();

    const unsubs = [
      store.sub(templateAppFieldsAtom, fieldsListener),
      store.sub(templateAppIdRawAtom, appIdListener),
      store.sub(hasTemplateAppIdAtom, hasAppIdListener),
      store.sub(templateSchemaFieldCodeAtom, schemaFieldListener),
      store.sub(fontDefaultPresetAtom, fontPresetListener),
      store.sub(isDesignerModalOpenAtom, designerOpenListener),
    ];

    try {
      // AI マッピングサポート設定を 1 文字ずつ変更
      store.set(aiModelAtom, 'g');
      store.set(aiModelAtom, 'gp');
      store.set(aiModelAtom, 'gpt-4o');
      store.set(aiApiKeyInputAtom, 'sk-1');
      store.set(aiApiKeyInputAtom, 'sk-123');
      store.set(aiProviderTypeAtom, 'custom');
      store.set(aiBaseUrlAtom, 'https://api.example.com/v1');
      store.set(aiSendPageImagesAtom, false);

      // フォント設定を変更
      store.set(customFontUrlAtom, 'https://cdn.example.com/font.ttf');

      // テンプレート管理アプリのフィールド割り当てを変更
      store.set(templateNameFieldCodeAtom, 'template_name');
      store.set(templateBasePdfFieldCodeAtom, 'base_pdf');

      expect(getFormFieldsMock).toHaveBeenCalledTimes(1);
      expect(fieldsListener).not.toHaveBeenCalled();
      expect(appIdListener).not.toHaveBeenCalled();
      expect(hasAppIdListener).not.toHaveBeenCalled();
      expect(schemaFieldListener).not.toHaveBeenCalled();
      expect(fontPresetListener).not.toHaveBeenCalled();
      expect(designerOpenListener).not.toHaveBeenCalled();

      // 解決済みの同一参照のまま返る（新しい Promise を作らない＝再 Suspend しない）
      const currentValue = store.get(templateAppFieldsAtom);
      expect(currentValue).toBe(initialValue);
      expect(await currentValue).toBe(app10Fields);
    } finally {
      for (const unsub of unsubs) {
        unsub();
      }
    }

    // タブ切替で購読が全解除された後に再マウントされても API を再取得せず同一 Promise が返る
    const remountListener = vi.fn();
    const unsubRemount = store.sub(templateAppFieldsAtom, remountListener);
    try {
      const remountValue = store.get(templateAppFieldsAtom);
      expect(remountValue).toBe(initialValue);
      expect(await remountValue).toBe(app10Fields);
      expect(getFormFieldsMock).toHaveBeenCalledTimes(1);
    } finally {
      unsubRemount();
    }
  });

  it('テンプレート管理アプリを切り替えると新アプリのフィールドを取得し、元のアプリへ戻すとキャッシュが効く', async () => {
    const app10Fields = { a: { type: 'SINGLE_LINE_TEXT', code: 'a', label: 'A' } };
    const app20Fields = { b: { type: 'SINGLE_LINE_TEXT', code: 'b', label: 'B' } };
    getFormFieldsMock
      .mockResolvedValueOnce({ properties: app10Fields })
      .mockResolvedValueOnce({ properties: app20Fields });

    const store = createInitializedStore((config) => {
      config.common.templateApp.appId = '10';
      config.common.templateApp.nameFieldCode = 'a';
    });

    expect(await store.get(templateAppFieldsAtom)).toEqual(app10Fields);
    expect(getFormFieldsMock).toHaveBeenCalledTimes(1);

    // 同一 appId の再選択ではフィールド割り当てをリセットしない
    store.set(selectTemplateAppAtom, '10');
    expect(store.get(templateNameFieldCodeAtom)).toBe('a');

    // 別アプリへ切替えるとフィールド割り当てがリセットされ、新アプリのフィールドを取得する
    store.set(selectTemplateAppAtom, '20');
    expect(store.get(templateNameFieldCodeAtom)).toBe('');
    expect(await store.get(templateAppFieldsAtom)).toEqual(app20Fields);
    expect(getFormFieldsMock).toHaveBeenCalledTimes(2);

    // 元のアプリへ戻すとキャッシュがヒットし再取得しない
    store.set(selectTemplateAppAtom, '10');
    expect(await store.get(templateAppFieldsAtom)).toEqual(app10Fields);
    expect(getFormFieldsMock).toHaveBeenCalledTimes(2);
  });

  it('getFormFields が一時エラーになっても永続キャッシュせず、再読込カウンタまたは再選択で復旧できる', async () => {
    const recoveredFields = { title: { type: 'SINGLE_LINE_TEXT', code: 'title', label: '件名' } };
    getFormFieldsMock
      .mockRejectedValueOnce(new Error('network error'))
      .mockResolvedValueOnce({ properties: recoveredFields });

    const store = createInitializedStore((config) => {
      config.common.templateApp.appId = '99';
      config.common.templateApp.nameFieldCode = 'title';
    });

    expect(await store.get(templateAppFieldsResultAtom)).toEqual({ properties: {}, error: true });
    expect(getFormFieldsMock).toHaveBeenCalledTimes(1);

    // フィールド割り当てを消さずに再読込カウンタで復旧できる
    store.set(templateAppFieldsRefreshCountAtom, (c) => c + 1);
    expect(await store.get(templateAppFieldsResultAtom)).toEqual({
      properties: recoveredFields,
      error: false,
    });
    expect(store.get(templateNameFieldCodeAtom)).toBe('title');
    expect(getFormFieldsMock).toHaveBeenCalledTimes(2);
  });

  it('異なる Jotai ストア間でテンプレート管理アプリ・一覧キャッシュが干渉しない', async () => {
    const storeAFields = { a: { type: 'SINGLE_LINE_TEXT', code: 'a', label: 'A' } };
    const storeBFields = { b: { type: 'SINGLE_LINE_TEXT', code: 'b', label: 'B' } };
    getFormFieldsMock
      .mockResolvedValueOnce({ properties: storeAFields })
      .mockResolvedValueOnce({ properties: storeBFields });

    const storeA = createInitializedStore((config) => {
      config.common.templateApp.appId = '10';
    });
    const storeB = createInitializedStore((config) => {
      config.common.templateApp.appId = '10';
    });

    expect(await storeA.get(templateAppFieldsAtom)).toEqual(storeAFields);
    expect(await storeB.get(templateAppFieldsAtom)).toEqual(storeBFields);
    expect(getFormFieldsMock).toHaveBeenCalledTimes(2);

    // storeB 側で refreshCount を進めても storeA のキャッシュは消えない
    storeB.set(templateAppFieldsRefreshCountAtom, (c) => c + 1);
    expect(await storeA.get(templateAppFieldsAtom)).toEqual(storeAFields);
    expect(getFormFieldsMock).toHaveBeenCalledTimes(2);
  });

  it('templateSummariesAtom は一時エラーの遅延失敗が新しい refreshCount のキャッシュを誤削除しない', async () => {
    let rejectFirst!: (reason: Error) => void;
    const firstPromise = new Promise<never>((_, reject) => {
      rejectFirst = reject;
    });
    const secondResult = [
      {
        recordId: '2',
        name: '最新テンプレート',
        hasBasePdf: false,
        basePdfName: '',
        hasContinuationPdf: false,
        hasCustomFont: false,
        customFontName: '',
      },
    ];
    fetchTemplateSummariesMock
      .mockReturnValueOnce(firstPromise)
      .mockResolvedValueOnce(secondResult);

    const store = createInitializedStore((config) => {
      config.common.templateApp.appId = '10';
      config.common.templateApp.nameFieldCode = 'template_name';
    });

    const staleRequest = store.get(templateSummariesAtom);
    store.set(templateListRefreshCountAtom, (c) => c + 1);
    const freshRequest = store.get(templateSummariesAtom);

    expect(await freshRequest).toEqual(secondResult);

    // 旧リクエストが遅れて失敗しても新キャッシュを壊さない
    rejectFirst(new Error('stale failure'));
    expect(await staleRequest).toEqual([]);
    expect(store.get(templateSummariesAtom)).toBe(freshRequest);
    expect(fetchTemplateSummariesMock).toHaveBeenCalledTimes(2);
  });

  it('条件切替・リセット・設定丸ごと置換時に templateAppFieldsAtom / templateSummariesAtom が正しく追従する', async () => {
    const app10Fields = { a: { type: 'SINGLE_LINE_TEXT', code: 'a', label: 'A' } };
    const app30Fields = { c: { type: 'SINGLE_LINE_TEXT', code: 'c', label: 'C' } };
    const summaries10 = [
      {
        recordId: '1',
        name: '帳票1',
        hasBasePdf: false,
        basePdfName: '',
        hasContinuationPdf: false,
        hasCustomFont: false,
        customFontName: '',
      },
    ];
    getFormFieldsMock
      .mockResolvedValueOnce({ properties: app10Fields })
      .mockResolvedValueOnce({ properties: app30Fields });
    fetchTemplateSummariesMock.mockResolvedValueOnce(summaries10);

    const store = createInitializedStore((config) => {
      config.common.templateApp.appId = '10';
      config.common.templateApp.nameFieldCode = 'a';
      config.common.templateApp.schemaFieldCode = 'schema';
      const first = config.conditions[0];
      if (first) {
        config.conditions.push({ ...first, id: 'cond-2', name: '条件2' });
      }
    });

    expect(await store.get(templateAppFieldsAtom)).toEqual(app10Fields);
    expect(await store.get(templateSummariesAtom)).toEqual(summaries10);

    // 条件切替では templateSummariesAtom が再通知も再取得もされない
    const summariesListener = vi.fn();
    const unsub = store.sub(templateSummariesAtom, summariesListener);
    try {
      store.set(selectedConditionIdAtom, 'cond-2');
      store.set(selectedConditionIdAtom, store.get(pluginConfigAtom).conditions[0]?.id ?? null);
      expect(summariesListener).not.toHaveBeenCalled();
      expect(fetchTemplateSummariesMock).toHaveBeenCalledTimes(1);
    } finally {
      unsub();
    }

    // 設定リセットで空に戻る
    store.set(handlePluginConfigResetAtom);
    expect(store.get(templateAppFieldsAtom)).toEqual({});
    expect(store.get(templateSummariesAtom)).toEqual([]);

    // インポート相当の pluginConfigAtom 丸ごと置換で新アプリを取得する
    const imported = createConfig();
    imported.common.templateApp.appId = '30';
    store.set(pluginConfigAtom, imported);
    expect(await store.get(templateAppFieldsAtom)).toEqual(app30Fields);
    expect(getFormFieldsMock).toHaveBeenCalledTimes(2);
  });

  it('templateSummariesAtom は AI・フォント・schemaFieldCode の変更で再取得せず、対象項目や更新トリガーでのみ再取得する', async () => {
    const firstList = [
      {
        recordId: '1',
        name: '請求書',
        hasBasePdf: false,
        basePdfName: '',
        hasContinuationPdf: false,
        hasCustomFont: false,
        customFontName: '',
      },
    ];
    const refreshedList = [
      ...firstList,
      {
        recordId: '2',
        name: '見積書',
        hasBasePdf: true,
        basePdfName: 'quote.pdf',
        hasContinuationPdf: false,
        hasCustomFont: false,
        customFontName: '',
      },
    ];
    fetchTemplateSummariesMock
      .mockResolvedValueOnce(firstList)
      .mockResolvedValueOnce(refreshedList);

    const store = createInitializedStore((config) => {
      config.common.templateApp.appId = '10';
      config.common.templateApp.nameFieldCode = 'template_name';
      config.common.templateApp.schemaFieldCode = 'template_json';
    });

    expect(await store.get(templateSummariesAtom)).toEqual(firstList);
    expect(fetchTemplateSummariesMock).toHaveBeenCalledTimes(1);

    const summariesListener = vi.fn();
    const configuredListener = vi.fn();
    const hasBasePdfListener = vi.fn();
    const unsubs = [
      store.sub(templateSummariesAtom, summariesListener),
      store.sub(isTemplateAppConfiguredAtom, configuredListener),
      store.sub(hasTemplateBasePdfFieldAtom, hasBasePdfListener),
    ];

    try {
      // 無関係な変更では再取得も通知も起きない
      store.set(aiModelAtom, 'claude-sonnet-4-5');
      store.set(customFontUrlAtom, 'https://cdn.example.com/custom.ttf');
      store.set(templateSchemaFieldCodeAtom, 'template_json_v2');
      store.set(conditionNameAtom, '請求書A');
      store.set(conditionMemoAtom, 'メモ');

      expect(fetchTemplateSummariesMock).toHaveBeenCalledTimes(1);
      expect(summariesListener).not.toHaveBeenCalled();
      expect(configuredListener).not.toHaveBeenCalled();
      expect(hasBasePdfListener).not.toHaveBeenCalled();

      // 明示的な再読込トリガーでは再取得される
      store.set(templateListRefreshCountAtom, (c) => c + 1);
      expect(await store.get(templateSummariesAtom)).toEqual(refreshedList);
      expect(fetchTemplateSummariesMock).toHaveBeenCalledTimes(2);
    } finally {
      for (const unsub of unsubs) {
        unsub();
      }
    }
  });

  it('isAiApiKeyRegisteredAtom は一致状態が変わらない文字入力で不要通知しない', () => {
    const store = createInitializedStore((config) => {
      config.common.ai.providerType = 'openai';
      config.common.ai.model = 'gpt-4o-mini';
      config.common.ai.registeredProxyEndpoint = 'https://api.openai.com/v1/responses';
    });

    expect(store.get(isAiApiKeyRegisteredAtom)).toBe(true);

    const registeredListener = vi.fn();
    const unsub = store.sub(isAiApiKeyRegisteredAtom, registeredListener);
    try {
      // OpenAI の送信先URLはモデル名に依存しないため、モデル名入力中にバッジ状態は再通知されない
      store.set(aiModelAtom, 'g');
      store.set(aiModelAtom, 'gpt-4o');
      expect(registeredListener).not.toHaveBeenCalled();

      // プロバイダーを変えると送信先URLが変わるため false へ通知される
      store.set(aiProviderTypeAtom, 'anthropic');
      expect(store.get(isAiApiKeyRegisteredAtom)).toBe(false);
      expect(registeredListener).toHaveBeenCalledTimes(1);
    } finally {
      unsub();
    }
  });

  it('selectTemplateRecordAtom は帳票表示名が未入力のときのみ補完し、指定 conditionId を安全に更新する', () => {
    const store = createInitializedStore((config) => {
      const first = config.conditions[0];
      if (first) {
        first.name = '';
        config.conditions.push({ ...first, id: 'cond-2', name: '別条件', templateRecordId: '999' });
      }
    });

    const firstConditionId = store.get(pluginConfigAtom).conditions[0]?.id ?? null;
    expect(firstConditionId).not.toBeNull();
    store.set(selectedConditionIdAtom, firstConditionId);

    store.set(selectTemplateRecordAtom, { recordId: '101', fallbackName: '請求書テンプレート' });
    expect(store.get(conditionTemplateRecordIdAtom)).toBe('101');
    expect(store.get(conditionNameAtom)).toBe('請求書テンプレート');

    // すでに帳票表示名が入っている場合は上書きしない
    store.set(selectTemplateRecordAtom, { recordId: '102', fallbackName: '見積書テンプレート' });
    expect(store.get(conditionTemplateRecordIdAtom)).toBe('102');
    expect(store.get(conditionNameAtom)).toBe('請求書テンプレート');

    // 別条件へ切り替えた後でも、明示指定した conditionId のみを更新し他条件を上書きしない
    store.set(selectedConditionIdAtom, 'cond-2');
    store.set(selectTemplateRecordAtom, {
      recordId: '103',
      fallbackName: '新規テンプレート',
      conditionId: firstConditionId,
    });
    const conditions = store.get(pluginConfigAtom).conditions;
    expect(conditions.find((c) => c.id === firstConditionId)?.templateRecordId).toBe('103');
    expect(conditions.find((c) => c.id === 'cond-2')?.templateRecordId).toBe('999');
    expect(conditions.find((c) => c.id === 'cond-2')?.name).toBe('別条件');
  });
});
