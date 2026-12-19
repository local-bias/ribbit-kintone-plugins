import {
  Alert,
  FieldCombobox,
  FormSection,
  Radio,
  RadioGroup,
  SelectField,
  Skeleton,
  Stack,
  SwitchRow,
  TextField,
} from '@repo/design-system';
import { appFormFieldsAtom, currentAppIdAtom } from '@repo/jotai';
import { atom, useAtom, useAtomValue } from 'jotai';
import { type FC, Suspense } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { GUEST_SPACE_ID, LANGUAGE } from '@/lib/global';
import {
  isDateSplitFieldProperty,
  isMultiValueSplitFieldProperty,
  isSplittableFieldProperty,
} from '@/lib/sheet-split';
import type {
  SheetSplitDateUnit,
  SheetSplitMultiValueMode,
  SheetSplitSortOrder,
} from '@/schema/plugin-config';

/* ---- Atoms ---------------------------------------------------------------- */

const sheetSplitEnabledAtom = getConditionPropertyAtom('sheetSplitEnabled');
const sheetSplitFieldCodeAtom = getConditionPropertyAtom('sheetSplitFieldCode');
const sheetSplitDateUnitAtom = getConditionPropertyAtom('sheetSplitDateUnit');
const sheetSplitMultiValueModeAtom = getConditionPropertyAtom('sheetSplitMultiValueMode');
const sheetSplitSortOrderAtom = getConditionPropertyAtom('sheetSplitSortOrder');
const sheetSplitEmptyLabelAtom = getConditionPropertyAtom('sheetSplitEmptyLabel');
const sheetSplitIncludeAllSheetAtom = getConditionPropertyAtom('sheetSplitIncludeAllSheet');

const splittableFieldPropertiesAtom = atom(async (get) => {
  const currentAppId = get(currentAppIdAtom);
  const fields = await get(appFormFieldsAtom({ app: currentAppId, guestSpaceId: GUEST_SPACE_ID }));
  return fields.filter(isSplittableFieldProperty);
});

const splitKeyFieldStatusAtom = atom(async (get) => {
  const fieldCode = get(sheetSplitFieldCodeAtom);
  if (!fieldCode) {
    return { status: 'empty' as const };
  }
  try {
    const fields = await get(splittableFieldPropertiesAtom);
    const field = fields.find((item) => item.code === fieldCode) ?? null;
    return field ? { status: 'found' as const, field } : { status: 'missing' as const, fieldCode };
  } catch {
    return { status: 'error' as const };
  }
});

const DATE_UNIT_OPTIONS = [
  { value: 'yearMonth', label: '年月別（YYYY-MM）' },
  { value: 'year', label: '年別（YYYY）' },
  { value: 'date', label: '日別（YYYY-MM-DD）' },
];

const SORT_ORDER_OPTIONS = [
  { value: 'asc', label: '昇順（五十音順・古い日付順）' },
  { value: 'desc', label: '降順（逆順・新しい日付順）' },
  { value: 'appearance', label: 'レコードの出現順（一覧の並び順を維持）' },
];

/* ---- サブコンポーネント ---------------------------------------------------- */

const SplitKeyFieldMissingNotice: FC = () => {
  const status = useAtomValue(splitKeyFieldStatusAtom);
  if (status.status !== 'missing') {
    return null;
  }
  return (
    <Alert tone='warning'>
      設定されているフィールド（コード: {status.fieldCode}
      ）が見つからないか分割対象外のため、このまま出力すると1シートで出力されます。
    </Alert>
  );
};

const SplitKeyFieldSelect: FC = () => {
  const fields = useAtomValue(splittableFieldPropertiesAtom);
  const [fieldCode, setFieldCode] = useAtom(sheetSplitFieldCodeAtom);

  return (
    <Stack gap='xs'>
      <FieldCombobox
        fields={fields}
        value={fieldCode}
        lang={LANGUAGE === 'en' ? 'en' : 'ja'}
        label='分割キーフィールド'
        placeholder='例: 担当者、部署、ステータス、日付など'
        width='full'
        onChange={setFieldCode}
      />
      {!fieldCode ? (
        <p className='m-0 text-xs leading-5 text-fg-muted'>
          フィールドが未選択の場合は、通常通り1シートで出力されます。
        </p>
      ) : (
        <Suspense fallback={null}>
          <SplitKeyFieldMissingNotice />
        </Suspense>
      )}
    </Stack>
  );
};

