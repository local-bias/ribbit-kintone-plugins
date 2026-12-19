import { isGuestSpace } from '@konomi-app/kintone-utilities';
import {
  Alert,
  AppCombobox,
  Card,
  FieldCombobox,
  FieldConditionInput,
  FormSection,
  IconButton,
  MultiFieldCombobox,
  NumberField,
  SelectField,
  Skeleton,
  SpaceCombobox,
  Stack,
  SwitchRow,
  TextField,
  Tooltip,
} from '@repo/design-system';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { Link2, Plus, Trash2 } from 'lucide-react';
import { type ReactNode, Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import {
  currentAppDynamicQueryFieldsAtom,
  currentAppSpaceFieldsAtom,
  isRelatedAppMatchingFieldInSubtableAtom,
  kintoneAppsAtom,
  type RelatedAppQueryField,
  relatedAppDynamicQueryFieldsAtom,
  relatedAppFilterableFieldsAtom,
  relatedAppSelectableFieldsAtom,
  relatedAppSortableFieldsAtom,
  relatedAppSubtableFieldsAtom,
  selectedSubtableFieldsAtom,
} from '@/config/states/kintone';
import {
  aggregationDecimalDigitsAtom,
  aggregationRoundingModeAtom,
  enableCsvExportAtom,
  filterSubtableRowsByMatchingFieldAtom,
  handleRelatedAppChangeAtom,
  handleRelatedSubtableChangeAtom,
  isConditionIdUnselectedAtom,
  mergeRelatedRecordFieldsAtom,
  recordsPerPageAtom,
  relatedAppIdAtom,
  relatedFilterConditionsAtom,
  relatedQueryConditionsAtom,
  relatedRecordFieldCodesAtom,
  relatedSubtableCodeAtom,
  showFieldAggregationsAtom,
  sortFieldCodeAtom,
  sortOrderAtom,
  subtableFieldCodesAtom,
  targetSpaceIdAtom,
} from '@/config/states/plugin';
import { isDev } from '@/lib/global';
import { getNewRelatedQueryCondition } from '@/lib/plugin';
import {
  getFallbackRelatedQueryConditionType,
  getRelatedQueryConditionTypesForField,
  isRelatedQueryConditionTypeAllowedForField,
  RELATED_QUERY_CONDITION_LABELS,
} from '@/lib/related-query-condition';
import {
  AggregationRoundingModeSchema,
  type FieldConditionValue,
  MAX_AGGREGATION_DECIMAL_DIGITS,
  MAX_RECORDS_PER_PAGE,
  MIN_AGGREGATION_DECIMAL_DIGITS,
  MIN_RECORDS_PER_PAGE,
  type RelatedQueryCondition,
  RelatedQueryConditionTypeSchema,
  SortOrderSchema,
} from '@/schema/plugin-config';
import CommonSettings from './common';
import DeleteButton from './condition-delete-button';

function LoadingField({ width = 'lg' }: { width?: 'sm' | 'md' | 'lg' | 'full' } = {}) {
  return <Skeleton width={width} height='input' />;
}

function FormError({ label, error }: { label: string; error: unknown }) {
  const message = error instanceof Error ? error.message : String(error);
  return (
    <TextField
      label={label}
      value=''
      readOnly
      width='lg'
      error={`情報の取得に失敗しました: ${message}`}
    />
  );
}

const parseRelatedQueryConditionType = (value: unknown) => {
  const parsed = RelatedQueryConditionTypeSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
};

const parseAggregationRoundingMode = (value: unknown) => {
  const parsed = AggregationRoundingModeSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
};

const parseSortOrder = (value: unknown) => {
  const parsed = SortOrderSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
};

function TargetSpaceSelectComponent() {
  const spaces = useAtomValue(currentAppSpaceFieldsAtom);
  const [targetSpaceId, setTargetSpaceId] = useAtom(targetSpaceIdAtom);
  const spaceIds = spaces.map((field) => field.elementId);

  return (
    <SpaceCombobox
      spaceIds={spaceIds}
      value={targetSpaceId}
      onChange={setTargetSpaceId}
      label='表示スペース'
      placeholder='スペースフィールドを検索'
      width='lg'
      labels={{ noOptions: 'スペースフィールドが見つかりません' }}
    />
  );
}

function TargetSpaceSelect() {
  return (
    <ErrorBoundary
      FallbackComponent={({ error }) => <FormError label='表示スペース' error={error} />}
    >
      <Suspense fallback={<LoadingField />}>
        <TargetSpaceSelectComponent />
      </Suspense>
    </ErrorBoundary>
  );
}

function RelatedAppSelectComponent() {
  const relatedAppId = useAtomValue(relatedAppIdAtom);
  const apps = useAtomValue(kintoneAppsAtom);
  const onChange = useSetAtom(handleRelatedAppChangeAtom);

  const handleChange = async (appId: string) => {
    const app = apps.find((candidate) => candidate.appId === appId);
    let isGuestSpaceApp = false;
    try {
      isGuestSpaceApp = app?.spaceId ? await isGuestSpace(appId) : false;
    } catch (error) {
      if (isDev) {
        console.warn('Failed to detect related app guest space:', error);
      }
    }
    onChange({
      relatedAppId: appId,
      relatedAppGuestSpaceId: isGuestSpaceApp ? (app?.spaceId ?? '') : '',
    });
  };

  return (
    <AppCombobox
      apps={apps}
      value={relatedAppId}
      onChange={(appId) => {
        void handleChange(appId);
      }}
      label='関連先アプリ'
      placeholder='アプリ名またはIDで検索'
      width='lg'
    />
  );
}

function RelatedAppSelect() {
  return (
    <ErrorBoundary
      FallbackComponent={({ error }) => <FormError label='関連先アプリ' error={error} />}
    >
      <Suspense fallback={<LoadingField />}>
        <RelatedAppSelectComponent />
      </Suspense>
    </ErrorBoundary>
  );
}

const findQueryField = <T extends { code: string }>(fields: T[], fieldCode: string) => {
  return fields.find((field) => field.code === fieldCode) ?? null;
};

const normalizeRelatedQueryCondition = (
  condition: RelatedQueryCondition,
  relatedField?: RelatedAppQueryField | null
): RelatedQueryCondition => {
  if (
    isRelatedQueryConditionTypeAllowedForField(condition.type, relatedField, {
      isInSubtable: !!relatedField?.subtableCode,
    })
  ) {
    return condition;
  }
  return {
    ...condition,
    type: getFallbackRelatedQueryConditionType(relatedField, {
      isInSubtable: !!relatedField?.subtableCode,
    }),
  };
};

function RelatedQueryConditionsFormComponent() {
  const relatedAppId = useAtomValue(relatedAppIdAtom);
  const [conditions, setConditions] = useAtom(relatedQueryConditionsAtom);
  const currentFields = useAtomValue(currentAppDynamicQueryFieldsAtom);
  const relatedFields = useAtomValue(relatedAppDynamicQueryFieldsAtom);

  const hasSubtableCondition = conditions.some(
    (condition) => !!findQueryField(relatedFields, condition.relatedAppFieldCode)?.subtableCode
  );
  const duplicatedRelatedFieldCodes = Array.from(
    new Set(
      conditions
        .map((condition) => condition.relatedAppFieldCode)
        .filter(
          (fieldCode, index, fieldCodes) => !!fieldCode && fieldCodes.indexOf(fieldCode) !== index
        )
    )
  );

  const addConditionAt = (index: number) => {
    const next = [...conditions];
    next.splice(index, 0, getNewRelatedQueryCondition());
    setConditions(next);
  };

  const deleteConditionAt = (index: number) => {
    setConditions(conditions.filter((_, i) => i !== index));
  };

  const updateCondition = (index: number, condition: RelatedQueryCondition) => {
    const relatedField = findQueryField(relatedFields, condition.relatedAppFieldCode);
    const normalized = normalizeRelatedQueryCondition(condition, relatedField);
    setConditions(conditions.map((item, i) => (i === index ? normalized : item)));
  };

  if (!conditions.length) {
    return (
      <div>
        <Tooltip content='取得条件を追加する' placement='top'>
          <IconButton size='sm' aria-label='取得条件を追加' onClick={() => addConditionAt(0)}>
            <Plus className='size-4' aria-hidden='true' />
          </IconButton>
        </Tooltip>
      </div>
    );
  }

  return (
    <Stack gap='sm'>
      {conditions.map((condition, index) => {
        const relatedField = findQueryField(relatedFields, condition.relatedAppFieldCode);
        const conditionTypes = getRelatedQueryConditionTypesForField(relatedField, {
          isInSubtable: !!relatedField?.subtableCode,
        });
        const selectedType = isRelatedQueryConditionTypeAllowedForField(
          condition.type,
          relatedField,
          { isInSubtable: !!relatedField?.subtableCode }
        )
          ? condition.type
          : getFallbackRelatedQueryConditionType(relatedField, {
              isInSubtable: !!relatedField?.subtableCode,
            });

        return (
          <Card key={condition.id} padding='sm' subtle>
            <div className='flex flex-wrap items-center gap-3'>
              <div className='min-w-0 flex-1'>
                <FieldCombobox
                  fields={currentFields}
                  value={condition.currentAppFieldCode}
                  onChange={(currentAppFieldCode) =>
                    updateCondition(index, { ...condition, currentAppFieldCode })
                  }
                  label='このアプリの値'
                  placeholder='フィールド名またはコードで検索'
                  width='full'
                />
              </div>
              <SelectField
                label='比較方法'
                value={selectedType}
                width='sm'
                onChange={(event) => {
                  const nextType = parseRelatedQueryConditionType(event.target.value);
                  if (nextType) {
                    updateCondition(index, { ...condition, type: nextType });
                  }
                }}
                options={conditionTypes.map((type) => ({
                  value: type,
                  label: RELATED_QUERY_CONDITION_LABELS[type],
                }))}
              />
              <Link2 className='size-4 shrink-0 text-fg-muted' aria-hidden='true' />
              <div className='min-w-0 flex-1'>
                <FieldCombobox
                  fields={relatedFields}
                  value={condition.relatedAppFieldCode}
                  onChange={(relatedAppFieldCode) => {
                    const nextRelatedField = findQueryField(relatedFields, relatedAppFieldCode);
                    updateCondition(
                      index,
                      normalizeRelatedQueryCondition(
                        { ...condition, relatedAppFieldCode },
                        nextRelatedField
                      )
                    );
                  }}
                  label='関連先アプリの検索フィールド'
                  placeholder={
                    relatedAppId ? 'フィールド名またはコードで検索' : '先に関連先アプリを選択'
                  }
                  disabled={!relatedAppId}
                  width='full'
                />
              </div>
              <div className='flex shrink-0 items-center gap-1'>
                <Tooltip content='取得条件を追加する' placement='top'>
                  <IconButton
                    size='sm'
                    aria-label='取得条件を追加する'
                    onClick={() => addConditionAt(index + 1)}
                  >
                    <Plus className='size-4' aria-hidden='true' />
                  </IconButton>
                </Tooltip>
                {conditions.length > 1 && (
                  <Tooltip content='この取得条件を削除する' placement='top'>
                    <IconButton
                      size='sm'
                      tone='destructive'
                      aria-label='この取得条件を削除する'
                      onClick={() => deleteConditionAt(index)}
                    >
                      <Trash2 className='size-4' aria-hidden='true' />
                    </IconButton>
                  </Tooltip>
                )}
              </div>
            </div>
          </Card>
        );
      })}
      {hasSubtableCondition && (
        <Alert tone='info'>
          関連先アプリのサブテーブル内フィールドは、Kintoneクエリの制約に合わせて一致または不一致で検索します。
        </Alert>
      )}
      {duplicatedRelatedFieldCodes.length > 0 && (
        <Alert tone='warning'>
          同じ関連先フィールドに複数の取得条件が設定されています。条件はすべてANDで結合されます。
        </Alert>
      )}
    </Stack>
  );
}

function RelatedQueryConditionsForm() {
  return (
    <ErrorBoundary
      FallbackComponent={({ error }) => <FormError label='関連レコードの取得条件' error={error} />}
    >
      <Suspense fallback={<LoadingField width='full' />}>
        <RelatedQueryConditionsFormComponent />
      </Suspense>
    </ErrorBoundary>
  );
}

const getNewRelatedFilterCondition = (): FieldConditionValue => ({
  fieldCode: '',
  conditionType: 'always',
});

function RelatedFilterConditionsFormComponent() {
  const relatedAppId = useAtomValue(relatedAppIdAtom);
  const [conditions, setConditions] = useAtom(relatedFilterConditionsAtom);
  const fields = useAtomValue(relatedAppFilterableFieldsAtom);

  const addConditionAt = (index: number) => {
    const next = [...conditions];
    next.splice(index, 0, getNewRelatedFilterCondition());
    setConditions(next);
  };

  const updateCondition = (index: number, newCondition: FieldConditionValue) => {
    setConditions(conditions.map((item, i) => (i === index ? newCondition : item)));
  };

  const deleteConditionAt = (index: number) => {
    setConditions(conditions.filter((_, i) => i !== index));
  };

  if (!conditions.length) {
    return (
      <div>
        <Tooltip content='絞り込み条件を追加する' placement='top'>
          <span className='inline-flex'>
            <IconButton
              size='sm'
              disabled={!relatedAppId}
              aria-label='絞り込み条件を追加'
              onClick={() => addConditionAt(0)}
            >
              <Plus className='size-4' aria-hidden='true' />
            </IconButton>
          </span>
        </Tooltip>
      </div>
    );
  }

  return (
    <Stack gap='sm'>
      {conditions.map((condition, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: 既存スキーマのFieldConditionValue配列にIDがないため
        <Card key={index} padding='sm' subtle>
          <div className='flex flex-wrap items-start gap-3'>
            <div className='min-w-0 flex-1'>
              <FieldConditionInput
                fields={fields}
                value={condition}
                onChange={(newCondition) => updateCondition(index, newCondition)}
                lang='ja'
              />
            </div>
            <div className='flex shrink-0 items-center gap-1 pt-1'>
              <Tooltip content='絞り込み条件を追加する' placement='top'>
                <IconButton
                  size='sm'
                  aria-label='絞り込み条件を追加する'
                  onClick={() => addConditionAt(index + 1)}
                >
                  <Plus className='size-4' aria-hidden='true' />
                </IconButton>
              </Tooltip>
              <Tooltip content='この絞り込み条件を削除する' placement='top'>
                <IconButton
                  size='sm'
                  tone='destructive'
                  aria-label='この絞り込み条件を削除する'
                  onClick={() => deleteConditionAt(index)}
                >
                  <Trash2 className='size-4' aria-hidden='true' />
                </IconButton>
              </Tooltip>
            </div>
          </div>
        </Card>
      ))}
    </Stack>
  );
}

function RelatedFilterConditionsForm() {
  return (
    <ErrorBoundary
      FallbackComponent={({ error }) => (
        <FormError label='関連レコードの絞り込み条件' error={error} />
      )}
    >
      <Suspense fallback={<LoadingField width='full' />}>
        <RelatedFilterConditionsFormComponent />
      </Suspense>
    </ErrorBoundary>
  );
}

function MergeRelatedRecordFieldsSwitch() {
  const [checked, setChecked] = useAtom(mergeRelatedRecordFieldsAtom);

  return (
    <SwitchRow
      checked={checked}
      onCheckedChange={setChecked}
      label='関連レコードのフィールドをレコード単位で結合して表示'
    />
  );
}

function FilterMatchingSubtableRowsSwitchComponent() {
  const isShown = useAtomValue(isRelatedAppMatchingFieldInSubtableAtom);
  const [checked, setChecked] = useAtom(filterSubtableRowsByMatchingFieldAtom);

  if (!isShown) {
    return null;
  }

  return (
    <Stack gap='xs'>
      <SwitchRow
        checked={checked}
        onCheckedChange={setChecked}
        label='このアプリの照合フィールドと一致する行のみ'
      />
      <Alert tone='info'>
        照合フィールドとしてサブテーブル内のフィールドを選択した場合、通常は条件に一致する行が1行以上あるレコードが取得され、照合フィールドと一致しない行も含めて表示されます。この設定を有効にすると、照合フィールドと一致する行があるレコードのうち、その行と照合フィールドが一致する行だけを表示します。
      </Alert>
    </Stack>
  );
}

function FilterMatchingSubtableRowsSwitch() {
  return (
    <ErrorBoundary FallbackComponent={() => null}>
      <Suspense fallback={null}>
        <FilterMatchingSubtableRowsSwitchComponent />
      </Suspense>
    </ErrorBoundary>
  );
}

function CsvExportSwitch() {
  const [checked, setChecked] = useAtom(enableCsvExportAtom);

  return (
    <SwitchRow
      checked={checked}
      onCheckedChange={setChecked}
      label='テーブルの表示内容をCSVでダウンロードするボタンを表示'
    />
  );
}

function RecordsPerPageField() {
  const [recordsPerPage, setRecordsPerPage] = useAtom(recordsPerPageAtom);

  return (
    <NumberField
      label='一度に表示するレコード数'
      value={recordsPerPage}
      min={MIN_RECORDS_PER_PAGE}
      max={MAX_RECORDS_PER_PAGE}
      step={1}
      showStepper
      width='md'
      emptyFallback={recordsPerPage}
      onValueChange={(value) => setRecordsPerPage(Math.trunc(value))}
      helperText={`${MIN_RECORDS_PER_PAGE}〜${MAX_RECORDS_PER_PAGE}の範囲で指定します`}
    />
  );
}

function FieldAggregationSettings() {
  const [checked, setChecked] = useAtom(showFieldAggregationsAtom);
  const [roundingMode, setRoundingMode] = useAtom(aggregationRoundingModeAtom);
  const [decimalDigits, setDecimalDigits] = useAtom(aggregationDecimalDigitsAtom);

  return (
    <Stack gap='sm'>
      <SwitchRow
        checked={checked}
        onCheckedChange={setChecked}
        label='数値・計算フィールドの集計値を表示'
      />
      <div className='flex flex-wrap items-start gap-4 pl-4'>
        <SelectField
          disabled={!checked}
          label='集計値の端数処理'
          value={roundingMode}
          width='sm'
          onChange={(event) => {
            const nextRoundingMode = parseAggregationRoundingMode(event.target.value);
            if (nextRoundingMode) {
              setRoundingMode(nextRoundingMode);
            }
          }}
          options={[
            { value: 'round', label: '四捨五入' },
            { value: 'ceil', label: '切り上げ' },
            { value: 'floor', label: '切り捨て' },
          ]}
        />
        <NumberField
          disabled={!checked}
          label='小数点以下最大表示桁数'
          value={decimalDigits}
          min={MIN_AGGREGATION_DECIMAL_DIGITS}
          max={MAX_AGGREGATION_DECIMAL_DIGITS}
          step={1}
          showStepper
          width='md'
          emptyFallback={decimalDigits}
          onValueChange={(value) => setDecimalDigits(Math.trunc(value))}
          helperText={`${MIN_AGGREGATION_DECIMAL_DIGITS}〜${MAX_AGGREGATION_DECIMAL_DIGITS}の範囲で指定します`}
        />
      </div>
    </Stack>
  );
}

function RelatedSubtableSelectComponent() {
  const relatedAppId = useAtomValue(relatedAppIdAtom);
  const fields = useAtomValue(relatedAppSubtableFieldsAtom);
  const fieldCode = useAtomValue(relatedSubtableCodeAtom);
  const onChange = useSetAtom(handleRelatedSubtableChangeAtom);

  return (
    <FieldCombobox
      fields={fields}
      value={fieldCode}
      onChange={(nextCode) => onChange(nextCode)}
      label='表示するサブテーブル'
      placeholder={relatedAppId ? 'サブテーブルを検索（任意）' : '先に関連先アプリを選択'}
      disabled={!relatedAppId}
      width='lg'
    />
  );
}

function FieldSelectWithBoundary(params: {
  children: ReactNode;
  label: string;
  fallbackWidth?: 'sm' | 'md' | 'lg' | 'full';
}) {
  return (
    <ErrorBoundary
      FallbackComponent={({ error }) => <FormError label={params.label} error={error} />}
    >
      <Suspense fallback={<LoadingField width={params.fallbackWidth} />}>
        {params.children}
      </Suspense>
    </ErrorBoundary>
  );
}

function RelatedRecordFieldsSelectComponent() {
  const relatedAppId = useAtomValue(relatedAppIdAtom);
  const fields = useAtomValue(relatedAppSelectableFieldsAtom);
  const [fieldCodes, setFieldCodes] = useAtom(relatedRecordFieldCodesAtom);

  return (
    <MultiFieldCombobox
      fields={fields}
      values={fieldCodes}
      onChange={(nextCodes) => setFieldCodes(nextCodes)}
      label='表示する関連レコードフィールド'
      placeholder={relatedAppId ? '表示するフィールドを検索' : '先に関連先アプリを選択'}
      disabled={!relatedAppId}
      width='full'
    />
  );
}

function SubtableFieldsSelectComponent() {
  const relatedSubtableCode = useAtomValue(relatedSubtableCodeAtom);
  const fields = useAtomValue(selectedSubtableFieldsAtom);
  const [fieldCodes, setFieldCodes] = useAtom(subtableFieldCodesAtom);

  return (
    <MultiFieldCombobox
      fields={fields}
      values={fieldCodes}
      onChange={(nextCodes) => setFieldCodes(nextCodes)}
      label='サブテーブルから表示する列'
      placeholder={
        relatedSubtableCode ? '表示するサブテーブル列を検索' : 'サブテーブルを使用する場合に選択'
      }
      disabled={!relatedSubtableCode}
      width='full'
    />
  );
}

function SortSettingsComponent() {
  const relatedAppId = useAtomValue(relatedAppIdAtom);
  const fields = useAtomValue(relatedAppSortableFieldsAtom);
  const [sortFieldCode, setSortFieldCode] = useAtom(sortFieldCodeAtom);
  const [sortOrder, setSortOrder] = useAtom(sortOrderAtom);

  return (
    <div className='flex flex-wrap items-start gap-4'>
      <FieldCombobox
        fields={fields}
        value={sortFieldCode}
        label='関連レコードの並び替えフィールド'
        placeholder={relatedAppId ? '並び替えフィールドを検索' : '先に関連先アプリを選択'}
        disabled={!relatedAppId}
        onChange={(fieldCode) => setSortFieldCode(fieldCode || '$id')}
        width='lg'
      />
      <SelectField
        label='並び順'
        value={sortOrder}
        width='sm'
        onChange={(event) => {
          const nextSortOrder = parseSortOrder(event.target.value);
          if (nextSortOrder) {
            setSortOrder(nextSortOrder);
          }
        }}
        options={[
          { value: 'asc', label: '昇順' },
          { value: 'desc', label: '降順' },
        ]}
      />
    </div>
  );
}

function FormContent() {
  return (
    <Stack gap='lg'>
      <FormSection
        title='表示先'
        description='レコード詳細画面に配置したスペースフィールドを選択します。'
      >
        <TargetSpaceSelect />
      </FormSection>
      <FormSection
        title='関連先'
        description='このアプリのフィールド値を使って、関連先アプリから取得するレコードの条件を設定します。'
      >
        <Stack gap='md'>
          <RelatedAppSelect />
          <RelatedQueryConditionsForm />
        </Stack>
      </FormSection>
      <FormSection
        title='絞り込み条件'
        description='関連先レコードをさらに絞り込む条件を設定します。条件はすべてANDで結合されます。'
      >
        <RelatedFilterConditionsForm />
      </FormSection>
      <FormSection
        title='テーブル表示'
        description='関連レコードのフィールドをテーブルで表示します。必要に応じて、関連先アプリのサブテーブル行も同じテーブルに展開できます。'
      >
        <Stack gap='md'>
          <FieldSelectWithBoundary label='表示する関連レコードフィールド' fallbackWidth='full'>
            <RelatedRecordFieldsSelectComponent />
          </FieldSelectWithBoundary>
          <FieldSelectWithBoundary label='表示するサブテーブル（任意）'>
            <RelatedSubtableSelectComponent />
          </FieldSelectWithBoundary>
          <FieldSelectWithBoundary label='サブテーブルに表示する列' fallbackWidth='full'>
            <SubtableFieldsSelectComponent />
          </FieldSelectWithBoundary>
          <RecordsPerPageField />
          <Stack gap='xs'>
            <MergeRelatedRecordFieldsSwitch />
            <FilterMatchingSubtableRowsSwitch />
            <CsvExportSwitch />
          </Stack>
          <FieldAggregationSettings />
        </Stack>
      </FormSection>
      <FormSection title='並び順' description='関連先レコード単位の表示順を指定します。'>
        <FieldSelectWithBoundary label='並び順'>
          <SortSettingsComponent />
        </FieldSelectWithBoundary>
      </FormSection>
      <DeleteButton />
    </Stack>
  );
}

function PluginForm() {
  const commonSettingsShown = useAtomValue(isConditionIdUnselectedAtom);
  return commonSettingsShown ? <CommonSettings /> : <FormContent />;
}

export default PluginForm;
