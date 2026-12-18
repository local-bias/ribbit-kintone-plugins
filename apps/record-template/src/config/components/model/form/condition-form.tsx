import {
  Alert,
  Button,
  Combobox,
  type ComboboxOption,
  FormSection,
  Inline,
  SegmentedControl,
  Skeleton,
  Stack,
  SwitchRow,
  TextareaField,
  TextField,
} from '@repo/design-system';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { RefreshCw } from 'lucide-react';
import { type FC, Suspense, useMemo } from 'react';
import {
  currentAppSpaceIdsAtom,
  templatableCurrentAppFieldsAtom,
  templateListAtom,
  templateListRefreshCountAtom,
} from '@/config/states/kintone';
import {
  conditionActionModeAtom,
  conditionButtonLabelAtom,
  conditionButtonVariantAtom,
  conditionCategoryFilterAtom,
  conditionEnabledAtom,
  conditionExcludeFieldCodesAtom,
  conditionMemoAtom,
  conditionNameAtom,
  conditionOverwriteModeAtom,
  conditionShowOnCreateAtom,
  conditionShowOnEditAtom,
  conditionSpaceFieldIdAtom,
  conditionTargetFieldCodesAtom,
  conditionTargetScopeAtom,
  conditionTemplateRecordIdAtom,
  isTemplateAppConfiguredAtom,
} from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { ButtonVariant, SpaceActionMode } from '@/schema/plugin-config';
import { ScopeFieldsEditor } from './scope-fields-editor';

const ACTION_MODE_OPTIONS: readonly { value: SpaceActionMode; label: string }[] = [
  { value: 'picker', label: 'テンプレートを選択して適用' },
  { value: 'direct', label: '指定テンプレートを即適用' },
  { value: 'save', label: '現在値をテンプレート保存' },
];

const VARIANT_OPTIONS: readonly { value: ButtonVariant; label: string }[] = [
  { value: 'primary', label: 'プライマリ（強調）' },
  { value: 'primary-outline', label: 'プライマリ枠線' },
  { value: 'outline', label: 'アウトライン（標準）' },
  { value: 'ghost', label: 'ゴースト（控えめ）' },
];

const SpaceFieldIdSelector: FC = () => {
  const spaceIds = useAtomValue(currentAppSpaceIdsAtom);
  const [spaceFieldId, setSpaceFieldId] = useAtom(conditionSpaceFieldIdAtom);

  const options = useMemo<ComboboxOption[]>(() => {
    const list: ComboboxOption[] = spaceIds.map((id) => ({
      value: id,
      label: id,
      meta: 'フォーム上のスペース要素ID',
    }));
    const trimmed = spaceFieldId.trim();
    if (trimmed && !spaceIds.includes(trimmed)) {
      list.unshift({
        value: trimmed,
        label: trimmed,
        meta: '手動設定値（フォームに未検出）',
      });
    }
    return list;
  }, [spaceIds, spaceFieldId]);

  if (spaceIds.length === 0) {
    return (
      <Stack gap='sm'>
        <TextField
          label='スペースフィールドの要素ID（必須）'
          value={spaceFieldId}
          onChange={(e) => setSpaceFieldId(e.target.value)}
          placeholder='例: template_button_space'
          width='full'
        />
        <Alert tone='info'>
          このアプリのフォームに「要素ID」が設定されたスペースフィールドが見つかりませんでした。フォーム設定でスペースフィールドを配置し、要素IDを設定してください。
        </Alert>
      </Stack>
    );
  }

  return (
    <Combobox
      label='配置するスペースフィールドの要素ID（必須）'
      value={spaceFieldId}
      onChange={(next) => setSpaceFieldId(next)}
      options={options}
      placeholder='スペース要素IDを選択...'
      helperText='フォーム設定で「要素ID」を付けたスペースフィールドが候補に表示されます。'
      width='full'
      clearable
    />
  );
};

const DirectTemplateSelector: FC = () => {
  const isConfigured = useAtomValue(isTemplateAppConfiguredAtom);
  const templates = useAtomValue(templateListAtom);
  const [templateRecordId, setTemplateRecordId] = useAtom(conditionTemplateRecordIdAtom);
  const bumpRefresh = useSetAtom(templateListRefreshCountAtom);

  const options = useMemo<ComboboxOption[]>(
    () =>
      templates.map((item) => ({
        value: item.recordId,
        label: item.name,
        meta: [
          `#${item.recordId}`,
          item.category || undefined,
          item.scope === 'all' ? '全フィールド' : '特定フィールド',
          `${item.fieldCount}項目`,
        ]
          .filter(Boolean)
          .join(' · '),
        keywords: [item.recordId, item.category, item.description],
      })),
    [templates]
  );

  if (!isConfigured) {
    return (
      <Alert tone='warning'>
        先に左メニューの「共通設定」からテンプレート管理アプリを設定してください。
      </Alert>
    );
  }

  return (
    <Inline gap='sm' align='end'>
      <div className='min-w-0 flex-1'>
        <Combobox
          label='即適用するテンプレート（必須）'
          value={templateRecordId}
          onChange={(value) => setTemplateRecordId(value)}
          options={options}
          placeholder='テンプレートを検索して選択...'
          helperText='ボタンを押した瞬間にこのテンプレートの値を対象フィールドへ適用します。'
          width='full'
          clearable
        />
      </div>
      <Button
        variant='ghost'
        size='sm'
        startIcon={<RefreshCw size={14} />}
        onClick={() => bumpRefresh((c) => c + 1)}
      >
        再読込
      </Button>
    </Inline>
  );
};

