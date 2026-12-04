import { storePluginConfig } from '@konomi-app/kintone-utilities';
import { handleLoadingEndAtom, handleLoadingStartAtom } from '@repo/jotai';
import { createToastConfigNotifier, createToastPluginConfigStore } from '@repo/plugin/react/toast';
import { toast } from '@repo/ui/web-components';
import { atom, type SetStateAction } from 'jotai';
import { nanoid } from 'nanoid';
import type { ChangeEvent, ReactNode } from 'react';
import { PLUGIN_NAME } from '@/lib/constants';
import { t } from '@/lib/i18n';
import { createConfig, migrateConfig, restorePluginConfig } from '@/lib/plugin';
import {
  buildInitialSecretDrafts,
  buildProxySyncPlan,
  buildUnpersistedDraftFromCondition,
  type ConditionSecretDraft,
  createEmptyConditionSecretDraft,
  createEmptySecretEntry,
  extractPersistedTargets,
  type PersistedProxyTarget,
  type ProxyConfigPayload,
  readProxyConfig,
  type SecretEntryDraft,
  saveProxyConfig,
} from '@/lib/proxy-config';
import type {
  AnyPluginConfig,
  PluginCondition,
  PluginConfig,
  ProxyHttpMethod,
} from '@/schema/plugin-config';

const { config: initialConfig, error: configError } = restorePluginConfig();

export const configErrorAtom = atom<Error | null>(configError ?? null);
export const saveErrorAtom = atom<string | null>(null);

/**
 * kintone の setProxyConfig に現在保存されている (conditionId, urlPrefix, methods) の記録。
 * URL・メソッド変更やルール削除・無効化・リセット後の旧シークレットクリーンアップに使用する。
 */
export const persistedProxyTargetsAtom = atom<PersistedProxyTarget[]>(
  extractPersistedTargets(initialConfig.conditions)
);

/**
 * 設定画面で編集中の秘匿ヘッダー・秘匿パラメータドラフト（condition.id ごと）。
 * 初期値には保存済みキー名のみ保持し、秘匿値そのものは保持しない。
 */
export const secretDraftsAtom = atom<Record<string, ConditionSecretDraft>>(
  buildInitialSecretDrafts(initialConfig.conditions)
);

const saveNotifier = createToastConfigNotifier({ t, saveWithReturnAction: true });

const storeBundle = createToastPluginConfigStore<PluginConfig, AnyPluginConfig>({
  restorePluginConfig: () => initialConfig,
  createConfig,
  migrateConfig,
  t,
  pluginName: PLUGIN_NAME,
  enableCommonCondition: false,
  saveWithReturnAction: true,
});

export const {
  pluginConfigAtom,
  exportPluginConfigAtom,
  pluginConditionsAtom,
  hasMultipleConditionsAtom,
  conditionsLengthAtom,
  selectedConditionIdAtom,
  selectedConditionAtom,
  getConditionPropertyAtom,
  isConditionIdUnselectedAtom,
} = storeBundle;

/**
 * プロキシ設定（`setProxyConfig`）と通常設定（`storePluginConfig`）を単一のトランザクション境界で保存する。
 * `setProxyConfig` と `storePluginConfig` のいずれが失敗した場合でも、適用済みの `setProxyConfig` をロールバックし、
 * 通常設定・ドラフト・保存済みターゲットの状態は両方成功した後にのみ確定する。
 */
