import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import {
  Alert,
  Badge,
  Button,
  Combobox,
  type ComboboxOption,
  Dialog,
  Inline,
  Loader,
  MultiFieldCombobox,
  rbToast,
  SegmentedControl,
  Stack,
  SwitchRow,
  TextareaField,
  TextField,
} from '@repo/design-system';
import { Save } from 'lucide-react';
import { type FC, useMemo, useState } from 'react';
import { GUEST_SPACE_ID } from '@/lib/global';
import {
  extractTemplatePayload,
  filterTemplatableFormFields,
  type RecordLike,
} from '@/lib/template-engine';
import {
  createTemplateRecord,
  type TemplateRecord,
  updateTemplateRecord,
} from '@/lib/template-repository';
import type { TargetScope, TemplateAppConfig } from '@/schema/plugin-config';

type SaveMode = 'new' | 'overwrite';

type TemplateSaveDialogProps = {
  open: boolean;
  onClose: () => void;
  templateApp: TemplateAppConfig;
  currentAppId: string;
  existingTemplates: readonly TemplateRecord[];
  formFields: Record<string, kintoneAPI.FieldProperty>;
  loading?: boolean;
  getRecord: () => RecordLike | null;
  initialScope: TargetScope;
  initialTargetFieldCodes: readonly string[];
  initialExcludeFieldCodes: readonly string[];
  onSaved?: () => void;
};

const SAVE_MODE_OPTIONS: readonly { value: SaveMode; label: string }[] = [
  { value: 'new', label: '新規テンプレートとして保存' },
  { value: 'overwrite', label: '既存テンプレートを上書き' },
];

const SCOPE_OPTIONS: readonly { value: TargetScope; label: string }[] = [
  { value: 'all', label: 'すべてのフィールド' },
  { value: 'specific', label: '特定のフィールドのみ' },
];

const SaveDialogContent: FC<
  Omit<TemplateSaveDialogProps, 'open'> & { onSavingChange: (v: boolean) => void }
