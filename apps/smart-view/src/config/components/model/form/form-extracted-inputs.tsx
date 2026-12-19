import {
  Badge,
  Card,
  Combobox,
  type ComboboxOption,
  getKintoneFieldTypeIcon,
  IconButton,
  Inline,
  NumberField,
  SelectField,
  Skeleton,
  Stack,
  TextField,
  Tooltip,
} from '@repo/design-system';
import { useArray } from '@repo/jotai';
import { produce } from 'immer';
import { useAtomValue } from 'jotai';
import { useAtomCallback } from 'jotai/utils';
import { Plus, Trash2 } from 'lucide-react';
import { type FC, Suspense, useCallback, useMemo } from 'react';
import { smartViewEdition } from '#edition';
import { t } from '@/lib/i18n';
import { getNewExtractedInput } from '@/lib/plugin';
import type { PluginExtractedInput, PluginExtractedInputType } from '@/schema/plugin-config';
import { extractedInputFieldsAtom, type ViewFieldProperty } from '../../../states/app-fields';
import { extractedInputsAtom } from '../../../states/plugin';

const INPUT_TYPES: { value: PluginExtractedInputType; label: string }[] = [
  { value: 'text', label: t('config.app.form.extractedInputs.type.text') },
  { value: 'autocomplete', label: t('config.app.form.extractedInputs.type.dropdown') },
  { value: 'multi-select', label: t('config.app.form.extractedInputs.type.multiSelect') },
  { value: 'date', label: t('config.app.form.extractedInputs.type.date') },
  { value: 'month', label: t('config.app.form.extractedInputs.type.month') },
  { value: 'year', label: t('config.app.form.extractedInputs.type.year') },
];

/** date/month/year のみ相対値の初期値を指定できる */
const RELATIVE_SUPPORTED_TYPES: ReadonlySet<PluginExtractedInputType> = new Set([
  'date',
  'month',
  'year',
]);

const RELATIVE_UNITS: { value: PluginExtractedInput['defaultRelativeUnit']; label: string }[] = [
  { value: 'day', label: t('config.app.form.extractedInputs.defaultValue.relativeUnit.day') },
  { value: 'month', label: t('config.app.form.extractedInputs.defaultValue.relativeUnit.month') },
  { value: 'year', label: t('config.app.form.extractedInputs.defaultValue.relativeUnit.year') },
];

const toCompositeFieldKey = (joinConditionId: string | null, code: string): string =>
  `${joinConditionId ?? ''}::${code}`;

/** 入力タイプに対応する固定値入力欄の HTML type を返す */
function getStaticInputType(type: PluginExtractedInputType): string {
  switch (type) {
    case 'date':
      return 'date';
    case 'month':
      return 'month';
    case 'year':
      return 'number';
    default:
      return 'text';
  }
}

type FieldSelectProps = { fieldCode: string; joinConditionId: string | null; i: number };

function FieldSelect({ fieldCode, joinConditionId, i }: FieldSelectProps) {
  const fields = useAtomValue(extractedInputFieldsAtom);
  const onFieldChange = useAtomCallback(
    useCallback((_, set, rowIndex: number, value: ViewFieldProperty | null) => {
      set(extractedInputsAtom, (current) =>
        produce(current, (draft) => {
          const draftItem = draft[rowIndex];
          if (!draftItem) {
            return;
          }
          draftItem.fieldCode = value?.code ?? '';
          draftItem.joinConditionId = smartViewEdition.features.join
            ? (value?.joinConditionId ?? null)
            : null;
        })
      );
    }, [])
  );

  const fieldMap = useMemo(() => {
    const map = new Map<string, ViewFieldProperty>();
    for (const field of fields) {
      map.set(toCompositeFieldKey(field.joinConditionId, field.code), field);
    }
    return map;
  }, [fields]);

  const options = useMemo<ComboboxOption[]>(
    () =>
      fields.map((field) => {
        const codeMeta = t('common.autocomplete.options.fieldCode', field.code);
        return {
          value: toCompositeFieldKey(field.joinConditionId, field.code),
          label: field.label,
          meta: field.appName
            ? `${t('common.autocomplete.options.appName', field.appName)} · ${codeMeta}`
            : codeMeta,
          icon: getKintoneFieldTypeIcon(field.type, 16),
          keywords: [field.code, field.appName ?? '', field.type],
        };
      }),
    [fields]
  );

  const selectedKey = fieldCode ? toCompositeFieldKey(joinConditionId, fieldCode) : '';

  return (
    <Combobox
      label={t('config.app.form.extractedInputs.fieldCode.label')}
      value={selectedKey}
      options={options}
      width='lg'
      onChange={(nextKey) => onFieldChange(i, fieldMap.get(nextKey) ?? null)}
    />
  );
}

