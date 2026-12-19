import { onFileLoad, storePluginConfig } from '@konomi-app/kintone-utilities';
import { createDesignSystemNotifier, rbToast } from '@repo/design-system';
import { handleLoadingEndAtom, handleLoadingStartAtom } from '@repo/jotai';
import { createPluginConfigStoreBase } from '@repo/plugin/store';
import { atom, type SetStateAction } from 'jotai';
import { RESET } from 'jotai/utils';
import { nanoid } from 'nanoid';
import type { ChangeEvent } from 'react';
import invariant from 'tiny-invariant';
import { PLUGIN_NAME } from '@/lib/constants';
import { t } from '@/lib/i18n';
import {
  createConfig,
  migrateConfig,
  parseImportedPluginConfig,
  restorePluginConfig,
} from '@/lib/plugin';
import {
  buildInitialSecretDrafts,
  buildProxySyncPlan,
  buildUnpersistedDraftFromCondition,
  type ConditionSecretDraft,
  createEmptyConditionSecretDraft,
  createEmptySecretEntry,
  executeProxySyncTransaction,
  extractPersistedTargets,
  type PersistedProxyTarget,
  ProxyTransactionError,
  readProxyConfigDetailed,
  runWithSaveTimeout,
  type SecretEntryDraft,
  saveProxyConfig,
} from '@/lib/proxy-config';
import type { AnyPluginConfig, PluginCondition, PluginConfig } from '@/schema/plugin-config';

const restored = restorePluginConfig();

export const saveErrorAtom = atom<string | null>(null);

/**
 * 既存の保存済みプロキシ設定をすべて削除する保存操作の確認待ち状態。
 * `null` でないとき、Footer 側で明示的な確認ダイアログを表示する。
 */
export const pendingFullDeleteConfirmationAtom = atom<{ deletionCount: number } | null>(null);

/**
 * kintone の setProxyConfig に現在保存されている (conditionId, urlPrefix, methods) の記録。
 * URL・メソッド変更やルール削除・無効化・リセット後の旧シークレットクリーンアップに使用する。
 */
export const persistedProxyTargetsAtom = atom<PersistedProxyTarget[]>(
  extractPersistedTargets(restored.config.conditions)
);

/**
 * 設定画面で編集中の秘匿ヘッダー・秘匿パラメータドラフト（condition.id ごと）。
 * 初期値には保存済みキー名のみ保持し、秘匿値そのものは保持しない。
 */
export const secretDraftsAtom = atom<Record<string, ConditionSecretDraft>>(
  buildInitialSecretDrafts(restored.config.conditions)
);

const saveNotifier = createDesignSystemNotifier({
  saveDescription: t('common.config.toast.save.description'),
  returnLabel: t('common.config.button.return'),
  saveWithReturnAction: true,
});

const storeBundle = createPluginConfigStoreBase<PluginConfig, AnyPluginConfig>({
  restorePluginConfig: () => restored,
  createConfig,
  migrateConfig,
  t,
  pluginName: PLUGIN_NAME,
  enableCommonCondition: false,
  notifier: saveNotifier,
});

export const {
  pluginConfigAtom,
  configErrorAtom,
  exportPluginConfigAtom,
  pluginConditionsAtom,
  hasMultipleConditionsAtom,
  conditionsLengthAtom,
  selectedConditionIdAtom,
  selectedConditionAtom,
  getConditionPropertyAtom,
  isConditionIdUnselectedAtom,
} = storeBundle;

export interface UpdatePluginConfigOptions {
  confirmedFullDeletion?: boolean;
}

/**
 * プロキシ設定（`setProxyConfig`）と通常設定（`storePluginConfig`）を単一のトランザクション境界で保存する。
 * - 保存前に全対象ペアの復旧用スナップショットを確定する。
 * - 既存の全シークレットを削除する計画の場合は、明示的な確認を得るまで保存を実行しない。
 * - `setProxyConfig` と `storePluginConfig` のいずれが失敗した場合でもロールバックを試み、
 *   結果不明や復旧失敗がある場合は管理者へ再確認を促すエラーを通知する。
 */
