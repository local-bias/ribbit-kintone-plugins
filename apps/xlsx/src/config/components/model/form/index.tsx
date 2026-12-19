import {
  FieldCombobox,
  FormSection,
  IconButton,
  MultiViewCombobox,
  Skeleton,
  SortableList,
  Stack,
  SwitchRow,
  TextField,
  Tooltip,
} from '@repo/design-system';
import { appFormFieldsAtom, appViewsAtom, currentAppIdAtom } from '@repo/jotai';
import { useAtom, useAtomValue } from 'jotai';
import { Plus, Trash2 } from 'lucide-react';
import { nanoid } from 'nanoid';
import { type FC, Suspense } from 'react';
import { getConditionPropertyAtom, isConditionIdUnselectedAtom } from '@/config/states/plugin';
import { GUEST_SPACE_ID, LANGUAGE } from '@/lib/global';
import CommonSettings from './common';
import { SheetSplitSection } from './sheet-split-section';

/* ---- Atoms ---------------------------------------------------------------- */

const labelAtom = getConditionPropertyAtom('label');
const allRecordsAtom = getConditionPropertyAtom('allRecords');
const allFieldsAtom = getConditionPropertyAtom('allFields');
const unionAtom = getConditionPropertyAtom('union');
const dateAsExcelAtom = getConditionPropertyAtom('dateAsExcel');
const fileNameTemplateAtom = getConditionPropertyAtom('fileNameTemplate');
const sheetNameAtom = getConditionPropertyAtom('sheetName');
const targetViewsEnabledAtom = getConditionPropertyAtom('targetViewsEnabled');
const targetViewsAtom = getConditionPropertyAtom('targetViews');
const targetFieldsEnabledAtom = getConditionPropertyAtom('targetFieldsEnabled');
const targetFieldsAtom = getConditionPropertyAtom('targetFields');
const sheetSplitEnabledAtom = getConditionPropertyAtom('sheetSplitEnabled');
const sheetSplitIncludeAllSheetAtom = getConditionPropertyAtom('sheetSplitIncludeAllSheet');

/* ---- プリセット名セクション ------------------------------------------------ */

const PresetLabelSection: FC = () => {
  const [label, setLabel] = useAtom(labelAtom);

  return (
    <FormSection
      title='プリセット名（ボタン表示名）'
      description='一覧画面のドロップダウンメニューやボタンに表示される名称を設定します。未入力の場合、複数表示時はファイル名テンプレートなどが自動表示され、1件のみ表示時はアイコンのみのコンパクトボタンになります。'
    >
      <div className='max-w-lg'>
        <TextField
          label='プリセット名'
          placeholder='例: 経理提出用'
          value={label}
          width='full'
          onChange={(e) => setLabel(e.target.value)}
        />
      </div>
    </FormSection>
  );
};

/* ---- targetViews セクション ------------------------------------------------ */

const TargetViewsContent: FC = () => {
  const currentAppId = useAtomValue(currentAppIdAtom);
  const views = useAtomValue(appViewsAtom({ app: currentAppId, guestSpaceId: GUEST_SPACE_ID }));
  const [targetViews, setTargetViews] = useAtom(targetViewsAtom);

  return (
    <div className='max-w-lg'>
      <MultiViewCombobox
        views={views}
        values={targetViews}
        lang={LANGUAGE === 'en' ? 'en' : 'ja'}
        label='対象一覧'
        placeholder='一覧を選択してください'
        width='full'
        onChange={(viewIds) => setTargetViews(viewIds)}
      />
    </div>
  );
};

const TargetViewsSection: FC = () => {
  const [targetViewsEnabled, setTargetViewsEnabled] = useAtom(targetViewsEnabledAtom);

  return (
    <FormSection
      title='表示する一覧の制限'
      description='有効にすると、指定した一覧でのみExcelダウンロードボタンが表示されます。'
    >
      <Stack gap='sm'>
        <SwitchRow
          checked={targetViewsEnabled}
          label='表示する一覧を制限する'
          onCheckedChange={setTargetViewsEnabled}
        />
        {targetViewsEnabled && (
          <Suspense fallback={<Skeleton width='lg' height='input' />}>
            <TargetViewsContent />
          </Suspense>
        )}
      </Stack>
    </FormSection>
  );
};

