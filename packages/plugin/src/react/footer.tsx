import SaveIcon from '@mui/icons-material/Save';
import SettingsBackupRestoreIcon from '@mui/icons-material/SettingsBackupRestore';
import { Alert, AlertTitle, Button, CircularProgress } from '@mui/material';
import { loadingAtom } from '@repo/jotai';
import {
  PluginConfigExportButton,
  PluginConfigImportButton,
  PluginConfigResetButton,
  PluginFooter,
} from '@repo/kintone-react';
import type { TranslationFunction } from '@repo/utils';
import { atom, type PrimitiveAtom, useAtomValue, useSetAtom, type WritableAtom } from 'jotai';
import { type ChangeEvent, type ReactNode, useCallback } from 'react';
import { getConfigErrorAtom, resolveCommonConfigMessage } from './store-base';

type ResetAtom = WritableAtom<null, [], void>;
type ExportAtom = WritableAtom<null, [], void>;
type ImportAtom = WritableAtom<null, [ChangeEvent<HTMLInputElement>], unknown>;
type UpdateAtom = WritableAtom<null, [ReactNode], unknown>;

const NULL_CONFIG_ERROR_ATOM = atom<Error | null>(null);

type ConfigFooterProps = {
  t: TranslationFunction;
  resetAtom: ResetAtom;
  exportAtom: ExportAtom;
  importAtom: ImportAtom;
  updateAtom: UpdateAtom;
  /** 復元エラー atom（省略時は `create*PluginConfigStore` で紐付いた atom を自動解決する） */
  configErrorAtom?: PrimitiveAtom<Error | null>;
};

function ConfigResetButton({ resetAtom }: Pick<ConfigFooterProps, 'resetAtom'>) {
  const reset = useSetAtom(resetAtom);
  return <PluginConfigResetButton reset={reset} />;
}

function ConfigExportButton({ exportAtom }: Pick<ConfigFooterProps, 'exportAtom'>) {
  const loading = useAtomValue(loadingAtom);
  const exportPluginConfig = useSetAtom(exportAtom);
  return <PluginConfigExportButton loading={loading} onExportButtonClick={exportPluginConfig} />;
}

function ConfigImportButton({ importAtom }: Pick<ConfigFooterProps, 'importAtom'>) {
  const loading = useAtomValue(loadingAtom);
  const importPluginConfig = useSetAtom(importAtom);
  return <PluginConfigImportButton loading={loading} onImportButtonClick={importPluginConfig} />;
}

function SaveButton(props: {
  t: TranslationFunction;
  updateAtom: UpdateAtom;
  disabled?: boolean;
  backToPluginList: () => void;
}) {
  const { t, updateAtom, disabled = false, backToPluginList } = props;
  const loading = useAtomValue(loadingAtom);
  const savePluginConfig = useSetAtom(updateAtom);

  return (
    <Button
      variant='contained'
      color='primary'
      disabled={loading || disabled}
      onClick={() =>
        savePluginConfig(
          <Button color='inherit' size='small' variant='outlined' onClick={backToPluginList}>
            {t('common.config.button.return')}
          </Button>
        )
      }
      startIcon={loading ? <CircularProgress color='inherit' size={20} /> : <SaveIcon />}
    >
      {t('common.config.button.save')}
    </Button>
  );
}

function BackToPluginListButton(props: { t: TranslationFunction; backToPluginList: () => void }) {
  const { t, backToPluginList } = props;
  const loading = useAtomValue(loadingAtom);
  return (
    <Button
      variant='contained'
      color='inherit'
      disabled={loading}
      onClick={backToPluginList}
      startIcon={
        loading ? <CircularProgress color='inherit' size={20} /> : <SettingsBackupRestoreIcon />
      }
    >
      {t('common.config.button.return')}
    </Button>
  );
}

/**
 * プラグイン設定画面のフッターです。
 * 設定の保存・一覧へ戻る・エクスポート・インポート・リセットの各操作を提供します。
 *
 * 操作対象のatomは{@link createPluginConfigStore}が生成したものを渡してください。
 */
export function ConfigFooter(props: ConfigFooterProps) {
  const { t, resetAtom, exportAtom, importAtom, updateAtom, configErrorAtom } = props;
  const backToPluginList = useCallback(() => history.back(), []);
  const resolvedConfigErrorAtom =
    configErrorAtom ?? getConfigErrorAtom(updateAtom) ?? NULL_CONFIG_ERROR_ATOM;
  const configError = useAtomValue(resolvedConfigErrorAtom);

  return (
    <PluginFooter
      style={
        configError ? { padding: '8px 0', flexDirection: 'column', gap: 8 } : { padding: '8px 0' }
      }
    >
      {configError && (
        <Alert severity='warning'>
          <AlertTitle>
            {resolveCommonConfigMessage(
              t as ((key: never) => string) | undefined,
              'common.config.error.restoreTitle'
            )}
          </AlertTitle>
          {resolveCommonConfigMessage(
            t as ((key: never) => string) | undefined,
            'common.config.error.restoreSaveBlocked'
          )}
          {configError.message ? ` (${configError.message})` : ''}
        </Alert>
      )}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          width: '100%',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <SaveButton
            t={t}
            updateAtom={updateAtom}
            disabled={Boolean(configError)}
            backToPluginList={backToPluginList}
          />
          <BackToPluginListButton t={t} backToPluginList={backToPluginList} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <ConfigExportButton exportAtom={exportAtom} />
          <ConfigImportButton importAtom={importAtom} />
          <ConfigResetButton resetAtom={resetAtom} />
        </div>
      </div>
    </PluginFooter>
  );
}
