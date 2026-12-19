import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  FieldCombobox,
  FormSection,
  IconButton,
  Inline,
  NumberField,
  SelectField,
  Skeleton,
  Stack,
  TextField,
  Tooltip,
} from '@repo/design-system';
import { produce } from 'immer';
import { type Atom, useAtom, useAtomValue } from 'jotai';
import { Plus, Trash2 } from 'lucide-react';
import { type FC, Suspense, useCallback } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { sourceSelectableFieldsAtom, targetAppFieldsAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import {
  type CompareAggregation,
  type CompareField,
  type CompareType,
  createCompareField,
  type NumberToleranceMode,
} from '@/schema/plugin-config';

const targetAppIdAtom = getConditionPropertyAtom('targetAppId');
const compareFieldsAtom = getConditionPropertyAtom('compareFields');

const FieldFallback: FC = () => <Skeleton width='md' height='input' />;

const AsyncFieldSelect: FC<{
  fieldsAtom: Atom<kintoneAPI.FieldProperty[] | Promise<kintoneAPI.FieldProperty[]>>;
  value: string;
  label: string;
  placeholder: string;
  onChange: (code: string) => void;
}> = ({ fieldsAtom, value, label, placeholder, onChange }) => {
  const fields = useAtomValue(fieldsAtom);
  return (
    <FieldCombobox
      label={label}
      placeholder={placeholder}
      fields={fields}
      value={value}
      onChange={(nextCode) => onChange(nextCode)}
      width='md'
    />
  );
};

interface CompareFieldCardProps {
  field: CompareField;
  index: number;
  targetAppId: string;
  onUpdate: (id: string, updater: (draft: CompareField) => void) => void;
  onRemove: (id: string) => void;
}

const COMPARE_TYPE_OPTIONS = [
  { value: 'number', label: t('config.compare.type.number') },
  { value: 'date', label: t('config.compare.type.date') },
  { value: 'text', label: t('config.compare.type.text') },
];

const AGGREGATION_OPTIONS = [
  { value: 'sum', label: t('config.compare.aggregation.sum') },
  { value: 'first', label: t('config.compare.aggregation.first') },
  { value: 'count', label: t('config.compare.aggregation.count') },
];

const TOLERANCE_MODE_OPTIONS = [
  { value: 'none', label: t('config.compare.toleranceMode.none') },
  { value: 'absolute', label: t('config.compare.toleranceMode.absolute') },
  { value: 'percentage', label: t('config.compare.toleranceMode.percentage') },
];

const CompareFieldCard: FC<CompareFieldCardProps> = ({
  field,
  index,
  targetAppId,
  onUpdate,
  onRemove,
}) => {
  const handleSource = useCallback(
    (code: string) =>
      onUpdate(field.id, (d) => {
        d.sourceFieldCode = code;
      }),
    [field.id, onUpdate]
  );

  const handleTarget = useCallback(
    (code: string) =>
      onUpdate(field.id, (d) => {
        d.targetFieldCode = code;
      }),
    [field.id, onUpdate]
  );

  return (
    <Card>
      <Stack gap='sm'>
        <div className='flex items-center justify-between gap-2'>
          <span className='text-xs font-semibold uppercase tracking-wide text-fg-muted'>
            比較項目 #{index + 1}
          </span>
          <Tooltip content='比較項目を削除' placement='top'>
            <IconButton
              size='sm'
              tone='destructive'
              onClick={() => onRemove(field.id)}
              aria-label={`比較項目 ${index + 1} を削除`}
            >
              <Trash2 className='size-4' />
            </IconButton>
          </Tooltip>
        </div>

        <Inline gap='sm' wrap align='start'>
          <TextField
            size='sm'
            label={t('config.compare.label')}
            placeholder={t('config.compare.labelPlaceholder')}
            value={field.label}
            onChange={(e) =>
              onUpdate(field.id, (d) => {
                d.label = e.currentTarget.value;
              })
            }
            width='sm'
          />

          <SelectField
            size='sm'
            label={t('config.compare.type')}
            value={field.compareType}
            options={COMPARE_TYPE_OPTIONS}
            onChange={(e) =>
              onUpdate(field.id, (d) => {
                d.compareType = e.currentTarget.value as CompareType;
              })
            }
            width='md'
          />
        </Inline>

        <Inline gap='sm' wrap align='center'>
          <Suspense fallback={<FieldFallback />}>
            <AsyncFieldSelect
              fieldsAtom={sourceSelectableFieldsAtom}
              value={field.sourceFieldCode}
              onChange={handleSource}
              label={t('config.compare.sourceField')}
              placeholder={t('config.fieldPlaceholder')}
            />
          </Suspense>

          <span className='px-1 text-sm font-medium text-fg-muted' aria-hidden='true'>
            ⇄
          </span>

          {targetAppId ? (
            <ErrorBoundary
              key={targetAppId}
              FallbackComponent={() => (
                <TextField
                  disabled
                  label={t('config.compare.targetField')}
                  value=''
                  error='照合先アプリのフィールド取得に失敗'
                  width='md'
                />
              )}
            >
              <Suspense fallback={<FieldFallback />}>
                <AsyncFieldSelect
                  fieldsAtom={targetAppFieldsAtom}
                  value={field.targetFieldCode}
                  onChange={handleTarget}
                  label={t('config.compare.targetField')}
                  placeholder={t('config.fieldPlaceholder')}
                />
              </Suspense>
            </ErrorBoundary>
          ) : (
            <TextField
              disabled
              label={t('config.compare.targetField')}
              placeholder={t('config.selectTargetAppFirst')}
              value=''
              width='md'
            />
          )}
        </Inline>

        {/* タイプ別の許容誤差設定 */}
        <div className='border-t border-hairline pt-3'>
          {field.compareType === 'number' && (
            <Inline gap='sm' wrap align='start'>
              <SelectField
                size='sm'
                label={t('config.compare.aggregation')}
                value={field.aggregation}
                options={AGGREGATION_OPTIONS}
                onChange={(e) =>
                  onUpdate(field.id, (d) => {
                    d.aggregation = e.currentTarget.value as CompareAggregation;
                  })
                }
                width='sm'
              />

              <SelectField
                size='sm'
                label={t('config.compare.toleranceMode')}
                value={field.numberToleranceMode}
                options={TOLERANCE_MODE_OPTIONS}
                onChange={(e) =>
                  onUpdate(field.id, (d) => {
                    d.numberToleranceMode = e.currentTarget.value as NumberToleranceMode;
                  })
                }
                width='sm'
              />

              {field.numberToleranceMode !== 'none' && (
                <NumberField
                  size='sm'
                  label={t('config.compare.toleranceValue')}
                  value={field.numberToleranceValue}
                  min={0}
                  step={field.numberToleranceMode === 'percentage' ? 0.1 : 1}
                  emptyFallback={0}
                  startAdornment='±'
                  endAdornment={field.numberToleranceMode === 'percentage' ? '%' : undefined}
                  onValueChange={(val) =>
                    onUpdate(field.id, (d) => {
                      d.numberToleranceValue = Math.max(0, val);
                    })
                  }
                  width='sm'
                />
              )}
            </Inline>
          )}

          {field.compareType === 'date' && (
            <Stack gap='xs'>
              <NumberField
                size='sm'
                label={t('config.compare.dateToleranceDays')}
                value={field.dateToleranceDays}
                min={0}
                step={1}
                emptyFallback={0}
                startAdornment='±'
                endAdornment='日'
                onValueChange={(val) =>
                  onUpdate(field.id, (d) => {
                    d.dateToleranceDays = Math.max(0, Math.floor(val));
                  })
                }
                width='sm'
              />
              <Alert tone='info' compact>
                ※同一キーに複数レコードがある場合、最新（レコードID最大）の1件を比較します。
              </Alert>
            </Stack>
          )}

          {field.compareType === 'text' && (
            <Stack gap='xs'>
              <Inline gap='md' wrap>
                <Checkbox
                  label={t('config.compare.text.ignoreCase')}
                  checked={field.ignoreCase}
                  onCheckedChange={(checked) =>
                    onUpdate(field.id, (d) => {
                      d.ignoreCase = checked;
                    })
                  }
                />
                <Checkbox
                  label={t('config.compare.text.ignoreWhitespace')}
                  checked={field.ignoreWhitespace}
                  onCheckedChange={(checked) =>
                    onUpdate(field.id, (d) => {
                      d.ignoreWhitespace = checked;
                    })
                  }
                />
                <Checkbox
                  label={t('config.compare.text.ignoreWidth')}
                  checked={field.ignoreWidth}
                  onCheckedChange={(checked) =>
                    onUpdate(field.id, (d) => {
                      d.ignoreWidth = checked;
                    })
                  }
                />
              </Inline>
              <Alert tone='info' compact>
                ※同一キーに複数レコードがある場合、最新（レコードID最大）の1件を比較します。
              </Alert>
            </Stack>
          )}
        </div>
      </Stack>
    </Card>
  );
};

export const CompareFieldsSection: FC = () => {
  const targetAppId = useAtomValue(targetAppIdAtom);
  const [compareFields, setCompareFields] = useAtom(compareFieldsAtom);

  const handleUpdate = useCallback(
    (id: string, updater: (draft: CompareField) => void) => {
      setCompareFields(
        produce(compareFields, (draft) => {
          const item = draft.find((f) => f.id === id);
          if (item) updater(item);
        })
      );
    },
    [compareFields, setCompareFields]
  );

  const handleRemove = useCallback(
    (id: string) => {
      setCompareFields(compareFields.filter((f) => f.id !== id));
    },
    [compareFields, setCompareFields]
  );

  const handleAdd = useCallback(() => {
    setCompareFields([...compareFields, createCompareField()]);
  }, [compareFields, setCompareFields]);

  return (
    <FormSection
      title={t('config.section.compare.title')}
      description={t('config.section.compare.desc')}
    >
      <Stack gap='sm'>
        {compareFields.map((field, index) => (
          <CompareFieldCard
            key={field.id}
            field={field}
            index={index}
            targetAppId={targetAppId}
            onUpdate={handleUpdate}
            onRemove={handleRemove}
          />
        ))}
        <div>
          <Button
            variant='outline'
            size='sm'
            startIcon={<Plus className='size-4' />}
            onClick={handleAdd}
          >
            {t('config.compare.add')}
          </Button>
        </div>
      </Stack>
    </FormSection>
  );
};