function FieldSelectContainer(props: FieldSelectProps) {
  return (
    <Suspense fallback={<Skeleton width='lg' height='input' />}>
      <FieldSelect {...props} />
    </Suspense>
  );
}

type DefaultValueEditorProps = { input: PluginExtractedInput; index: number };

/** 各検索フォームの初期値（固定値・相対値）を設定する欄 */
function DefaultValueEditor({ input, index }: DefaultValueEditorProps) {
  const supportsRelative = RELATIVE_SUPPORTED_TYPES.has(input.type);
  const isMultiSelect = input.type === 'multi-select';

  const onDefaultValueTypeChange = useAtomCallback(
    useCallback((_, set, i: number, value: PluginExtractedInput['defaultValueType']) => {
      set(extractedInputsAtom, (current) =>
        produce(current, (draft) => {
          const draftItem = draft[i];
          if (!draftItem) {
            return;
          }
          draftItem.defaultValueType = value;
        })
      );
    }, [])
  );

  const onStaticValueChange = useAtomCallback(
    useCallback((_, set, i: number, value: string) => {
      set(extractedInputsAtom, (current) =>
        produce(current, (draft) => {
          const draftItem = draft[i];
          if (!draftItem) {
            return;
          }
          draftItem.defaultStaticValue = value;
        })
      );
    }, [])
  );

  const onStaticValuesChange = useAtomCallback(
    useCallback((_, set, i: number, value: string) => {
      const values = value
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);
      set(extractedInputsAtom, (current) =>
        produce(current, (draft) => {
          const draftItem = draft[i];
          if (!draftItem) {
            return;
          }
          draftItem.defaultStaticValues = values;
        })
      );
    }, [])
  );

  const onRelativeAmountChange = useAtomCallback(
    useCallback((_, set, i: number, value: number) => {
      set(extractedInputsAtom, (current) =>
        produce(current, (draft) => {
          const draftItem = draft[i];
          if (!draftItem) {
            return;
          }
          draftItem.defaultRelativeAmount = Math.trunc(value);
        })
      );
    }, [])
  );

  const onRelativeUnitChange = useAtomCallback(
    useCallback((_, set, i: number, value: PluginExtractedInput['defaultRelativeUnit']) => {
      set(extractedInputsAtom, (current) =>
        produce(current, (draft) => {
          const draftItem = draft[i];
          if (!draftItem) {
            return;
          }
          draftItem.defaultRelativeUnit = value;
        })
      );
    }, [])
  );

  const defaultValueTypeOptions = useMemo(() => {
    const base = [
      { value: 'none', label: t('config.app.form.extractedInputs.defaultValue.type.none') },
      { value: 'static', label: t('config.app.form.extractedInputs.defaultValue.type.static') },
    ];
    if (supportsRelative) {
      base.push({
        value: 'relative',
        label: t('config.app.form.extractedInputs.defaultValue.type.relative'),
      });
    }
    return base;
  }, [supportsRelative]);

  return (
    <Inline gap='sm' align='start'>
      <SelectField
        label={t('config.app.form.extractedInputs.defaultValue.label')}
        size='sm'
        width='md'
        value={input.defaultValueType}
        options={defaultValueTypeOptions}
        onChange={(e) =>
          onDefaultValueTypeChange(
            index,
            e.target.value as PluginExtractedInput['defaultValueType']
          )
        }
      />

      {input.defaultValueType === 'static' && !isMultiSelect && (
        <TextField
          size='sm'
          width='md'
          type={getStaticInputType(input.type)}
          label={t('config.app.form.extractedInputs.defaultValue.staticValue.label')}
          value={input.defaultStaticValue}
          shrinkLabel
          onChange={(e) => onStaticValueChange(index, e.target.value)}
        />
      )}

      {input.defaultValueType === 'static' && isMultiSelect && (
        <TextField
          size='sm'
          width='lg'
          label={t('config.app.form.extractedInputs.defaultValue.staticValues.label')}
          value={input.defaultStaticValues.join(', ')}
          shrinkLabel
          onChange={(e) => onStaticValuesChange(index, e.target.value)}
        />
      )}

      {input.defaultValueType === 'relative' && supportsRelative && (
        <Stack gap='xs'>
          <Inline gap='xs' align='center'>
            <NumberField
              size='sm'
              width='xs'
              label={t('config.app.form.extractedInputs.defaultValue.relativeAmount.label')}
              value={input.defaultRelativeAmount}
              onValueChange={(value) => onRelativeAmountChange(index, value)}
            />
            <SelectField
              size='sm'
              width='xs'
              label={t('config.app.form.extractedInputs.defaultValue.label')}
              value={input.defaultRelativeUnit}
              options={RELATIVE_UNITS}
              onChange={(e) =>
                onRelativeUnitChange(
                  index,
                  e.target.value as PluginExtractedInput['defaultRelativeUnit']
                )
              }
            />
          </Inline>
          <span className='text-xs text-fg-subtle'>
            {t('config.app.form.extractedInputs.defaultValue.relative.help')}
          </span>
        </Stack>
      )}
    </Inline>
  );
}

