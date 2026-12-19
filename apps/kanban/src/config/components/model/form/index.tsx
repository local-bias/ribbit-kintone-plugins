import {
  Alert,
  Badge,
  Combobox,
  FieldCombobox,
  FormSection,
  MultiFieldCombobox,
  NumberField,
  Radio,
  RadioGroup,
  Skeleton,
  Stack,
} from '@repo/design-system';
import { sortByIndex } from '@repo/utils';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { type FC, Suspense, useMemo } from 'react';
import {
  cardSelectableFieldsAtom,
  currentAppFieldsAtom,
  customViewsAtom,
  dateFieldsAtom,
  descriptionFieldsAtom,
  groupFieldsAtom,
  numberFieldsAtom,
  priorityFieldsAtom,
  statusFieldsAtom,
  titleFieldsAtom,
  userFieldsAtom,
} from '@/config/states/kintone';
import {
  getConditionPropertyAtom,
  pluginConditionsAtom,
  selectedConditionIdAtom,
} from '@/config/states/plugin';
import { getColumnOptionsFromFieldProperty } from '@/lib/column-field';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import type { ColumnColor, RecordCreateMode } from '@/schema/plugin-config';
import { ColorMappingEditor } from './color-mapping-editor';
import DeleteButton from './condition-delete-button';

const viewIdAtom = getConditionPropertyAtom('viewId');
const titleFieldCodeAtom = getConditionPropertyAtom('titleFieldCode');
const statusFieldCodeAtom = getConditionPropertyAtom('statusFieldCode');
const assigneeFieldCodeAtom = getConditionPropertyAtom('assigneeFieldCode');
const descriptionFieldCodeAtom = getConditionPropertyAtom('descriptionFieldCode');
const columnColorsAtom = getConditionPropertyAtom('columnColors');
const cardDisplayFieldCodesAtom = getConditionPropertyAtom('cardDisplayFieldCodes');
const wipLimitAtom = getConditionPropertyAtom('wipLimit');
const sortFieldCodeAtom = getConditionPropertyAtom('sortFieldCode');
const columnGroupFieldCodeAtom = getConditionPropertyAtom('columnGroupFieldCode');
const deadlineFieldCodeAtom = getConditionPropertyAtom('deadlineFieldCode');
const priorityFieldCodeAtom = getConditionPropertyAtom('priorityFieldCode');
const priorityColorsAtom = getConditionPropertyAtom('priorityColors');
const recordCreateModeAtom = getConditionPropertyAtom('recordCreateMode');

const FIELD_LANG = LANGUAGE === 'en' ? 'en' : 'ja';

const isRecordCreateMode = (value: string): value is RecordCreateMode =>
  value === 'standard' || value === 'simple';

const FieldFallback: FC = () => <Skeleton width='lg' height='input' />;

// ─── ビュー選択 ──────────────────────────────────

const ViewIdSelect: FC = () => {
  const views = useAtomValue(customViewsAtom);
  const [viewId, setViewId] = useAtom(viewIdAtom);

  const options = useMemo(
    () =>
      sortByIndex(Object.entries(views).map(([name, view]) => ({ ...view, name }))).map(
        ({ name, id }) => ({
          value: id,
          label: name,
          meta: `ID: ${id}`,
        })
      ),
    [views]
  );

  if (options.length === 0) {
    return <Alert tone='warning'>{t('config.viewId.emptyAlert')}</Alert>;
  }

  return (
    <Combobox
      label={t('config.condition.viewId.label')}
      placeholder={t('config.condition.viewId.placeholder')}
      value={viewId}
      options={options}
      width='lg'
      clearable={false}
      onChange={setViewId}
    />
  );
};

// ─── フィールド選択 ──────────────────────────────────

const TitleFieldSelect: FC = () => {
  const fields = useAtomValue(titleFieldsAtom);
  const [fieldCode, setFieldCode] = useAtom(titleFieldCodeAtom);
  return (
    <FieldCombobox
      fields={fields}
      value={fieldCode}
      onChange={setFieldCode}
      lang={FIELD_LANG}
      width='lg'
      label={t('config.condition.titleFieldCode.label')}
      placeholder={t('config.condition.fieldPlaceholder')}
      helperText={t('config.form.description.titleFieldCode')}
    />
  );
};