export const updatePluginConfig = atom(null, async (get, set, actionComponent?: ReactNode) => {
  set(handleLoadingStartAtom);
  set(saveErrorAtom, null);

  try {
    const pluginConfig = get(pluginConfigAtom);

    let plan: ReturnType<typeof buildProxySyncPlan>;
    try {
      plan = buildProxySyncPlan({
        conditions: pluginConfig.conditions,
        secretDrafts: get(secretDraftsAtom),
        previousTargets: get(persistedProxyTargetsAtom),
        reader: readProxyConfig,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : t('config.error.saveProxyFailed');
      set(saveErrorAtom, message);
      toast.error(message);
      throw error;
    }

    const nextConfig: PluginConfig = {
      ...pluginConfig,
      conditions: plan.normalizedConditions,
    };

    const rollbackStack: Array<{
      url: string;
      method: ProxyHttpMethod;
      previous: ProxyConfigPayload | null;
    }> = [];

    try {
      for (const op of plan.upserts) {
        const previous = readProxyConfig(op.url, op.method);
        await saveProxyConfig(op.url, op.method, op.headers, op.data);
        rollbackStack.push({ url: op.url, method: op.method, previous });
      }
      for (const op of plan.deletions) {
        const previous = readProxyConfig(op.url, op.method);
        await saveProxyConfig(op.url, op.method, {}, {});
        rollbackStack.push({ url: op.url, method: op.method, previous });
      }
      await storePluginConfig(nextConfig, {
        flatProperties: ['conditions'],
        debug: false,
      });
    } catch {
      // `setProxyConfig` / `storePluginConfig` のどちらで失敗してもプロキシ設定をロールバックし、
      // シークレットを含まない汎用エラーを通知する
      for (const item of rollbackStack.reverse()) {
        await saveProxyConfig(
          item.url,
          item.method,
          item.previous?.headers ?? {},
          item.previous?.data ?? {}
        ).catch(() => {});
      }
      const message = t('config.error.saveProxyFailed');
      set(saveErrorAtom, message);
      toast.error(message);
      throw new Error(message);
    }

    // 両方の保存が成功した後にのみ画面状態・ドラフトを更新する
    set(pluginConfigAtom, nextConfig);
    set(persistedProxyTargetsAtom, plan.nextPersistedTargets);

    const nextDrafts: Record<string, ConditionSecretDraft> = {};
    for (const condition of plan.normalizedConditions) {
      nextDrafts[condition.id] = {
        headers: condition.secretHeaderNames.map((key) => ({
          id: nanoid(),
          key,
          value: '',
          persistedKey: condition.enabled ? key : null,
        })),
        data: condition.secretDataKeys.map((key) => ({
          id: nanoid(),
          key,
          value: '',
          persistedKey: condition.enabled ? key : null,
        })),
      };
    }
    set(secretDraftsAtom, nextDrafts);

    saveNotifier.success(t('common.config.toast.save'), {
      action: actionComponent,
      isSave: true,
    });
  } finally {
    set(handleLoadingEndAtom);
  }
});

/**
 * 設定リセット時はドラフトもクリアする（kintone 側の旧設定は次回保存時に自動クリーンアップ）。
 */
export const handlePluginConfigResetAtom = atom(null, (_, set) => {
  set(storeBundle.handlePluginConfigResetAtom);
  set(secretDraftsAtom, {});
  set(saveErrorAtom, null);
});

/**
 * 指定条件 ID の秘匿ドラフトを削除する。
 */
export const deleteConditionDraftAtom = atom(null, (_, set, conditionId: string) => {
  set(secretDraftsAtom, (prev) => {
    if (!(conditionId in prev)) {
      return prev;
    }
    const next = { ...prev };
    delete next[conditionId];
    return next;
  });
  set(saveErrorAtom, null);
});

/**
 * 条件削除ボタン押下時は対象条件のドラフトも破棄する（kintone 側の旧設定は次回保存時に自動クリーンアップ）。
 */
export const handlePluginConditionDeleteAtom = atom(null, (get, set) => {
  const deletingId = get(selectedConditionIdAtom);
  set(storeBundle.handlePluginConditionDeleteAtom);
  if (deletingId) {
    set(deleteConditionDraftAtom, deletingId);
  }
});

const areStringArraysEqual = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((value, index) => value === b[index]);

/**
 * サイドバー用の条件リスト atom。
 * サイドバー右クリック「貼り付け」により既存 ID の条件が別プロファイルへ一括上書きされた場合、
 * 旧シークレットが別ホストへ誤移行するのを防ぐため該当条件のドラフトを未保存（要入力）へリセットする。
 */
export const sidebarConditionsAtom = atom(
  (get) => get(pluginConditionsAtom),
  (get, set, update: SetStateAction<PluginCondition[]>) => {
    const prevConditions = get(pluginConditionsAtom);
    const nextConditions = typeof update === 'function' ? update(prevConditions) : update;

    const prevById = new Map(prevConditions.map((condition) => [condition.id, condition]));
    const pastedConditions: PluginCondition[] = [];

    for (const nextCondition of nextConditions) {
      const prevCondition = prevById.get(nextCondition.id);
      if (!prevCondition) {
        continue;
      }
      const replaced =
        prevCondition.urlPrefix !== nextCondition.urlPrefix ||
        prevCondition.profileKey !== nextCondition.profileKey ||
        !areStringArraysEqual(prevCondition.secretHeaderNames, nextCondition.secretHeaderNames) ||
        !areStringArraysEqual(prevCondition.secretDataKeys, nextCondition.secretDataKeys);
      if (replaced) {
        pastedConditions.push(nextCondition);
      }
    }

    set(pluginConditionsAtom, nextConditions);

    if (pastedConditions.length > 0) {
      set(secretDraftsAtom, (prevDrafts) => {
        const nextDrafts = { ...prevDrafts };
        for (const pasted of pastedConditions) {
          nextDrafts[pasted.id] = buildUnpersistedDraftFromCondition(pasted);
        }
        return nextDrafts;
      });
    }
  }
);

/**
 * 設定インポート時は、JSON 内のキー名メタデータから「未入力（要入力）」行としてドラフトを復元する。
 * ファイル未選択（キャンセル）時は既存ドラフトを破壊しない。
 */
export const importPluginConfigAtom = atom(
  null,
  async (get, set, event: ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files?.length) {
      return;
    }
    await set(storeBundle.importPluginConfigAtom, event);
    const imported = get(pluginConfigAtom);
    const nextDrafts: Record<string, ConditionSecretDraft> = {};
    for (const condition of imported.conditions) {
      nextDrafts[condition.id] = buildUnpersistedDraftFromCondition(condition);
    }
    set(secretDraftsAtom, nextDrafts);
    set(saveErrorAtom, null);
  }
);

export type SecretEntryKind = 'headers' | 'data';

const getDraftForCondition = (
  drafts: Record<string, ConditionSecretDraft>,
  conditionId: string
): ConditionSecretDraft => drafts[conditionId] ?? createEmptyConditionSecretDraft();

/**
 * 選択中条件の秘匿エントリ一覧（headers または data）を取得する派生 atom。
 */
export const selectedSecretHeadersAtom = atom<SecretEntryDraft[]>((get) => {
  const condition = get(selectedConditionAtom);
  return getDraftForCondition(get(secretDraftsAtom), condition.id).headers;
});

export const selectedSecretDataAtom = atom<SecretEntryDraft[]>((get) => {
  const condition = get(selectedConditionAtom);
  return getDraftForCondition(get(secretDraftsAtom), condition.id).data;
});

export const addSecretEntryAtom = atom(null, (get, set, kind: SecretEntryKind) => {
  const condition = get(selectedConditionAtom);
  set(secretDraftsAtom, (prev) => {
    const current = getDraftForCondition(prev, condition.id);
    return {
      ...prev,
      [condition.id]: {
        ...current,
        [kind]: [...current[kind], createEmptySecretEntry()],
      },
    };
  });
});

export const updateSecretEntryAtom = atom(
  null,
  (
    get,
    set,
    params: { kind: SecretEntryKind; entryId: string; field: 'key' | 'value'; value: string }
  ) => {
    const condition = get(selectedConditionAtom);
    set(secretDraftsAtom, (prev) => {
      const current = getDraftForCondition(prev, condition.id);
      return {
        ...prev,
        [condition.id]: {
          ...current,
          [params.kind]: current[params.kind].map((entry) =>
            entry.id === params.entryId ? { ...entry, [params.field]: params.value } : entry
          ),
        },
      };
    });
  }
);

export const removeSecretEntryAtom = atom(
  null,
  (get, set, params: { kind: SecretEntryKind; entryId: string }) => {
    const condition = get(selectedConditionAtom);
    set(secretDraftsAtom, (prev) => {
      const current = getDraftForCondition(prev, condition.id);
      return {
        ...prev,
        [condition.id]: {
          ...current,
          [params.kind]: current[params.kind].filter((entry) => entry.id !== params.entryId),
        },
      };
    });
  }
);