const Component: FC = () => {
  const extractedInputs = useAtomValue(extractedInputsAtom);
  const { addItem, deleteItem } = useArray<PluginExtractedInput>(extractedInputsAtom);

  const onTypeChange = useAtomCallback(
    useCallback((_, set, rowIndex: number, value: PluginExtractedInputType) => {
      set(extractedInputsAtom, (current) =>
        produce(current, (draft) => {
          const draftItem = draft[rowIndex];
          if (!draftItem) {
            return;
          }
          draftItem.type = value;
          // 相対値は date/month/year のみ有効。非対応タイプに切り替えたら初期値なしへ戻す
          if (draftItem.defaultValueType === 'relative' && !RELATIVE_SUPPORTED_TYPES.has(value)) {
            draftItem.defaultValueType = 'none';
          }
        })
      );
    }, [])
  );

  const maxExtractedInputs = smartViewEdition.limits.maxExtractedInputs;
  const canAddInput = maxExtractedInputs === null || extractedInputs.length < maxExtractedInputs;

  return (
    <Stack gap='sm'>
      {extractedInputs.map((input, i) => (
        <Card key={i} elevation={0} padding='none'>
          <div className='p-4'>
            <Inline gap='sm' align='center' justify='between'>
              <Inline gap='sm' align='center'>
                <Badge tone='neutral'>{i + 1}</Badge>
                <SelectField
                  label={t('config.app.form.extractedInputs.type.label')}
                  value={input.type}
                  options={INPUT_TYPES}
                  width='md'
                  onChange={(e) => onTypeChange(i, e.target.value as PluginExtractedInputType)}
                />
                <FieldSelectContainer
                  fieldCode={input.fieldCode}
                  joinConditionId={smartViewEdition.features.join ? input.joinConditionId : null}
                  i={i}
                />
              </Inline>
              <Inline gap='xs' align='center' wrap={false}>
                {canAddInput ? (
                  <Tooltip content={t('config.app.form.extractedInputs.tooltip.addField')}>
                    <IconButton
                      size='sm'
                      aria-label={t('config.app.form.extractedInputs.tooltip.addField')}
                      onClick={() =>
                        addItem({
                          index: i + 1,
                          newItem: getNewExtractedInput(),
                        })
                      }
                    >
                      <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
                    </IconButton>
                  </Tooltip>
                ) : (
                  <Tooltip content={t('common.config.freeEdition.singleInputOnly')}>
                    <span>
                      <IconButton
                        size='sm'
                        aria-label={t('config.app.form.extractedInputs.tooltip.addField')}
                        disabled
                      >
                        <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
                      </IconButton>
                    </span>
                  </Tooltip>
                )}
                {extractedInputs.length > 1 && (
                  <Tooltip content={t('config.app.form.extractedInputs.tooltip.deleteField')}>
                    <IconButton
                      size='sm'
                      aria-label={t('config.app.form.extractedInputs.tooltip.deleteField')}
                      onClick={() => deleteItem(i)}
                    >
                      <Trash2 className='size-4' strokeWidth={1.75} aria-hidden='true' />
                    </IconButton>
                  </Tooltip>
                )}
              </Inline>
            </Inline>
          </div>
          {input.fieldCode && (
            <div className='border-t border-hairline bg-bg-subtle px-4 py-3'>
              <p className='m-0 mb-2 text-xs font-semibold tracking-wide text-fg-muted'>
                {t('config.app.form.extractedInputs.sectionTitle.defaultValue')}
              </p>
              <DefaultValueEditor input={input} index={i} />
            </div>
          )}
        </Card>
      ))}
    </Stack>
  );
};

const Container: FC = () => (
  <Suspense
    fallback={
      <Stack gap='sm'>
        {Array.from({ length: 3 }, (_, i) => (
          <Card key={i} elevation={0} padding='sm'>
            <Inline gap='sm' align='center'>
              <Skeleton width='md' height='input' />
              <Skeleton width='lg' height='input' />
            </Inline>
          </Card>
        ))}
      </Stack>
    }
  >
    <Component />
  </Suspense>
);

export default Container;
