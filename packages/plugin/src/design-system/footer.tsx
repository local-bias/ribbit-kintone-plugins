import { Alert, ConfigFooter, type ConfigFooterLabels } from '@repo/design-system';
import { loadingAtom } from '@repo/jotai';
import { atom, type PrimitiveAtom, useAtomValue, useSetAtom, type WritableAtom } from 'jotai';
import type { ChangeEvent, ReactNode } from 'react';
import { getConfigErrorAtom, resolveCommonConfigMessage } from '../react/store-base';

type ResetAtom = WritableAtom<null, [], void>;
type ExportAtom = WritableAtom<null, [], void>;
type ImportAtom = WritableAtom<null, [ChangeEvent<HTMLInputElement>], unknown>;
type UpdateAtom = WritableAtom<null, [], unknown>;

const NULL_CONFIG_ERROR_ATOM = atom<Error | null>(null);

export interface DesignSystemConfigFooterProps {
  t?: (key: 'common.config.button.save' | 'common.config.button.return') => string;
  resetAtom: ResetAtom;
  exportAtom: ExportAtom;
  importAtom: ImportAtom;
  updateAtom: UpdateAtom;
  /** 復元エラー atom（省略時は `create*PluginConfigStore` で紐付いた atom を自動解決する） */
  configErrorAtom?: PrimitiveAtom<Error | null>;
  onBack?: () => void;
  labels?: Partial<ConfigFooterLabels>;
  /** 保存前確認ダイアログ等の付随要素 */
  children?: ReactNode;
}

/**
 * `@repo/design-system` 採用プラグイン設定画面の共通フッター。
 * `loadingAtom` と各設定操作 atom（保存・リセット・エクスポート・インポート）を `ConfigFooter` へ結線します。
 */
export function DesignSystemConfigFooter({
  t,
  resetAtom,
  exportAtom,
  importAtom,
  updateAtom,
  configErrorAtom,
  onBack,
  labels,
  children,
}: DesignSystemConfigFooterProps) {
  const saving = useAtomValue(loadingAtom);
  const save = useSetAtom(updateAtom);
  const reset = useSetAtom(resetAtom);
  const exportConfig = useSetAtom(exportAtom);
  const importConfig = useSetAtom(importAtom);
  const resolvedConfigErrorAtom =
    configErrorAtom ?? getConfigErrorAtom(updateAtom) ?? NULL_CONFIG_ERROR_ATOM;
  const configError = useAtomValue(resolvedConfigErrorAtom);

  const mergedLabels: Partial<ConfigFooterLabels> = {
    ...(t
      ? {
          save: t('common.config.button.save'),
          back: t('common.config.button.return'),
        }
      : {}),
    ...labels,
  };

  const restoreTitle = resolveCommonConfigMessage(
    t as ((key: never) => string) | undefined,
    'common.config.error.restoreTitle'
  );
  const restoreMessage = resolveCommonConfigMessage(
    t as ((key: never) => string) | undefined,
    'common.config.error.restoreSaveBlocked'
  );

  return (
    <>
      {configError && (
        <div className='px-6 pt-3 sm:px-8'>
          <Alert tone='warning' title={restoreTitle}>
            {restoreMessage}
            {configError.message ? ` (${configError.message})` : ''}
          </Alert>
        </div>
      )}
      <ConfigFooter
        saving={saving}
        saveDisabled={Boolean(configError)}
        onSave={async () => {
          await save();
        }}
        onBack={onBack}
        onExport={exportConfig}
        onImport={async (event) => {
          await importConfig(event);
        }}
        onReset={reset}
        labels={mergedLabels}
      />
      {children}
    </>
  );
}