> = ({
  onClose,
  templateApp,
  currentAppId,
  existingTemplates,
  formFields,
  loading = false,
  getRecord,
  initialScope,
  initialTargetFieldCodes,
  initialExcludeFieldCodes,
  onSaved,
  onSavingChange,
}) => {
  const [saveMode, setSaveMode] = useState<SaveMode>('new');
  const [selectedRecordId, setSelectedRecordId] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [sharedAcrossApps, setSharedAcrossApps] = useState(false);
  const [scope, setScope] = useState<TargetScope>(initialScope);
  const [targetFieldCodes, setTargetFieldCodes] = useState<string[]>([...initialTargetFieldCodes]);
  const [excludeFieldCodes, setExcludeFieldCodes] = useState<string[]>([
    ...initialExcludeFieldCodes,
  ]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const templatableFields = useMemo(() => filterTemplatableFormFields(formFields), [formFields]);

  const existingOptions = useMemo<ComboboxOption[]>(
    () =>
      existingTemplates.map((item) => ({
        value: item.recordId,
        label: item.name,
        meta: [
          `#${item.recordId}`,
          item.category || undefined,
          item.targetAppId === '' && templateApp.targetAppIdFieldCode.trim()
            ? '全アプリ共通'
            : undefined,
          item.scope === 'all' ? '全フィールド' : '特定フィールド',
          `${item.fieldCount}項目`,
        ]
          .filter(Boolean)
          .join(' · '),
        keywords: [item.recordId, item.category, item.description],
      })),
    [existingTemplates, templateApp.targetAppIdFieldCode]
  );

  const previewFieldCount = useMemo(() => {
    const record = getRecord();
    if (!record) return 0;
    const payload = extractTemplatePayload({
      record,
      scope,
      targetFieldCodes,
      excludeFieldCodes,
      formFields,
    });
    return Object.keys(payload.fields).length;
  }, [getRecord, scope, targetFieldCodes, excludeFieldCodes, formFields]);

  const handleSelectExisting = (recordId: string) => {
    setSelectedRecordId(recordId);
    const found = existingTemplates.find((item) => item.recordId === recordId);
    if (found) {
      setName(found.name);
      setCategory(found.category);
      setDescription(found.description);
      setSharedAcrossApps(found.targetAppId === '');
      setScope(found.scope);
      if (found.scope === 'specific' && found.payload) {
        const savedCodes = found.payload.fieldCodes ?? Object.keys(found.payload.fields);
        setTargetFieldCodes(savedCodes);
      }
    }
  };

  const handleSave = async () => {
    setError(null);
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('テンプレート名を入力してください。');
      return;
    }
    if (saveMode === 'overwrite' && !selectedRecordId.trim()) {
      setError('上書き対象のテンプレートを選択してください。');
      return;
    }
    if (scope === 'specific' && targetFieldCodes.length === 0) {
      setError('保存対象とするフィールドを1つ以上選択してください。');
      return;
    }

    const record = getRecord();
    if (!record) {
      setError('現在のレコード情報を取得できませんでした。');
      return;
    }

    const payload = extractTemplatePayload({
      record,
      scope,
      targetFieldCodes,
      excludeFieldCodes,
      formFields,
    });

    if (Object.keys(payload.fields).length === 0) {
      setError(
        '保存可能なフィールド値が1つも見つかりませんでした。対象フィールド設定を確認してください。'
      );
      return;
    }

    const resolvedTargetAppId = templateApp.targetAppIdFieldCode.trim()
      ? sharedAcrossApps
        ? ''
        : currentAppId
      : undefined;

    setSaving(true);
    onSavingChange(true);
    try {
      if (saveMode === 'overwrite') {
        await updateTemplateRecord({
          templateApp,
          recordId: selectedRecordId,
          name: trimmedName,
          payload,
          category: templateApp.categoryFieldCode ? category : undefined,
          description: templateApp.descriptionFieldCode ? description : undefined,
          targetAppId: resolvedTargetAppId,
          guestSpaceId: GUEST_SPACE_ID,
        });
        rbToast.success(
          `テンプレート「${trimmedName}」を上書き保存しました（${Object.keys(payload.fields).length}項目）`
        );
      } else {
        await createTemplateRecord({
          templateApp,
          name: trimmedName,
          payload,
          category: templateApp.categoryFieldCode ? category : undefined,
          description: templateApp.descriptionFieldCode ? description : undefined,
          targetAppId: resolvedTargetAppId,
          guestSpaceId: GUEST_SPACE_ID,
        });
        rbToast.success(
          `テンプレート「${trimmedName}」を新規保存しました（${Object.keys(payload.fields).length}項目）`
        );
      }
      onSaved?.();
      onClose();
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'テンプレートの保存に失敗しました。';
      setError(
        `テンプレート管理アプリへの保存に失敗しました。権限や設定を確認してください。（${detail}）`
      );
    } finally {
      setSaving(false);
      onSavingChange(false);
    }
  };

  return (
    <>
      <Dialog.Header>
        <Dialog.Title>現在の入力値をテンプレートとして保存</Dialog.Title>
        <Dialog.Description>
          現在のレコード値をテンプレート管理アプリへ保存し、他のレコード作成・編集時に繰り返し呼び出せるようにします。
        </Dialog.Description>
      </Dialog.Header>

      <Dialog.Body>
        {loading ? (
          <div className='py-8'>
            <Loader label='テンプレート・フィールド情報を読み込んでいます...' />
          </div>
        ) : (
          <Stack gap='md'>
            <SegmentedControl
              aria-label='保存方式'
              value={saveMode}
              onValueChange={(next) => {
                setSaveMode(next);
                setError(null);
              }}
              options={SAVE_MODE_OPTIONS}
              disabled={saving}
            />

            {saveMode === 'overwrite' && (
              <Combobox
                label='上書きする既存テンプレート（必須）'
                value={selectedRecordId}
                onChange={handleSelectExisting}
                options={existingOptions}
                placeholder='上書き対象のテンプレートを検索...'
                width='full'
                clearable
              />
            )}

            <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
              <TextField
                label='テンプレート名（必須）'
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={saving}
                placeholder='例: 標準見積テンプレート'
                width='full'
              />
              {templateApp.categoryFieldCode.trim() !== '' && (
                <TextField
                  label='カテゴリ（任意）'
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  disabled={saving}
                  placeholder='例: 営業 / 経理'
                  width='full'
                />
              )}
            </div>

            {templateApp.descriptionFieldCode.trim() !== '' && (
              <TextareaField
                label='説明・メモ（任意）'
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={saving}
                rows={2}
                placeholder='このテンプレートの用途や対象業務を記入できます。'
                width='full'
              />
            )}

            {templateApp.targetAppIdFieldCode.trim() !== '' && (
              <SwitchRow
                label='全アプリ共通テンプレートとして保存する'
                description='ON にすると対象アプリIDを空欄で保存し、同じ管理アプリを参照する他アプリからも利用できます。'
                checked={sharedAcrossApps}
                onCheckedChange={setSharedAcrossApps}
                disabled={saving}
              />
            )}

            <Stack gap='sm'>
              <Inline gap='sm' justify='between'>
                <div className='text-xs font-medium text-fg-muted'>保存対象フィールドの制御</div>
                <Badge tone='primary'>保存対象: {previewFieldCount} フィールド</Badge>
              </Inline>

              <SegmentedControl
                aria-label='保存対象フィールドの範囲'
                value={scope}
                onValueChange={setScope}
                options={SCOPE_OPTIONS}
                disabled={saving}
              />

              {Object.keys(templatableFields).length > 0 &&
                (scope === 'specific' ? (
                  <MultiFieldCombobox
                    label='保存するフィールド（複数選択）'
                    fields={templatableFields}
                    values={targetFieldCodes}
                    onChange={(codes) => setTargetFieldCodes(codes)}
                    width='full'
                  />
                ) : (
                  <MultiFieldCombobox
                    label='保存から除外するフィールド（任意）'
                    fields={templatableFields}
                    values={excludeFieldCodes}
                    onChange={(codes) => setExcludeFieldCodes(codes)}
                    width='full'
                  />
                ))}
            </Stack>

            {error && <Alert tone='destructive'>{error}</Alert>}
          </Stack>
        )}
      </Dialog.Body>

      <Dialog.Footer>
        <Inline gap='sm' justify='end'>
          <Button variant='ghost' disabled={saving} onClick={onClose}>
            キャンセル
          </Button>
          <Button
            variant='primary'
            loading={saving}
            disabled={loading || !name.trim() || previewFieldCount === 0}
            startIcon={<Save size={14} />}
            onClick={() => {
              void handleSave();
            }}
          >
            {saveMode === 'overwrite' ? '上書き保存する' : 'テンプレートを保存'}
          </Button>
        </Inline>
      </Dialog.Footer>
    </>
  );
};

export const TemplateSaveDialog: FC<TemplateSaveDialogProps> = (props) => {
  const { open, onClose, ...rest } = props;
  const [saving, setSaving] = useState(false);

  return (
    <Dialog.Root
      open={open}
      onClose={() => {
        if (!saving) onClose();
      }}
      dismissible={!saving}
      size='lg'
    >
      {open && <SaveDialogContent {...rest} onClose={onClose} onSavingChange={setSaving} />}
    </Dialog.Root>
  );
};
