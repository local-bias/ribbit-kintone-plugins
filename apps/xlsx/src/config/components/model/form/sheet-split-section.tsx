import styled from '@emotion/styled';
import { JotaiFieldSelect } from '@konomi-app/kintone-utilities-jotai';
import {
  PluginFormDescription,
  PluginFormSection,
  PluginFormTitle,
} from '@konomi-app/kintone-utilities-react';
import {
  FormControl,
  FormControlLabel,
  FormLabel,
  MenuItem,
  Radio,
  RadioGroup,
  Switch,
  TextField,
} from '@mui/material';
import { appFormFieldsAtom, atom, currentAppIdAtom, useAtomValue, useSetAtom } from '@repo/jotai';
import { type FC, Suspense } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { GUEST_SPACE_ID } from '@/lib/global';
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

/* ---- サブコンポーネント ---------------------------------------------------- */

const SplitKeyFieldMissingNotice: FC = () => {
  const status = useAtomValue(splitKeyFieldStatusAtom);
  if (status.status !== 'missing') {
    return null;
  }
  return (
    <p className='split-warning-note'>
      設定されているフィールド（コード: {status.fieldCode}
      ）が見つからないか分割対象外のため、このまま出力すると1シートで出力されます。
    </p>
  );
};

const SplitKeyFieldSelect: FC = () => {
  const fieldCode = useAtomValue(sheetSplitFieldCodeAtom);
  const setFieldCode = useSetAtom(sheetSplitFieldCodeAtom);

  return (
    <div className='split-field-group'>
      <JotaiFieldSelect
        fieldPropertiesAtom={splittableFieldPropertiesAtom}
        fieldCode={fieldCode}
        onChange={setFieldCode}
        label='分割キーフィールド'
        placeholder='例: 担当者、部署、ステータス、日付など'
        fullWidth
        sx={{ width: '100%' }}
      />
      {!fieldCode ? (
        <p className='split-helper-note'>
          フィールドが未選択の場合は、通常通り1シートで出力されます。
        </p>
      ) : (
        <Suspense fallback={null}>
          <SplitKeyFieldMissingNotice />
        </Suspense>
      )}
    </div>
  );
};

const SplitDateUnitSelect: FC = () => {
  const status = useAtomValue(splitKeyFieldStatusAtom);
  const dateUnit = useAtomValue(sheetSplitDateUnitAtom);
  const setDateUnit = useSetAtom(sheetSplitDateUnitAtom);

  if (status.status !== 'found' || !isDateSplitFieldProperty(status.field)) {
    return null;
  }

  return (
    <TextField
      select
      label='日付の分割単位'
      value={dateUnit}
      onChange={(e) => setDateUnit(e.target.value as SheetSplitDateUnit)}
      helperText='日付・日時フィールドをどの粒度でシート分割するか選択します。'
      fullWidth
    >
      <MenuItem value='yearMonth'>年月別（YYYY-MM）</MenuItem>
      <MenuItem value='year'>年別（YYYY）</MenuItem>
      <MenuItem value='date'>日別（YYYY-MM-DD）</MenuItem>
    </TextField>
  );
};

const SplitMultiValueModeRadio: FC = () => {
  const status = useAtomValue(splitKeyFieldStatusAtom);
  const multiValueMode = useAtomValue(sheetSplitMultiValueModeAtom);
  const setMultiValueMode = useSetAtom(sheetSplitMultiValueModeAtom);

  if (status.status !== 'found' || !isMultiValueSplitFieldProperty(status.field)) {
    return null;
  }

  return (
    <FormControl component='fieldset'>
      <FormLabel component='legend' className='split-radio-legend'>
        複数値フィールドの分割方法
      </FormLabel>
      <RadioGroup
        value={multiValueMode}
        onChange={(_, value) => setMultiValueMode(value as SheetSplitMultiValueMode)}
        className='split-radio-group'
      >
        <FormControlLabel
          value='split'
          control={<Radio color='primary' size='small' />}
          label={
            <div className='split-radio-option'>
              <div className='split-radio-title'>値ごとに各シートへ振り分け（推奨）</div>
              <div className='split-radio-desc'>
                複数の値が選択されているレコードを、該当するすべてのシートに出力します。
              </div>
            </div>
          }
        />
        <FormControlLabel
          value='join'
          control={<Radio color='primary' size='small' />}
          label={
            <div className='split-radio-option'>
              <div className='split-radio-title'>値を結合して1つのシートにまとめる</div>
              <div className='split-radio-desc'>
                複数選択された値を「, 」で結合したシートに出力し、レコードを重複させません。
              </div>
            </div>
          }
        />
      </RadioGroup>
    </FormControl>
  );
};