const SplitDateUnitSelect: FC = () => {
  const status = useAtomValue(splitKeyFieldStatusAtom);
  const [dateUnit, setDateUnit] = useAtom(sheetSplitDateUnitAtom);

  if (status.status !== 'found' || !isDateSplitFieldProperty(status.field)) {
    return null;
  }

  return (
    <SelectField
      label='日付の分割単位'
      options={DATE_UNIT_OPTIONS}
      value={dateUnit}
      width='full'
      helperText='日付・日時フィールドをどの粒度でシート分割するか選択します。'
      onChange={(e) => setDateUnit(e.target.value as SheetSplitDateUnit)}
    />
  );
};

const SplitMultiValueModeRadio: FC = () => {
  const status = useAtomValue(splitKeyFieldStatusAtom);
  const [multiValueMode, setMultiValueMode] = useAtom(sheetSplitMultiValueModeAtom);

  if (status.status !== 'found' || !isMultiValueSplitFieldProperty(status.field)) {
    return null;
  }

  return (
    <Stack gap='xs'>
      <span className='text-sm font-medium text-fg'>複数値フィールドの分割方法</span>
      <RadioGroup
        value={multiValueMode}
        aria-label='複数値フィールドの分割方法'
        onValueChange={(value) => setMultiValueMode(value as SheetSplitMultiValueMode)}
      >
        <Radio
          value='split'
          label='値ごとに各シートへ振り分け（推奨）'
          description='複数の値が選択されているレコードを、該当するすべてのシートに出力します。'
        />
        <Radio
          value='join'
          label='値を結合して1つのシートにまとめる'
          description='複数選択された値を「, 」で結合したシートに出力し、レコードを重複させません。'
        />
      </RadioGroup>
    </Stack>
  );
};

const SplitSortOrderSelect: FC = () => {
  const [sortOrder, setSortOrder] = useAtom(sheetSplitSortOrderAtom);

  return (
    <SelectField
      label='シートの並び順'
      options={SORT_ORDER_OPTIONS}
      value={sortOrder}
      width='full'
      helperText='昇順・降順を選択した場合、値が空のシートは末尾に配置されます。'
      onChange={(e) => setSortOrder(e.target.value as SheetSplitSortOrder)}
    />
  );
};

const SplitEmptyLabelInput: FC = () => {
  const [emptyLabel, setEmptyLabel] = useAtom(sheetSplitEmptyLabelAtom);

  return (
    <TextField
      label='値が空（未入力）のときのシート名'
      placeholder='未設定'
      value={emptyLabel}
      width='full'
      helperText='分割キーフィールドが未入力のレコードをまとめるシート名です（空欄時は「未設定」）。'
      onChange={(e) => setEmptyLabel(e.target.value)}
    />
  );
};

const SplitIncludeAllSheetSwitch: FC = () => {
  const [includeAllSheet, setIncludeAllSheet] = useAtom(sheetSplitIncludeAllSheetAtom);

  return (
    <Stack gap='xs'>
      <SwitchRow
        checked={includeAllSheet}
        label='全レコードをまとめたシートを先頭に追加する'
        description={
          includeAllSheet
            ? '先頭に追加される全件シートの名前には、下の「全件シート名テンプレート」が使用されます。'
            : undefined
        }
        onCheckedChange={setIncludeAllSheet}
      />
    </Stack>
  );
};

/* ---- メインセクション ------------------------------------------------------ */

export const SheetSplitSection: FC = () => {
  const [enabled, setEnabled] = useAtom(sheetSplitEnabledAtom);

  return (
    <FormSection
      title='シート自動分割'
      description='指定したフィールドの値ごとにシートを分けて1つのExcelファイルに出力します。「担当者別」「部署別」「ステータス別」「年月別」などの出力に利用できます。'
    >
      <Stack gap='md'>
        <SwitchRow
          checked={enabled}
          label='特定フィールドの値ごとにシートを自動分割する'
          onCheckedChange={setEnabled}
        />
        {enabled && (
          <div className='max-w-lg'>
            <Stack gap='md'>
              <Suspense fallback={<Skeleton width='full' height='input' />}>
                <SplitKeyFieldSelect />
              </Suspense>
              <Suspense fallback={null}>
                <SplitDateUnitSelect />
                <SplitMultiValueModeRadio />
              </Suspense>
              <SplitSortOrderSelect />
              <SplitEmptyLabelInput />
              <SplitIncludeAllSheetSwitch />
            </Stack>
          </div>
        )}
      </Stack>
    </FormSection>
  );
};