/* ---- targetFields セクション ----------------------------------------------- */

const TargetFieldsContent: FC = () => {
  const currentAppId = useAtomValue(currentAppIdAtom);
  const fields = useAtomValue(
    appFormFieldsAtom({ app: currentAppId, guestSpaceId: GUEST_SPACE_ID })
  );
  const [targetFields, setTargetFields] = useAtom(targetFieldsAtom);

  const handleChange = (index: number, fieldCode: string) => {
    setTargetFields(targetFields.map((f, i) => (i === index ? { ...f, fieldCode } : f)));
  };

  const handleAdd = (index: number) => {
    const next = [...targetFields];
    next.splice(index + 1, 0, { id: nanoid(), fieldCode: '' });
    setTargetFields(next);
  };

  const handleDelete = (index: number) => {
    setTargetFields(targetFields.filter((_, i) => i !== index));
  };

  return (
    <SortableList
      items={targetFields}
      onReorder={setTargetFields}
      gap='sm'
      renderItem={({ item, index, dragHandle }) => (
        <div className='flex items-center gap-2'>
          {dragHandle}
          <FieldCombobox
            fields={fields}
            label='フィールド'
            value={item.fieldCode}
            lang={LANGUAGE === 'en' ? 'en' : 'ja'}
            width='md'
            onChange={(code) => handleChange(index, code)}
          />
          <Tooltip content='フィールドを追加'>
            <IconButton size='sm' aria-label='フィールドを追加' onClick={() => handleAdd(index)}>
              <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
            </IconButton>
          </Tooltip>
          {targetFields.length > 1 && (
            <Tooltip content='フィールドを削除'>
              <IconButton
                size='sm'
                tone='destructive'
                aria-label='フィールドを削除'
                onClick={() => handleDelete(index)}
              >
                <Trash2 className='size-4' strokeWidth={1.75} aria-hidden='true' />
              </IconButton>
            </Tooltip>
          )}
        </div>
      )}
    />
  );
};

const TargetFieldsSection: FC = () => {
  const [allFields, setAllFields] = useAtom(allFieldsAtom);
  const [targetFieldsEnabled, setTargetFieldsEnabled] = useAtom(targetFieldsEnabledAtom);
  const [targetFields, setTargetFields] = useAtom(targetFieldsAtom);

  const handleTargetFieldsEnabledChange = (checked: boolean) => {
    setTargetFieldsEnabled(checked);
    if (checked && targetFields.length === 0) {
      setTargetFields([{ id: nanoid(), fieldCode: '' }]);
    }
  };

  return (
    <FormSection
      title='出力フィールド設定'
      description='出力するフィールドの範囲を設定します。どちらも無効の場合は、表示中の一覧の表示項目・表示順に準拠します（「(すべて)」一覧の場合は順不同になります）。「全てのフィールドをダウンロードする」を有効にすると、個別設定は無効になります。'
    >
      <Stack gap='sm'>
        <SwitchRow
          checked={allFields}
          label='一覧の表示フィールドに関わらず、全てのフィールドをダウンロードする'
          onCheckedChange={setAllFields}
        />
        <SwitchRow
          checked={targetFieldsEnabled}
          disabled={allFields}
          label='出力するフィールドを個別に設定する'
          onCheckedChange={handleTargetFieldsEnabledChange}
        />
        {targetFieldsEnabled && !allFields && (
          <div className='pt-1'>
            <Suspense fallback={<Skeleton width='lg' height='input' />}>
              <TargetFieldsContent />
            </Suspense>
          </div>
        )}
      </Stack>
    </FormSection>
  );
};