export const updatePluginConfig = atom(
  null,
  async (get, set, options?: UpdatePluginConfigOptions) => {
    if (get(configErrorAtom) !== null) {
      const message = t('common.config.error.restoreSaveBlocked');
      set(saveErrorAtom, message);
      rbToast.error(message);
      return;
    }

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
          readProxy: readProxyConfigDetailed,
        });
      } catch (error) {
        const message =
          error instanceof ProxyTransactionError && error.code === 'SNAPSHOT_READ_FAILED'
            ? t('config.error.snapshotReadFailed')
            : error instanceof Error
              ? error.message
              : t('config.error.saveProxyFailed');
        set(saveErrorAtom, message);
        rbToast.error(message);
        throw error;
      }

      if (plan.isFullDeletion && !options?.confirmedFullDeletion) {
        set(pendingFullDeleteConfirmationAtom, { deletionCount: plan.deletions.length });
        return;
      }

      const nextConfig: PluginConfig = {
        ...pluginConfig,
        conditions: plan.normalizedConditions,
      };

      try {
        await executeProxySyncTransaction({
          plan,
          nextConfig,
          readProxy: readProxyConfigDetailed,
          saveProxy: saveProxyConfig,
          savePluginConfig: (configToSave) =>
            runWithSaveTimeout(
              () =>
                storePluginConfig(configToSave, {
                  flatProperties: ['conditions'],
                  debug: false,
                }),
              'pluginConfig'
            ),
        });
      } catch (error) {
        const message =
          error instanceof ProxyTransactionError
            ? error.code === 'SNAPSHOT_READ_FAILED'
              ? t('config.error.snapshotReadFailed')
              : error.code === 'SAVE_FAILED_INCONSISTENT'
                ? t('config.error.saveProxyInconsistent')
                : t('config.error.saveProxyFailed')
            : t('config.error.saveProxyFailed');
        set(saveErrorAtom, message);
        rbToast.error(message);
        throw new Error(message);
      }

      // 両方の保存が成功した後にのみ画面状態・ドラフトを更新する
      set(pluginConfigAtom, nextConfig);
      set(persistedProxyTargetsAtom, plan.nextPersistedTargets);
      set(configErrorAtom, null);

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
        isSave: true,
      });
    } finally {
      set(handleLoadingEndAtom);
    }
  }
);

export const cancelFullDeleteConfirmationAtom = atom(null, (_, set) => {
  set(pendingFullDeleteConfirmationAtom, null);
});

export const confirmFullDeleteSaveAtom = atom(null, async (_, set) => {
  set(pendingFullDeleteConfirmationAtom, null);
  await set(updatePluginConfig, { confirmedFullDeletion: true });
});

/**
 * 設定リセット時はドラフトもクリアする（kintone 側の旧設定は次回保存時に自動クリーンアップ）。
 */
export const handlePluginConfigResetAtom = atom(null, (_, set) => {
  set(storeBundle.handlePluginConfigResetAtom);
  set(secretDraftsAtom, {});
  set(saveErrorAtom, null);
  set(pendingFullDeleteConfirmationAtom, null);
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
 * JSON 文字列を厳格検証し、有効な場合のみ ID を再発行して設定と未保存ドラフトを適用する。
 * 不正な JSON・別プラグインの設定・空配列・重複ID 等では既存の設定とドラフトを一切変更しない。
 */
export const importPluginConfigFromTextAtom = atom(null, (_, set, rawText: string) => {
  const parsedJson: unknown = JSON.parse(rawText);
  const imported = parseImportedPluginConfig(parsedJson);

  const nextDrafts: Record<string, ConditionSecretDraft> = {};
  for (const condition of imported.conditions) {
    nextDrafts[condition.id] = buildUnpersistedDraftFromCondition(condition);
  }

  set(pluginConfigAtom, imported);
  set(secretDraftsAtom, nextDrafts);
  set(selectedConditionIdAtom, RESET);
  set(configErrorAtom, null);
  set(saveErrorAtom, null);
  set(pendingFullDeleteConfirmationAtom, null);
});

/**
 * 設定インポート時は、JSON を厳格検証し全条件の ID を再発行した上で、
 * キー名メタデータから「未入力（要入力）」行としてドラフトを復元する。
 * ファイル未選択（キャンセル）時・検証失敗時は既存設定および既存ドラフトを維持する。
 */
export const importPluginConfigAtom = atom(
  null,
  async (_, set, event: ChangeEvent<HTMLInputElement>) => {
    const { files } = event.target;
    if (!files?.length) {
      return;
    }
    try {
      set(handleLoadingStartAtom);
      const [file] = Array.from(files);
      invariant(file, 'ファイルが見つかりませんでした');
      const fileEvent = await onFileLoad(file);
      const text = (fileEvent.target?.result ?? '') as string;
      set(importPluginConfigFromTextAtom, text);
      saveNotifier.success(t('common.config.toast.import'));
    } catch (error) {
      saveNotifier.error(t('common.config.error.import'));
      throw error;
    } finally {
      event.target.value = '';
      set(handleLoadingEndAtom);
    }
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
