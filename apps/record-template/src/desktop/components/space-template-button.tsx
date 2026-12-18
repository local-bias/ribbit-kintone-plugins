import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { Button, rbToast } from '@repo/design-system';
import { FileDown, Save, Zap } from 'lucide-react';
import { type FC, useCallback, useState } from 'react';
import { GUEST_SPACE_ID } from '@/lib/global';
import { applyTemplateToRecord } from '@/lib/template-engine';
import {
  fetchTemplateById,
  fetchTemplateList,
  type TemplateRecord,
} from '@/lib/template-repository';
import type { PluginCondition, TemplateAppConfig } from '@/schema/plugin-config';
import { getCachedFormFields } from '../form-fields-cache';
import { readCurrentRecordSafe, writeCurrentRecordSafe } from '../kintone-dom';
import { TemplatePickerDialog, type TemplatePickerSelection } from './template-picker-dialog';
import { TemplateSaveDialog } from './template-save-dialog';

type SpaceTemplateButtonProps = {
  eventType: string;
  templateApp: TemplateAppConfig;
  condition: PluginCondition;
  appId: string;
  mobile: boolean;
};

export const SpaceTemplateButton: FC<SpaceTemplateButtonProps> = ({
  eventType,
  templateApp,
  condition,
  appId,
  mobile,
}) => {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [templates, setTemplates] = useState<TemplateRecord[]>([]);
  const [formFields, setFormFields] = useState<Record<string, kintoneAPI.FieldProperty>>({});
  const [loading, setLoading] = useState(false);
  const [directBusy, setDirectBusy] = useState(false);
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
          categoryFilter: condition.actionMode === 'picker' ? condition.categoryFilter : undefined,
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
          : 'テンプレート一覧の取得に失敗しました。'
      );
    } finally {
      setLoading(false);
    }
  }, [templateApp, appId, condition.actionMode, condition.categoryFilter]);

  const applyTemplateRecord = async (
    template: TemplateRecord,
    overwriteMode = condition.overwriteMode
  ): Promise<boolean> => {
    if (!template.payload) {
      rbToast.error(`テンプレート「${template.name}」のデータ形式が不正です。`);
      return false;
    }

    const currentRecord = readCurrentRecordSafe(eventType);
    if (!currentRecord) {
      rbToast.error('現在のレコードデータを取得できませんでした。');
      return false;
    }

    const fields =
      Object.keys(formFields).length > 0 ? formFields : await getCachedFormFields(appId);
    const result = applyTemplateToRecord({
      record: currentRecord,
      payload: template.payload,
      scope: condition.targetScope,
      targetFieldCodes: condition.targetFieldCodes,
      excludeFieldCodes: condition.excludeFieldCodes,
      overwriteMode,
      formFields: fields,
    });

    if (result.appliedFields.length === 0) {
      rbToast.warning(
        `テンプレート「${template.name}」から反映できるフィールドがありませんでした。`
      );
      return true;
    }

    const written = writeCurrentRecordSafe(eventType, result.record);
    if (!written) {
      rbToast.error('レコードへのテンプレート反映に失敗しました。');
      return false;
    }

    rbToast.success(
      `テンプレート「${template.name}」を適用しました（${result.appliedFields.length}項目）`
    );
    return true;
  };

  const handleClick = async () => {
    if (condition.actionMode === 'picker') {
      setPickerOpen(true);
      void loadTemplatesAndFields();
      return;
    }
    if (condition.actionMode === 'save') {
      setSaveOpen(true);
      void loadTemplatesAndFields();
      return;
    }

    // direct: 指定テンプレートを即適用
    if (!condition.templateRecordId.trim()) {
      rbToast.warning('即適用するテンプレートが設定されていません。');
      return;
    }
    setDirectBusy(true);
    try {
      const template = await fetchTemplateById({
        templateApp,
        recordId: condition.templateRecordId,
        guestSpaceId: GUEST_SPACE_ID,
      });
      await applyTemplateRecord(template, condition.overwriteMode);
    } catch (err) {
      rbToast.error(
        err instanceof Error
          ? `テンプレートの取得に失敗しました: ${err.message}`
          : 'テンプレートの取得に失敗しました。'
      );
    } finally {
      setDirectBusy(false);
    }
  };

  const handleSelectPicker = async ({ template, overwriteMode }: TemplatePickerSelection) => {
    setApplyingRecordId(template.recordId);
    try {
      const ok = await applyTemplateRecord(template, overwriteMode);
      if (ok) {
        setPickerOpen(false);
      }
    } finally {
      setApplyingRecordId(null);
    }
  };

  const label =
    condition.buttonLabel.trim() ||
    condition.name.trim() ||
    (condition.actionMode === 'save' ? 'テンプレート保存' : 'テンプレート適用');

  const leadingIcon =
    condition.actionMode === 'save' ? (
      <Save size={15} />
    ) : condition.actionMode === 'direct' ? (
      <Zap size={15} />
    ) : (
      <FileDown size={15} />
    );

  return (
    <>
      <Button
        variant={condition.buttonVariant}
        size={mobile ? 'sm' : 'md'}
        loading={directBusy && condition.actionMode === 'direct'}
        startIcon={leadingIcon}
        onClick={() => {
          void handleClick();
        }}
      >
        {label}
      </Button>

      {condition.actionMode === 'picker' && (
        <TemplatePickerDialog
          open={pickerOpen}
          onClose={() => setPickerOpen(false)}
          title={condition.name.trim() || 'テンプレートを選択して適用'}
          description={
            condition.targetScope === 'specific'
              ? `指定された ${condition.targetFieldCodes.length} 個のフィールドへテンプレートを適用します。`
              : '対象フィールドへテンプレートを一括適用します。'
          }
          actionLabel='適用する'
          actionKind='apply'
          templates={templates}
          loading={loading}
          error={error}
          onReload={() => {
            void loadTemplatesAndFields();
          }}
          targetScope={condition.targetScope}
          targetFieldCount={condition.targetFieldCodes.length}
          initialOverwriteMode={condition.overwriteMode}
          applyingRecordId={applyingRecordId}
          onSelect={handleSelectPicker}
        />
      )}

      {condition.actionMode === 'save' && (
        <TemplateSaveDialog
          open={saveOpen}
          onClose={() => setSaveOpen(false)}
          templateApp={templateApp}
          currentAppId={appId}
          existingTemplates={templates}
          formFields={formFields}
          loading={loading}
          getRecord={() => readCurrentRecordSafe(eventType)}
          initialScope={condition.targetScope}
          initialTargetFieldCodes={condition.targetFieldCodes}
          initialExcludeFieldCodes={condition.excludeFieldCodes}
          onSaved={() => {
            void loadTemplatesAndFields();
          }}
        />
      )}
    </>
  );
};