/* ---- シート名テンプレート入力 ---------------------------------------------- */

const SheetNameTemplateField: FC = () => {
  const [sheetName, setSheetName] = useAtom(sheetNameAtom);
  const sheetSplitEnabled = useAtomValue(sheetSplitEnabledAtom);
  const sheetSplitIncludeAllSheet = useAtomValue(sheetSplitIncludeAllSheetAtom);

  const isDisabled = sheetSplitEnabled && !sheetSplitIncludeAllSheet;
  const label =
    sheetSplitEnabled && sheetSplitIncludeAllSheet
      ? '全件シート名テンプレート'
      : 'シート名テンプレート';
  const helperText = isDisabled
    ? 'シート自動分割が有効なため、各シートには分割キーの値が使用されます（「全レコードをまとめたシートを先頭に追加する」を有効にすると、そのシート名に利用されます）。'
    : sheetSplitEnabled && sheetSplitIncludeAllSheet
      ? '先頭に追加される全件シートの名前です。最大31文字。\\ / : * ? [ ] は自動的に _ に置換されます。例: 全件'
      : '最大31文字。\\ / : * ? [ ] は自動的に _ に置換されます。例: {appName}';

  return (
    <TextField
      label={label}
      value={sheetName}
      onChange={(e) => setSheetName(e.target.value)}
      helperText={helperText}
      disabled={isDisabled}
      width='full'
    />
  );
};

/* ---- メインフォーム --------------------------------------------------------- */

const FormContent: FC = () => {
  const [allRecords, setAllRecords] = useAtom(allRecordsAtom);
  const [union, setUnion] = useAtom(unionAtom);
  const [dateAsExcel, setDateAsExcel] = useAtom(dateAsExcelAtom);
  const [fileNameTemplate, setFileNameTemplate] = useAtom(fileNameTemplateAtom);

  return (
    <div className='p-4 sm:p-6'>
      <Stack gap='none'>
        <PresetLabelSection />
        <TargetViewsSection />
        <FormSection title='出力オプション'>
          <Stack gap='xs'>
            <SwitchRow
              checked={allRecords}
              label='一覧の表示件数に関わらず、検索条件に当てはまる全てのレコードをダウンロードする'
              onCheckedChange={setAllRecords}
            />
            <SwitchRow
              checked={union}
              label='サブテーブルでないフィールドの行を結合する'
              onCheckedChange={setUnion}
            />
            <SwitchRow
              checked={dateAsExcel}
              label='日付・日時・時刻フィールドをExcel日付形式で出力する (日付の並び替えや計算が可能になります)'
              onCheckedChange={setDateAsExcel}
            />
          </Stack>
        </FormSection>
        <TargetFieldsSection />
        <SheetSplitSection />
        <FormSection
          title='ファイル名・シート名設定'
          description={
            <>
              テンプレートで使用できる変数は以下の通りです。
              <ul className='mt-1.5 list-disc pl-5'>
                <li>
                  <code>{'{appName}'}</code> - アプリ名
                </li>
                <li>
                  <code>{'{date}'}</code> - 日付 (YYYY-MM-DD)
                </li>
                <li>
                  <code>{'{time}'}</code> - 時刻 (HH-mm)
                </li>
                <li>
                  <code>{'{appId}'}</code> - アプリID
                </li>
              </ul>
            </>
          }
        >
          <div className='max-w-lg'>
            <Stack gap='md'>
              <TextField
                label='ファイル名テンプレート'
                value={fileNameTemplate}
                onChange={(e) => setFileNameTemplate(e.target.value)}
                helperText='例: {appName}_{date}'
                width='full'
              />
              <SheetNameTemplateField />
            </Stack>
          </div>
        </FormSection>
      </Stack>
    </div>
  );
};

const PluginForm: FC = () => {
  const commonSettingsShown = useAtomValue(isConditionIdUnselectedAtom);
  return commonSettingsShown ? <CommonSettings /> : <FormContent />;
};

export default PluginForm;
