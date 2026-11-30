import { onFileLoad } from '@konomi-app/kintone-utilities';
import { PluginConfigImportButton } from '@konomi-app/kintone-utilities-react';
import { RESET, useAtomCallback } from '@repo/jotai/utils';
import { useSnackbar } from 'notistack';
import { type ChangeEventHandler, useCallback } from 'react';
import { migrateConfig, sanitizePluginConfig } from '@/lib/plugin';
import { type AnyPluginConfig, LatestPluginConfigSchema } from '@/schema/plugin-config';
import { pluginConfigAtom, selectedConditionIdAtom } from '../../states/plugin';

function parseImportedConfig(text: string) {
  const parsed: unknown = JSON.parse(text);
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    !('conditions' in parsed) ||
    !Array.isArray(parsed.conditions)
  ) {
    throw new Error('Invalid plugin config structure');
  }
  const migrated = migrateConfig(parsed as AnyPluginConfig);
  const sanitized = sanitizePluginConfig(migrated);
  const validated = LatestPluginConfigSchema.safeParse(sanitized);
  if (!validated.success) {
    throw validated.error;
  }
  return validated.data;
}

export default function ImportButton() {
  const { enqueueSnackbar } = useSnackbar();

  const onChange: ChangeEventHandler<HTMLInputElement> = useAtomCallback(
    useCallback(
      async (_, set, event) => {
        try {
          const { files } = event.target;
          if (!files?.length) {
            return;
          }
          const file = files.item(0);
          if (!file) {
            return;
          }
          const fileEvent = await onFileLoad(file);
          const text = (fileEvent.target?.result ?? '') as string;
          set(pluginConfigAtom, parseImportedConfig(text));
          set(selectedConditionIdAtom, RESET);
          enqueueSnackbar('設定情報をインポートしました', { variant: 'success' });
        } catch (error) {
          enqueueSnackbar(
            '設定情報のインポートに失敗しました、ファイルに誤りがないか確認してください',
            { variant: 'error' }
          );
          throw error;
        }
      },
      [enqueueSnackbar]
    )
  );

  return <PluginConfigImportButton onImportButtonClick={onChange} loading={false} />;
}