const SplitSortOrderSelect: FC = () => {
  const sortOrder = useAtomValue(sheetSplitSortOrderAtom);
  const setSortOrder = useSetAtom(sheetSplitSortOrderAtom);

  return (
    <TextField
      select
      label='シートの並び順'
      value={sortOrder}
      onChange={(e) => setSortOrder(e.target.value as SheetSplitSortOrder)}
      helperText='昇順・降順を選択した場合、値が空のシートは末尾に配置されます。'
      fullWidth
    >
      <MenuItem value='asc'>昇順（五十音順・古い日付順）</MenuItem>
      <MenuItem value='desc'>降順（逆順・新しい日付順）</MenuItem>
      <MenuItem value='appearance'>レコードの出現順（一覧の並び順を維持）</MenuItem>
    </TextField>
  );
};

const SplitEmptyLabelInput: FC = () => {
  const emptyLabel = useAtomValue(sheetSplitEmptyLabelAtom);
  const setEmptyLabel = useSetAtom(sheetSplitEmptyLabelAtom);

  return (
    <TextField
      label='値が空（未入力）のときのシート名'
      placeholder='未設定'
      value={emptyLabel}
      onChange={(e) => setEmptyLabel(e.target.value)}
      helperText='分割キーフィールドが未入力のレコードをまとめるシート名です（空欄時は「未設定」）。'
      fullWidth
    />
  );
};

const SplitIncludeAllSheetSwitch: FC = () => {
  const includeAllSheet = useAtomValue(sheetSplitIncludeAllSheetAtom);
  const setIncludeAllSheet = useSetAtom(sheetSplitIncludeAllSheetAtom);

  return (
    <div>
      <FormControlLabel
        control={<Switch color='primary' checked={includeAllSheet} />}
        onChange={(_, checked) => setIncludeAllSheet(checked)}
        label='全レコードをまとめたシートを先頭に追加する'
      />
      {includeAllSheet && (
        <p className='split-helper-note'>
          先頭に追加される全件シートの名前には、下の「全件シート名テンプレート」が使用されます。
        </p>
      )}
    </div>
  );
};

/* ---- メインセクション ------------------------------------------------------ */

const SheetSplitSectionComponent: FC<{ className?: string }> = ({ className }) => {
  const enabled = useAtomValue(sheetSplitEnabledAtom);
  const setEnabled = useSetAtom(sheetSplitEnabledAtom);

  return (
    <PluginFormSection className={className}>
      <PluginFormTitle>シート自動分割</PluginFormTitle>
      <PluginFormDescription last>
        指定したフィールドの値ごとにシートを分けて1つのExcelファイルに出力します。「担当者別」「部署別」「ステータス別」「年月別」などの出力に利用できます。
      </PluginFormDescription>
      <FormControlLabel
        control={<Switch color='primary' checked={enabled} />}
        onChange={(_, checked) => setEnabled(checked)}
        label='特定フィールドの値ごとにシートを自動分割する'
      />
      {enabled && (
        <div className='split-options'>
          <SplitKeyFieldSelect />
          <Suspense fallback={null}>
            <SplitDateUnitSelect />
            <SplitMultiValueModeRadio />
          </Suspense>
          <SplitSortOrderSelect />
          <SplitEmptyLabelInput />
          <SplitIncludeAllSheetSwitch />
        </div>
      )}
    </PluginFormSection>
  );
};

export const SheetSplitSection = styled(SheetSplitSectionComponent)`
  .split-options {
    margin-top: 16px;
    max-width: 480px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .split-field-group {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .split-helper-note {
    margin: 4px 0 0;
    font-size: 12px;
    color: #6b7280;
    line-height: 1.5;
  }
  .split-warning-note {
    margin: 4px 0 0;
    font-size: 12px;
    color: #b45309;
    line-height: 1.5;
  }
  .split-radio-legend {
    font-size: 13px;
    margin-bottom: 4px;
  }
  .split-radio-group {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .split-radio-option {
    padding: 2px 0;
  }
  .split-radio-title {
    font-size: 14px;
    font-weight: 500;
  }
  .split-radio-desc {
    font-size: 12px;
    color: #6b7280;
    margin-top: 2px;
  }
`;
