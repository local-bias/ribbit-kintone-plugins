import {
  Alert,
  AppCombobox,
  Button,
  Combobox,
  type ComboboxOption,
  FieldCombobox,
  FormSection,
  Inline,
  Skeleton,
  Stack,
  SwitchRow,
  TextareaField,
  TextField,
} from '@repo/design-system';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { RefreshCw, Wand2 } from 'lucide-react';
import { type FC, Suspense, useMemo } from 'react';
import {
  allAppsAtom,
  templatableCurrentAppFieldsAtom,
  templateAppFieldsRefreshCountAtom,
  templateAppFieldsResultAtom,
  templateListAtom,
  templateListRefreshCountAtom,
} from '@/config/states/kintone';
import {
  commonMemoAtom,
  createdTemplateAppAtom,
  headerApplyButtonLabelAtom,
  headerAutoApplyTemplateRecordIdAtom,
  headerDefaultExcludeFieldCodesAtom,
  headerDefaultOverwriteModeAtom,
  headerDefaultTargetFieldCodesAtom,
  headerDefaultTargetScopeAtom,
  headerEnableApplyOnCreateAtom,
  headerEnableApplyOnEditAtom,
  headerEnableSaveOnCreateAtom,
  headerEnableSaveOnDetailAtom,
  headerEnableSaveOnEditAtom,
  headerSaveButtonLabelAtom,
  indexCreateButtonLabelAtom,
  indexCreateCategoryFilterAtom,
  indexCreateEnabledAtom,
  indexCreateExcludeFieldCodesAtom,
  indexCreateOverwriteModeAtom,
  indexCreateTargetFieldCodesAtom,
  indexCreateTargetScopeAtom,
  isTemplateAppConfiguredAtom,
  selectTemplateAppAtom,
  templateAppConfigAtom,
  templateAppIdAtom,
  templateCategoryFieldCodeAtom,
  templateDataFieldCodeAtom,
  templateDescriptionFieldCodeAtom,
  templateNameFieldCodeAtom,
  templateScopeFieldCodeAtom,
  templateTargetAppIdFieldCodeAtom,
} from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import {
  autoMapTemplateAppFields,
  findDuplicateTemplateAppFieldCodes,
} from '@/lib/template-app-schema';
import { ScopeFieldsEditor } from './scope-fields-editor';
import { TemplateAppProvisionButton } from './template-app-provision-dialog';

