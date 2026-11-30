import { storeStorage } from '@konomi-app/kintone-utilities';
import { PluginFooterBundle } from '@repo/kintone-react';
import { toast } from '@repo/ui/web-components';
import { saveAs } from 'file-saver';
import { useAtomCallback } from 'jotai/utils';
import { type ChangeEventHandler, type FC, useCallback, useState } from 'react';
import { PLUGIN_NAME } from '@/lib/constants';
import { createConfig, migrateConfig } from '@/lib/plugin';
import { pluginConfigAtom } from '../../../states/plugin';

const Container: FC = () => {
  const [loading, setLoading] = useState(false);

  const onBackButtonClick = useCallback(() => history.back(), []);

  const onSaveButtonClick = useAtomCallback(
    useCallback(
      async (get) => {
        try {
          const storage = await get(pluginConfigAtom);

          storeStorage(storage!, () => true);
          toast.success('設定を保存しました', {
            action: { label: 'プラグイン一覧に戻る', onClick: onBackButtonClick },
          });
        } finally {
          setLoading(false);
        }
      },
      [onBackButtonClick]
    )
  );

  const onImportButtonClick: ChangeEventHandler<HTMLInputElement> = useAtomCallback(
    useCallback(async (_, set, event) => {
      try {
        const { files } = event.target;
        if (!files?.length) {
          return;
        }
        const [file] = Array.from(files);
        if (!file) {
          return;
        }
        const fileEvent = await onFileLoad(file);
        const text = (fileEvent.target?.result ?? '') as string;
        set(pluginConfigAtom, migrateConfig(JSON.parse(text)));
        toast.success('設定情報をインポートしました');
      } catch (error) {
        toast.error('設定情報のインポートに失敗しました、ファイルに誤りがないか確認してください');
        throw error;
      }
    }, [])
  );

  const onExportButtonClick = useAtomCallback(
    useCallback((get) => {
      try {
        setLoading(true);
        const storage = get(pluginConfigAtom);
        const blob = new Blob([JSON.stringify(storage, null)], { type: 'application/json' });
        saveAs(blob, `${PLUGIN_NAME}-config.json`);
        toast.success('プラグインの設定情報をエクスポートしました');
      } catch (error) {
        toast.error(
          'プラグインの設定情報のエクスポートに失敗しました。プラグイン開発者にお問い合わせください。'
        );
        throw error;
      } finally {
        setLoading(false);
      }
    }, [])
  );

  const reset = useAtomCallback(
    useCallback((_, set) => {
      set(pluginConfigAtom, createConfig());
      toast.success('設定をリセットしました');
    }, [])
  );

  return (
    <PluginFooterBundle
      {...{
        loading,
        onSaveButtonClick,
        onImportButtonClick,
        onExportButtonClick,
        reset,
        onBackButtonClick,
      }}
    />
  );
};

export default Container;

const onFileLoad = (file: File | Blob, encoding = 'UTF-8') => {
  return new Promise<ProgressEvent<FileReader>>((resolve, reject) => {
    try {
      const reader = new FileReader();

      reader.readAsText(file, encoding);

      reader.onload = (event) => resolve(event);
      reader.onerror = (event) => reject(event);
    } catch (error) {
      reject(error);
    }
  });
};
