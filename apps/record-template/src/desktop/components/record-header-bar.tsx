import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { Button, Inline, rbToast } from '@repo/design-system';
import { FileDown, Save } from 'lucide-react';
import { type FC, useCallback, useState } from 'react';
import { GUEST_SPACE_ID } from '@/lib/global';
import { applyTemplateToRecord, type RecordLike } from '@/lib/template-engine';
import { fetchTemplateList, type TemplateRecord } from '@/lib/template-repository';
import type { RecordHeaderConfig, TemplateAppConfig } from '@/schema/plugin-config';
import { getCachedFormFields } from '../form-fields-cache';
import { readCurrentRecordSafe, writeCurrentRecordSafe } from '../kintone-dom';
import { TemplatePickerDialog, type TemplatePickerSelection } from './template-picker-dialog';
import { TemplateSaveDialog } from './template-save-dialog';

type RecordHeaderBarProps = {
  eventType: string;
  templateApp: TemplateAppConfig;
  headerConfig: RecordHeaderConfig;
  appId: string;
  showApply: boolean;
  showSave: boolean;
  /** 詳細画面のように getCurrentRecord が使えない画面では静的レコードを渡す */
  staticRecord?: RecordLike;
  /** PC 作成・編集画面などヘッダースペースが無い場合は右下フローティング表示にする */
  floating?: boolean;
  mobile: boolean;
};

export const RecordHeaderBar: FC<RecordHeaderBarProps> = ({
  eventType,
  templateApp,
  headerConfig,
  appId,
  showApply,
  showSave,
  staticRecord,
  floating = false,
  mobile,
}) => {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [templates, setTemplates] = useState<TemplateRecord[]>([]);
  const [formFields, setFormFields] = useState<Record<string, kintoneAPI.FieldProperty>>({});
  const [loading, setLoading] = useState(false);
  const [applyingRecordId, setApplyingRecordId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadTemplatesAndFields = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, fields] = await Promise.all([
        fetchTemplateList({
          templateApp,
          currentAppId: appId,
          guestSpaceId: GUEST_SPACE_ID,
        }),
        getCachedFormFields(appId),
      ]);
      setTemplates(list);
      setFormFields(fields);
    } catch (err) {
      setError(
        err instanceof Error
          ? `テンプレート一覧の取得に失敗しました: ${err.message}`
          : 'テンプレート一覧の取得に失敗しました。管理アプリの閲覧権限を確認してください。'
      );
    } finally {
      setLoading(false);
    }
  }, [templateApp, appId]);

  const handleOpenPicker = () => {
    setPickerOpen(true);
    void loadTemplatesAndFields();
  };

  const handleOpenSave = () => {
    setSaveOpen(true);
    void loadTemplatesAndFields();
  };

  const getActiveRecord = useCallback((): RecordLike | null => {
    if (staticRecord) return staticRecord;
    return readCurrentRecordSafe(eventType);
  }, [staticRecord, eventType]);

  const handleApply = async ({ template, overwriteMode }: TemplatePickerSelection) => {
    if (!template.payload) {
      rbToast.error('テンプレートデータの形式が不正なため適用できません。');
      return;
    }

    const currentRecord = readCurrentRecordSafe(eventType);
    if (!currentRecord) {
      rbToast.error('現在のレコードデータを取得できませんでした。');
      return;
    }

    setApplyingRecordId(template.recordId);
    try {
      const fields =
        Object.keys(formFields).length > 0 ? formFields : await getCachedFormFields(appId);
      const result = applyTemplateToRecord({
        record: currentRecord,
        payload: template.payload,
        scope: headerConfig.defaultTargetScope,
        targetFieldCodes: headerConfig.defaultTargetFieldCodes,
        excludeFieldCodes: headerConfig.defaultExcludeFieldCodes,
        overwriteMode,
        formFields: fields,
      });

      if (result.appliedFields.length === 0) {
        rbToast.warning(
          `テンプレート「${template.name}」から反映できるフィールドがありませんでした（既存値または対象範囲設定を確認してください）。`
        );
        setPickerOpen(false);
        return;
      }

      const written = writeCurrentRecordSafe(eventType, result.record);
      if (!written) {
        rbToast.error('レコードへのテンプレート反映に失敗しました。');
        return;
      }

      rbToast.success(
        `テンプレート「${template.name}」を適用しました（${result.appliedFields.length}項目）`
      );
      setPickerOpen(false);
    } finally {
      setApplyingRecordId(null);
    }
  };

  const buttons = (
    <Inline gap='xs'>
      {showApply && (
        <Button
          variant='primary'
          size={mobile ? 'sm' : 'md'}
          startIcon={<FileDown size={15} />}
          onClick={handleOpenPicker}
        >
          {headerConfig.applyButtonLabel.trim() || 'テンプレート適用'}
        </Button>
      )}
      {showSave && (
        <Button
          variant='outline'
          size={mobile ? 'sm' : 'md'}
          startIcon={<Save size={15} />}
          onClick={handleOpenSave}
        >
          {headerConfig.saveButtonLabel.trim() || 'テンプレート保存'}
        </Button>
      )}
    </Inline>
  );

  return (
    <>
      {floating ? (
        <div className='fixed right-4 bottom-4 z-(--rb-z-fab) rounded-pill border border-border bg-surface p-1.5 shadow-elev-3 sm:right-6 sm:bottom-6'>
          {buttons}
        </div>
      ) : (
        buttons
      )}

      {showApply && (
        <TemplatePickerDialog
          open={pickerOpen}
          onClose={() => setPickerOpen(false)}
          title='テンプレートを選択して適用'
          description='適用するテンプレートを選択してください。対象フィールドへ一括反映されます。'
          actionLabel='適用する'
          actionKind='apply'
          templates={templates}
          loading={loading}
          error={error}
          onReload={() => {
            void loadTemplatesAndFields();
          }}
          targetScope={headerConfig.defaultTargetScope}
          targetFieldCount={headerConfig.defaultTargetFieldCodes.length}
          initialOverwriteMode={headerConfig.defaultOverwriteMode}
          applyingRecordId={applyingRecordId}
          onSelect={handleApply}
        />
      )}

      {showSave && (
        <TemplateSaveDialog
          open={saveOpen}
          onClose={() => setSaveOpen(false)}
          templateApp={templateApp}
          currentAppId={appId}
          existingTemplates={templates}
          formFields={formFields}
          loading={loading}
          getRecord={getActiveRecord}
          initialScope={headerConfig.defaultTargetScope}
          initialTargetFieldCodes={headerConfig.defaultTargetFieldCodes}
          initialExcludeFieldCodes={headerConfig.defaultExcludeFieldCodes}
          onSaved={() => {
            void loadTemplatesAndFields();
          }}
        />
      )}
    </>
  );
};