const StatusFieldSelect: FC = () => {
  const fields = useAtomValue(statusFieldsAtom);
  const [fieldCode, setFieldCode] = useAtom(statusFieldCodeAtom);
  return (
    <FieldCombobox
      fields={fields}
      value={fieldCode}
      onChange={setFieldCode}
      lang={FIELD_LANG}
      width='lg'
      label={t('config.condition.statusFieldCode.label')}
      placeholder={t('config.condition.fieldPlaceholder')}
      helperText={t('config.form.description.statusFieldCode')}
    />
  );
};

const AssigneeFieldSelect: FC = () => {
  const fields = useAtomValue(userFieldsAtom);
  const [fieldCode, setFieldCode] = useAtom(assigneeFieldCodeAtom);
  return (
    <FieldCombobox
      fields={fields}
      value={fieldCode}
      onChange={setFieldCode}
      lang={FIELD_LANG}
      width='lg'
      label={t('config.condition.assigneeFieldCode.label')}
      placeholder={t('config.condition.fieldPlaceholder')}
      helperText={t('config.form.description.assigneeFieldCode')}
    />
  );
};

const DescriptionFieldSelect: FC = () => {
  const fields = useAtomValue(descriptionFieldsAtom);
  const [fieldCode, setFieldCode] = useAtom(descriptionFieldCodeAtom);
  return (
    <FieldCombobox
      fields={fields}
      value={fieldCode}
      onChange={setFieldCode}
      lang={FIELD_LANG}
      width='lg'
      label={t('config.condition.descriptionFieldCode.label')}
      placeholder={t('config.condition.fieldPlaceholder')}
      helperText={t('config.form.description.descriptionFieldCode')}
    />
  );
};

const CardFieldsSelect: FC = () => {
  const fields = useAtomValue(cardSelectableFieldsAtom);
  const [cardDisplayFieldCodes, setCardDisplayFieldCodes] = useAtom(cardDisplayFieldCodesAtom);
  const cleanedValues = useMemo(
    () => (cardDisplayFieldCodes as string[]).filter(Boolean),
    [cardDisplayFieldCodes]
  );

  return (
    <MultiFieldCombobox
      fields={fields}
      values={cleanedValues}
      onChange={(nextCodes) => setCardDisplayFieldCodes(nextCodes)}
      lang={FIELD_LANG}
      width='full'
      label={t('config.cardFields.label')}
      placeholder={t('config.condition.fieldPlaceholder')}
      helperText={t('config.form.description.cardFields')}
    />
  );
};

const SortFieldSelect: FC = () => {
  const fields = useAtomValue(numberFieldsAtom);
  const [fieldCode, setFieldCode] = useAtom(sortFieldCodeAtom);
  return (
    <FieldCombobox
      fields={fields}
      value={fieldCode}
      onChange={setFieldCode}
      lang={FIELD_LANG}
      width='lg'
      label={t('config.condition.sortFieldCode.label')}
      placeholder={t('config.condition.fieldPlaceholder')}
      helperText={t('config.form.description.sortFieldCode')}
    />
  );
};

const ColumnGroupFieldSelect: FC = () => {
  const fields = useAtomValue(groupFieldsAtom);
  const [fieldCode, setFieldCode] = useAtom(columnGroupFieldCodeAtom);
  return (
    <FieldCombobox
      fields={fields}
      value={fieldCode}
      onChange={setFieldCode}
      lang={FIELD_LANG}
      width='lg'
      label={t('config.condition.columnGroupFieldCode.label')}
      placeholder={t('config.condition.fieldPlaceholder')}
      helperText={t('config.form.description.columnGroupFieldCode')}
    />
  );
};