const TemplateAppFieldMapping: FC = () => {
  const templateAppId = useAtomValue(templateAppIdAtom);
  const templateAppConfig = useAtomValue(templateAppConfigAtom);
  const fieldsResult = useAtomValue(templateAppFieldsResultAtom);
  const setTemplateAppConfig = useSetAtom(templateAppConfigAtom);
  const bumpFieldsRefresh = useSetAtom(templateAppFieldsRefreshCountAtom);
  const duplicateCodes = findDuplicateTemplateAppFieldCodes(templateAppConfig);

  const [nameFieldCode, setNameFieldCode] = useAtom(templateNameFieldCodeAtom);
  const [dataFieldCode, setDataFieldCode] = useAtom(templateDataFieldCodeAtom);
  const [categoryFieldCode, setCategoryFieldCode] = useAtom(templateCategoryFieldCodeAtom);
  const [descriptionFieldCode, setDescriptionFieldCode] = useAtom(templateDescriptionFieldCodeAtom);
  const [targetAppIdFieldCode, setTargetAppIdFieldCode] = useAtom(templateTargetAppIdFieldCodeAtom);
  const [scopeFieldCode, setScopeFieldCode] = useAtom(templateScopeFieldCodeAtom);

  if (!templateAppId) {
    return (
      <Alert tone='info'>
        テンプレートを保存する別アプリを選択するか、「テンプレート管理アプリを自動作成」ボタンから専用アプリを作成してください。
      </Alert>
    );
  }

  if (fieldsResult.error) {
    return (
      <Alert tone='destructive'>
        テンプレート管理アプリ（ID: {templateAppId}
        ）のフィールド情報を取得できませんでした。アプリの閲覧権限やIDを確認してください。
      </Alert>
    );
  }

  const handleAutoMap = () => {
    const mapped = autoMapTemplateAppFields(templateAppId, Object.values(fieldsResult.properties));
    setTemplateAppConfig((prev) => ({
      ...prev,
      nameFieldCode: mapped.nameFieldCode || prev.nameFieldCode,
      dataFieldCode: mapped.dataFieldCode || prev.dataFieldCode,
      categoryFieldCode: mapped.categoryFieldCode || prev.categoryFieldCode,
      descriptionFieldCode: mapped.descriptionFieldCode || prev.descriptionFieldCode,
      targetAppIdFieldCode: mapped.targetAppIdFieldCode || prev.targetAppIdFieldCode,
      scopeFieldCode: mapped.scopeFieldCode || prev.scopeFieldCode,
    }));
  };

  return (
    <Stack gap='md'>
      <Inline gap='sm' justify='between'>
        <div className='text-xs font-medium text-fg-muted'>
          管理アプリのフィールド割り当て（必須2項目＋任意4項目）
        </div>
        <Inline gap='xs'>
          <Button variant='ghost' size='sm' startIcon={<Wand2 size={14} />} onClick={handleAutoMap}>
            標準コードを自動割り当て
          </Button>
          <Button
            variant='ghost'
            size='sm'
            startIcon={<RefreshCw size={14} />}
            onClick={() => bumpFieldsRefresh((c) => c + 1)}
          >
            フィールド再取得
          </Button>
        </Inline>
      </Inline>

      <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
        <FieldCombobox
          label='テンプレート名フィールド（必須）'
          fields={fieldsResult.properties}
          filterTypes={['SINGLE_LINE_TEXT']}
          value={nameFieldCode}
          onChange={(code) => setNameFieldCode(code)}
          helperText='文字列（1行）フィールドを選択してください。'
        />
        <FieldCombobox
          label='テンプレートデータ JSON フィールド（必須）'
          fields={fieldsResult.properties}
          filterTypes={['MULTI_LINE_TEXT']}
          value={dataFieldCode}
          onChange={(code) => setDataFieldCode(code)}
          helperText='文字列（複数行）フィールドを選択してください。'
        />
        <FieldCombobox
          label='カテゴリフィールド（任意）'
          fields={fieldsResult.properties}
          filterTypes={['SINGLE_LINE_TEXT']}
          value={categoryFieldCode}
          onChange={(code) => setCategoryFieldCode(code)}
          helperText='文字列（1行）フィールドを選択すると、カテゴリごとに分類・絞り込みできます。'
        />
        <FieldCombobox
          label='説明・メモフィールド（任意）'
          fields={fieldsResult.properties}
          filterTypes={['MULTI_LINE_TEXT', 'SINGLE_LINE_TEXT']}
          value={descriptionFieldCode}
          onChange={(code) => setDescriptionFieldCode(code)}
          helperText='テンプレート選択画面に用途の説明を表示できます。'
        />
        <FieldCombobox
          label='対象アプリIDフィールド（任意）'
          fields={fieldsResult.properties}
          filterTypes={['SINGLE_LINE_TEXT', 'NUMBER']}
          value={targetAppIdFieldCode}
          onChange={(code) => setTargetAppIdFieldCode(code)}
          helperText='指定すると、このアプリID（または空欄）のテンプレートだけを表示します。複数アプリで管理アプリを共用できます。'
        />
        <FieldCombobox
          label='対象範囲記録フィールド（任意）'
          fields={fieldsResult.properties}
          filterTypes={['SINGLE_LINE_TEXT']}
          value={scopeFieldCode}
          onChange={(code) => setScopeFieldCode(code)}
          helperText='テンプレート保存時に all / specific を記録する文字列（1行）フィールドです。'
        />
      </div>

      {duplicateCodes.length > 0 && (
        <Alert tone='destructive'>
          同じフィールドコード（{duplicateCodes.join(', ')}
          ）が複数の役割に重複して割り当てられています。データの意図しない上書きを防ぐため、それぞれ別のフィールドを指定してください。
        </Alert>
      )}
    </Stack>
  );
};