export const ConditionForm: FC = () => {
  const currentFields = useAtomValue(templatableCurrentAppFieldsAtom);

  const [name, setName] = useAtom(conditionNameAtom);
  const [enabled, setEnabled] = useAtom(conditionEnabledAtom);
  const [buttonLabel, setButtonLabel] = useAtom(conditionButtonLabelAtom);
  const [buttonVariant, setButtonVariant] = useAtom(conditionButtonVariantAtom);
  const [actionMode, setActionMode] = useAtom(conditionActionModeAtom);
  const [categoryFilter, setCategoryFilter] = useAtom(conditionCategoryFilterAtom);
  const [targetScope, setTargetScope] = useAtom(conditionTargetScopeAtom);
  const [targetFieldCodes, setTargetFieldCodes] = useAtom(conditionTargetFieldCodesAtom);
  const [excludeFieldCodes, setExcludeFieldCodes] = useAtom(conditionExcludeFieldCodesAtom);
  const [overwriteMode, setOverwriteMode] = useAtom(conditionOverwriteModeAtom);
  const [showOnCreate, setShowOnCreate] = useAtom(conditionShowOnCreateAtom);
  const [showOnEdit, setShowOnEdit] = useAtom(conditionShowOnEditAtom);
  const [memo, setMemo] = useAtom(conditionMemoAtom);

  return (
    <Stack gap='lg'>
      <FormSection
        title={t('config.condition.basic.title')}
        description={t('config.condition.basic.description')}
      >
        <Stack gap='md'>
          <SwitchRow
            label='このスペースボタンを有効にする'
            checked={enabled}
            onCheckedChange={setEnabled}
          />

          <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
            <TextField
              label='設定名（管理用）'
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder='例: 請求先テンプレート適用ボタン'
              width='full'
            />
            <TextField
              label='ボタン表示ラベル'
              value={buttonLabel}
              onChange={(e) => setButtonLabel(e.target.value)}
              placeholder='例: 請求先テンプレートを適用'
              width='full'
            />
          </div>

          <Suspense fallback={<Skeleton height='md' />}>
            <SpaceFieldIdSelector />
          </Suspense>

          <Stack gap='xs'>
            <div className='text-xs font-medium text-fg-muted'>ボタンの見た目</div>
            <SegmentedControl
              aria-label='ボタンの見た目'
              value={buttonVariant}
              onValueChange={setButtonVariant}
              options={VARIANT_OPTIONS}
            />
          </Stack>

          <Stack gap='xs'>
            <SwitchRow
              label='新規レコード作成画面に表示する'
              checked={showOnCreate}
              onCheckedChange={setShowOnCreate}
            />
            <SwitchRow
              label='レコード編集画面に表示する'
              checked={showOnEdit}
              onCheckedChange={setShowOnEdit}
            />
          </Stack>
        </Stack>
      </FormSection>

      <FormSection
        title={t('config.condition.action.title')}
        description={t('config.condition.action.description')}
      >
        <Stack gap='md'>
          <SegmentedControl
            aria-label='ボタンの動作モード'
            value={actionMode}
            onValueChange={setActionMode}
            options={ACTION_MODE_OPTIONS}
          />

          {actionMode === 'direct' && (
            <Suspense fallback={<Skeleton height='md' />}>
              <DirectTemplateSelector />
            </Suspense>
          )}

          {actionMode === 'picker' && (
            <TextField
              label='カテゴリ絞り込み（任意）'
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              placeholder='空欄なら全カテゴリを表示'
              helperText='管理アプリのカテゴリフィールドと一致するテンプレートのみ選択画面に表示します。'
              width='full'
            />
          )}

          {actionMode === 'save' && (
            <Alert tone='info'>
              ボタンを押すとテンプレート保存ダイアログが開き、下記の「対象フィールド」で指定した範囲の現在値をテンプレート管理アプリへ保存できます。
            </Alert>
          )}
        </Stack>
      </FormSection>

      <FormSection
        title={t('config.condition.scope.title')}
        description={t('config.condition.scope.description')}
      >
        <ScopeFieldsEditor
          fields={currentFields}
          targetScope={targetScope}
          onTargetScopeChange={setTargetScope}
          targetFieldCodes={targetFieldCodes}
          onTargetFieldCodesChange={setTargetFieldCodes}
          excludeFieldCodes={excludeFieldCodes}
          onExcludeFieldCodesChange={setExcludeFieldCodes}
          overwriteMode={overwriteMode}
          onOverwriteModeChange={setOverwriteMode}
          showOverwriteMode={actionMode !== 'save'}
        />
      </FormSection>

      <FormSection title={t('config.condition.memo.title')}>
        <TextareaField
          label={t('config.condition.memo.label')}
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          rows={3}
          width='full'
          placeholder='このスペースボタンの用途や対象部署などをメモできます。'
        />
      </FormSection>
    </Stack>
  );
};