const DeadlineFieldSelect: FC = () => {
  const fields = useAtomValue(dateFieldsAtom);
  const [fieldCode, setFieldCode] = useAtom(deadlineFieldCodeAtom);
  return (
    <FieldCombobox
      fields={fields}
      value={fieldCode}
      onChange={setFieldCode}
      lang={FIELD_LANG}
      width='lg'
      label={t('config.condition.deadlineFieldCode.label')}
      placeholder={t('config.condition.fieldPlaceholder')}
      helperText={t('config.form.description.deadlineFieldCode')}
    />
  );
};

const PriorityFieldSelect: FC = () => {
  const fields = useAtomValue(priorityFieldsAtom);
  const [fieldCode, setFieldCode] = useAtom(priorityFieldCodeAtom);
  return (
    <FieldCombobox
      fields={fields}
      value={fieldCode}
      onChange={setFieldCode}
      lang={FIELD_LANG}
      width='lg'
      label={t('config.condition.priorityFieldCode.label')}
      placeholder={t('config.condition.fieldPlaceholder')}
      helperText={t('config.form.description.priorityFieldCode')}
    />
  );
};

// ─── カラム色・優先度色エディタ ────────────────────────────

const ColumnColorsSection: FC = () => {
  const fields = useAtomValue(currentAppFieldsAtom);
  const statusFieldCode = useAtomValue(statusFieldCodeAtom);
  const columnGroupFieldCode = useAtomValue(columnGroupFieldCodeAtom);
  const [columnColors, setColumnColors] = useAtom(columnColorsAtom);

  // 2階層モード時はグループフィールド、1階層モード時はステータスフィールドの選択肢を候補にする
  const suggestedValues = useMemo(() => {
    const targetCode = columnGroupFieldCode || statusFieldCode;
    const field = fields.find((f) => f.code === targetCode);
    return (getColumnOptionsFromFieldProperty(field) ?? []).map((opt) => opt.label);
  }, [fields, statusFieldCode, columnGroupFieldCode]);

  return (
    <ColorMappingEditor
      entries={columnColors as ColumnColor[]}
      onChange={setColumnColors}
      defaultColor='#3b82f6'
      enableLabel={t('config.columnColors.enableColor')}
      valueLabel={t('config.columnColors.colorValue')}
      colorLabel={t('config.columnColors.colorPicker')}
      addLabel={t('config.columnColors.addColor')}
      removeLabel={t('config.columnColors.removeColor')}
      suggestedValues={suggestedValues}
    />
  );
};

const PriorityColorsSection: FC = () => {
  const fields = useAtomValue(currentAppFieldsAtom);
  const priorityFieldCode = useAtomValue(priorityFieldCodeAtom);
  const [priorityColors, setPriorityColors] = useAtom(priorityColorsAtom);

  const suggestedValues = useMemo(() => {
    const field = fields.find((f) => f.code === priorityFieldCode);
    return (getColumnOptionsFromFieldProperty(field) ?? []).map((opt) => opt.label);
  }, [fields, priorityFieldCode]);

  return (
    <ColorMappingEditor
      entries={priorityColors as ColumnColor[]}
      onChange={setPriorityColors}
      defaultColor='#ef4444'
      enableLabel={t('config.priorityColors.enableColor')}
      valueLabel={t('config.priorityColors.colorValue')}
      colorLabel={t('config.priorityColors.colorPicker')}
      addLabel={t('config.priorityColors.addColor')}
      removeLabel={t('config.priorityColors.removeColor')}
      suggestedValues={suggestedValues}
    />
  );
};

// ─── WIP制限・新規作成モード ────────────────────────────

const WipLimitInput: FC = () => {
  const [wipLimit, setWipLimit] = useAtom(wipLimitAtom);

  return (
    <NumberField
      label={t('config.condition.wipLimit.label')}
      value={wipLimit}
      onValueChange={(next) => setWipLimit(Math.max(0, Math.floor(next)))}
      min={0}
      step={1}
      showStepper
      width='md'
      helperText={t('config.condition.wipLimit.description')}
    />
  );
};