const AutoApplyTemplateSelector: FC = () => {
  const isConfigured = useAtomValue(isTemplateAppConfiguredAtom);
  const templates = useAtomValue(templateListAtom);
  const [autoApplyId, setAutoApplyId] = useAtom(headerAutoApplyTemplateRecordIdAtom);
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
      <Alert tone='info'>
        テンプレート管理アプリの設定が完了すると、新規作成時の自動適用テンプレートを選択できます。
      </Alert>
    );
  }

  return (
    <Inline gap='sm' align='end'>
      <div className='min-w-0 flex-1'>
        <Combobox
          label='新規作成画面の既定自動適用テンプレート（任意）'
          value={autoApplyId}
          onChange={(value) => setAutoApplyId(value)}
          options={options}
          placeholder='指定しない（手動選択のみ）'
          helperText='設定すると、新規レコード作成画面を開いた直後にこのテンプレートが自動適用されます（一覧の「テンプレートから作成」で別テンプレートを選んだ場合はそちらを優先します）。'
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

const TemplateAppSelector: FC = () => {
  const apps = useAtomValue(allAppsAtom);
  const templateAppId = useAtomValue(templateAppIdAtom);
  const selectTemplateApp = useSetAtom(selectTemplateAppAtom);
  const createdInfo = useAtomValue(createdTemplateAppAtom);

  return (
    <Stack gap='md'>
      <Inline gap='sm' align='end'>
        <div className='min-w-0 flex-1'>
          <AppCombobox
            label='テンプレート管理アプリ'
            apps={apps}
            value={templateAppId}
            onChange={(appId) => selectTemplateApp(appId)}
            width='full'
          />
        </div>
        <TemplateAppProvisionButton />
      </Inline>

      {createdInfo && (
        <Alert tone='success'>
          新しいテンプレート管理アプリ「{createdInfo.name}」（アプリID: {createdInfo.appId}
          ）を作成し、標準フィールドを自動設定しました。設定画面下部の「保存」ボタンで確定してください。
        </Alert>
      )}
    </Stack>
  );
};

export const CommonForm: FC = () => {
  const currentFields = useAtomValue(templatableCurrentAppFieldsAtom);

  const [indexEnabled, setIndexEnabled] = useAtom(indexCreateEnabledAtom);
  const [indexLabel, setIndexLabel] = useAtom(indexCreateButtonLabelAtom);
  const [indexScope, setIndexScope] = useAtom(indexCreateTargetScopeAtom);
  const [indexTargetFields, setIndexTargetFields] = useAtom(indexCreateTargetFieldCodesAtom);
  const [indexExcludeFields, setIndexExcludeFields] = useAtom(indexCreateExcludeFieldCodesAtom);
  const [indexOverwriteMode, setIndexOverwriteMode] = useAtom(indexCreateOverwriteModeAtom);
  const [indexCategoryFilter, setIndexCategoryFilter] = useAtom(indexCreateCategoryFilterAtom);

  const [enableApplyCreate, setEnableApplyCreate] = useAtom(headerEnableApplyOnCreateAtom);
  const [enableApplyEdit, setEnableApplyEdit] = useAtom(headerEnableApplyOnEditAtom);
  const [enableSaveCreate, setEnableSaveCreate] = useAtom(headerEnableSaveOnCreateAtom);
  const [enableSaveEdit, setEnableSaveEdit] = useAtom(headerEnableSaveOnEditAtom);
  const [enableSaveDetail, setEnableSaveDetail] = useAtom(headerEnableSaveOnDetailAtom);
  const [applyLabel, setApplyLabel] = useAtom(headerApplyButtonLabelAtom);
  const [saveLabel, setSaveLabel] = useAtom(headerSaveButtonLabelAtom);
  const [headerScope, setHeaderScope] = useAtom(headerDefaultTargetScopeAtom);
  const [headerTargetFields, setHeaderTargetFields] = useAtom(headerDefaultTargetFieldCodesAtom);
  const [headerExcludeFields, setHeaderExcludeFields] = useAtom(headerDefaultExcludeFieldCodesAtom);
  const [headerOverwriteMode, setHeaderOverwriteMode] = useAtom(headerDefaultOverwriteModeAtom);

  const [memo, setMemo] = useAtom(commonMemoAtom);

  return (
    <Stack gap='lg'>
      <FormSection
        title={t('config.common.templateApp.title')}
        description={t('config.common.templateApp.description')}
      >
        <Stack gap='md'>
          <Suspense fallback={<Skeleton height='md' />}>
            <TemplateAppSelector />
          </Suspense>
          <Suspense fallback={<Skeleton height='lg' />}>
            <TemplateAppFieldMapping />
          </Suspense>
        </Stack>
      </FormSection>

      <FormSection
        title={t('config.common.indexCreate.title')}
        description={t('config.common.indexCreate.description')}
      >
        <Stack gap='md'>
          <SwitchRow
            label='一覧画面に「テンプレートから作成」ボタンを表示する'
            description='PC・モバイル双方のレコード一覧ヘッダーに表示されます。'
            checked={indexEnabled}
            onCheckedChange={setIndexEnabled}
          />
          {indexEnabled && (
            <Stack gap='md'>
              <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
                <TextField
                  label='ボタン表示ラベル'
                  value={indexLabel}
                  onChange={(e) => setIndexLabel(e.target.value)}
                  placeholder='テンプレートから作成'
                  width='full'
                />
                <TextField
                  label='カテゴリ絞り込み（任意）'
                  value={indexCategoryFilter}
                  onChange={(e) => setIndexCategoryFilter(e.target.value)}
                  placeholder='空欄なら全カテゴリを表示'
                  helperText='管理アプリにカテゴリフィールドを設定している場合のみ有効です。'
                  width='full'
                />
              </div>
              <ScopeFieldsEditor
                fields={currentFields}
                targetScope={indexScope}
                onTargetScopeChange={setIndexScope}
                targetFieldCodes={indexTargetFields}
                onTargetFieldCodesChange={setIndexTargetFields}
                excludeFieldCodes={indexExcludeFields}
                onExcludeFieldCodesChange={setIndexExcludeFields}
                overwriteMode={indexOverwriteMode}
                onOverwriteModeChange={setIndexOverwriteMode}
              />
            </Stack>
          )}
        </Stack>
      </FormSection>

      <FormSection
        title={t('config.common.recordHeader.title')}
        description={t('config.common.recordHeader.description')}
      >
        <Stack gap='md'>
          <Stack gap='xs'>
            <SwitchRow
              label='新規作成画面ヘッダーに「テンプレート適用」ボタンを表示'
              checked={enableApplyCreate}
              onCheckedChange={setEnableApplyCreate}
            />
            <SwitchRow
              label='編集画面ヘッダーに「テンプレート適用」ボタンを表示'
              checked={enableApplyEdit}
              onCheckedChange={setEnableApplyEdit}
            />
            <SwitchRow
              label='新規作成画面ヘッダーに「テンプレート保存」ボタンを表示'
              checked={enableSaveCreate}
              onCheckedChange={setEnableSaveCreate}
            />
            <SwitchRow
              label='編集画面ヘッダーに「テンプレート保存」ボタンを表示'
              checked={enableSaveEdit}
              onCheckedChange={setEnableSaveEdit}
            />
            <SwitchRow
              label='詳細画面ヘッダーに「テンプレート保存」ボタンを表示'
              description='閲覧中の既存レコードの内容をそのままテンプレートとして保存できます。'
              checked={enableSaveDetail}
              onCheckedChange={setEnableSaveDetail}
            />
          </Stack>

          <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
            <TextField
              label='適用ボタンのラベル'
              value={applyLabel}
              onChange={(e) => setApplyLabel(e.target.value)}
              placeholder='テンプレート適用'
              width='full'
            />
            <TextField
              label='保存ボタンのラベル'
              value={saveLabel}
              onChange={(e) => setSaveLabel(e.target.value)}
              placeholder='テンプレート保存'
              width='full'
            />
          </div>

          <Suspense fallback={<Skeleton height='md' />}>
            <AutoApplyTemplateSelector />
          </Suspense>

          <ScopeFieldsEditor
            fields={currentFields}
            targetScope={headerScope}
            onTargetScopeChange={setHeaderScope}
            targetFieldCodes={headerTargetFields}
            onTargetFieldCodesChange={setHeaderTargetFields}
            excludeFieldCodes={headerExcludeFields}
            onExcludeFieldCodesChange={setHeaderExcludeFields}
            overwriteMode={headerOverwriteMode}
            onOverwriteModeChange={setHeaderOverwriteMode}
          />
        </Stack>
      </FormSection>

      <FormSection title={t('config.common.memo.title')}>
        <TextareaField
          label={t('config.common.memo.label')}
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          rows={3}
          width='full'
          placeholder='運用ルールや管理アプリの用途メモなどを記入できます。'
        />
      </FormSection>
    </Stack>
  );
};
