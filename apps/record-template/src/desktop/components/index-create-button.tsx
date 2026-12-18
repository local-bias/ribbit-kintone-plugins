import { Button, rbToast } from '@repo/design-system';
import { FilePlus2 } from 'lucide-react';
import { type FC, useCallback, useState } from 'react';
import { GUEST_SPACE_ID, PLUGIN_ID } from '@/lib/global';
import { buildNewRecordUrl, savePendingTemplate } from '@/lib/pending-template';
import { fetchTemplateList, type TemplateRecord } from '@/lib/template-repository';
import type { IndexCreateConfig, TemplateAppConfig } from '@/schema/plugin-config';
import { TemplatePickerDialog, type TemplatePickerSelection } from './template-picker-dialog';

type IndexCreateButtonProps = {
  templateApp: TemplateAppConfig;
  indexCreate: IndexCreateConfig;
  appId: string;
  mobile: boolean;
};

export const IndexCreateButton: FC<IndexCreateButtonProps> = ({
  templateApp,
  indexCreate,
  appId,
  mobile,
}) => {
  const [open, setOpen] = useState(false);
  const [templates, setTemplates] = useState<TemplateRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadTemplates = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchTemplateList({
        templateApp,
        currentAppId: appId,
        categoryFilter: indexCreate.categoryFilter,
        guestSpaceId: GUEST_SPACE_ID,
      });
      setTemplates(list);
    } catch (err) {
      setError(
        err instanceof Error
          ? `テンプレート一覧の取得に失敗しました: ${err.message}`
          : 'テンプレート一覧の取得に失敗しました。管理アプリの閲覧権限を確認してください。'
      );
    } finally {
      setLoading(false);
    }
  }, [templateApp, appId, indexCreate.categoryFilter]);

  const handleOpen = () => {
    setOpen(true);
    void loadTemplates();
  };

  const handleSelect = ({ template, overwriteMode }: TemplatePickerSelection) => {
    const targetUrl = buildNewRecordUrl({
      appId,
      guestSpaceId: GUEST_SPACE_ID,
      mobile,
    });
    if (!targetUrl) {
      rbToast.error('新規レコード作成画面の URL を生成できませんでした。');
      return;
    }

    const saved = savePendingTemplate(PLUGIN_ID, {
      appId,
      templateRecordId: template.recordId,
      templateName: template.name,
      targetScope: indexCreate.targetScope,
      targetFieldCodes: [...indexCreate.targetFieldCodes],
      excludeFieldCodes: [...indexCreate.excludeFieldCodes],
      overwriteMode,
    });
    if (!saved) {
      rbToast.error('ブラウザのストレージへ引き継ぎ情報を保存できませんでした。');
      return;
    }

    setOpen(false);
    window.location.assign(targetUrl);
  };

  return (
    <>
      <Button
        variant='primary'
        size={mobile ? 'sm' : 'md'}
        startIcon={<FilePlus2 size={16} />}
        onClick={handleOpen}
      >
        {indexCreate.buttonLabel.trim() || 'テンプレートから作成'}
      </Button>

      <TemplatePickerDialog
        open={open}
        onClose={() => setOpen(false)}
        title='テンプレートから新規レコードを作成'
        description='使用するテンプレートを選択すると、初期値が入力された状態で新規レコード作成画面を開きます。'
        actionLabel='このテンプレートで作成'
        actionKind='create'
        templates={templates}
        loading={loading}
        error={error}
        onReload={() => {
          void loadTemplates();
        }}
        targetScope={indexCreate.targetScope}
        targetFieldCount={indexCreate.targetFieldCodes.length}
        initialOverwriteMode={indexCreate.overwriteMode}
        onSelect={handleSelect}
      />
    </>
  );
};