const RecordCreateModeSelect: FC = () => {
  const selectedConditionId = useAtomValue(selectedConditionIdAtom);
  const recordCreateMode = useAtomValue(recordCreateModeAtom);
  const setConditions = useSetAtom(pluginConditionsAtom);
  const safeMode = isRecordCreateMode(recordCreateMode) ? recordCreateMode : 'standard';

  const handleChange = (value: string) => {
    if (!selectedConditionId || !isRecordCreateMode(value)) {
      return;
    }
    setConditions((currentConditions) =>
      currentConditions.map((currentCondition) =>
        currentCondition.id === selectedConditionId
          ? { ...currentCondition, recordCreateMode: value }
          : currentCondition
      )
    );
  };

  return (
    <RadioGroup
      aria-label={t('config.condition.recordCreateMode.label')}
      value={safeMode}
      onValueChange={handleChange}
    >
      <Radio
        value='standard'
        label={t('config.recordCreateMode.standard')}
        description={t('config.recordCreateMode.standardDescription')}
      />
      <Radio
        value='simple'
        label={t('config.recordCreateMode.simple')}
        description={t('config.recordCreateMode.simpleDescription')}
      />
    </RadioGroup>
  );
};

// ─── メインフォーム ──────────────────────────────────

const FormContent: FC = () => {
  const selectedConditionId = useAtomValue(selectedConditionIdAtom);

  return (
    <div key={selectedConditionId ?? 'unselected'} className='max-w-4xl'>
      <Stack gap='lg'>
        <FormSection
          title={t('config.form.section.basic')}
          description={t('config.form.description.viewId')}
          badge={<Badge tone='primary'>{t('config.badge.required')}</Badge>}
        >
          <Suspense fallback={<FieldFallback />}>
            <ViewIdSelect />
          </Suspense>
        </FormSection>

        <FormSection
          title={t('config.form.section.fields')}
          description={t('config.form.description.fields')}
          badge={<Badge tone='primary'>{t('config.badge.required')}</Badge>}
        >
          <Suspense fallback={<FieldFallback />}>
            <TitleFieldSelect />
          </Suspense>
          <Suspense fallback={<FieldFallback />}>
            <StatusFieldSelect />
          </Suspense>
        </FormSection>

        <FormSection
          title={t('config.form.section.columns')}
          description={t('config.form.description.columns')}
          badge={<Badge tone='neutral'>{t('config.badge.optional')}</Badge>}
        >
          <Alert tone='info'>{t('config.form.description.columnFieldTypes')}</Alert>
          <Suspense fallback={<FieldFallback />}>
            <ColumnGroupFieldSelect />
          </Suspense>
          <WipLimitInput />
          <Suspense fallback={<Skeleton width='full' height='md' />}>
            <ColumnColorsSection />
          </Suspense>
        </FormSection>

        <FormSection
          title={t('config.form.section.optional')}
          description={t('config.form.description.optional')}
          badge={<Badge tone='neutral'>{t('config.badge.optional')}</Badge>}
        >
          <Suspense fallback={<FieldFallback />}>
            <AssigneeFieldSelect />
          </Suspense>
          <Suspense fallback={<FieldFallback />}>
            <DescriptionFieldSelect />
          </Suspense>
          <Suspense fallback={<FieldFallback />}>
            <CardFieldsSelect />
          </Suspense>
          <Suspense fallback={<FieldFallback />}>
            <SortFieldSelect />
          </Suspense>
        </FormSection>

        <FormSection
          title={t('config.form.section.deadlineAndPriority')}
          badge={<Badge tone='neutral'>{t('config.badge.optional')}</Badge>}
        >
          <Suspense fallback={<FieldFallback />}>
            <DeadlineFieldSelect />
          </Suspense>
          <Suspense fallback={<FieldFallback />}>
            <PriorityFieldSelect />
          </Suspense>
          <Suspense fallback={<Skeleton width='full' height='md' />}>
            <PriorityColorsSection />
          </Suspense>
        </FormSection>

        <FormSection
          title={t('config.form.section.recordCreateMode')}
          description={t('config.form.description.recordCreateMode')}
        >
          <RecordCreateModeSelect />
        </FormSection>

        <DeleteButton />
      </Stack>
    </div>
  );
};

export default function FormContainer() {
  return <FormContent />;
}
