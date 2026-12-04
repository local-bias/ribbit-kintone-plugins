import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import {
  Button,
  Checkbox,
  FormControlLabel,
  IconButton,
  InputAdornment,
  MenuItem,
  Skeleton,
  TextField,
  Tooltip,
} from '@mui/material';
import { JotaiFieldSelect } from '@repo/jotai';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { produce } from 'immer';
import { useAtom, useAtomValue } from 'jotai';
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

const FieldFallback: FC = () => <Skeleton variant='rounded' width={240} height={56} />;

interface CompareFieldCardProps {
  field: CompareField;
  index: number;
  targetAppId: string;
  onUpdate: (id: string, updater: (draft: CompareField) => void) => void;
  onRemove: (id: string) => void;
}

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
    <div className='flex flex-col gap-3 p-4 rounded-lg border border-border bg-card'>
      <div className='flex items-center justify-between gap-2'>
        <span className='text-xs font-semibold uppercase tracking-wide text-muted-foreground'>
          比較項目 #{index + 1}
        </span>
        <Tooltip title='比較項目を削除' placement='top'>
          <IconButton
            size='small'
            color='error'
            onClick={() => onRemove(field.id)}
            aria-label={`比較項目 ${index + 1} を削除`}
          >
            <DeleteOutlineIcon fontSize='small' />
          </IconButton>
        </Tooltip>
      </div>

      <div className='flex flex-wrap items-center gap-3'>
        <TextField
          size='small'
          label={t('config.compare.label')}
          placeholder={t('config.compare.labelPlaceholder')}
          value={field.label}
          onChange={(e) =>
            onUpdate(field.id, (d) => {
              d.label = e.target.value;
            })
          }
          sx={{ width: 220 }}
        />

        <TextField
          select
          size='small'
          label={t('config.compare.type')}
          value={field.compareType}
          onChange={(e) =>
            onUpdate(field.id, (d) => {
              d.compareType = e.target.value as CompareType;
            })
          }
          sx={{ width: 260 }}
        >
          <MenuItem value='number'>{t('config.compare.type.number')}</MenuItem>
          <MenuItem value='date'>{t('config.compare.type.date')}</MenuItem>
          <MenuItem value='text'>{t('config.compare.type.text')}</MenuItem>
        </TextField>
      </div>

      <div className='flex flex-wrap items-center gap-3'>
        <Suspense fallback={<FieldFallback />}>
          <JotaiFieldSelect
            fieldPropertiesAtom={sourceSelectableFieldsAtom}
            fieldCode={field.sourceFieldCode}
            onChange={handleSource}
            label={t('config.compare.sourceField')}
            placeholder={t('config.fieldPlaceholder')}
            sx={{ width: 260 }}
          />
        </Suspense>

        <span className='text-sm font-medium text-muted-foreground px-1' aria-hidden='true'>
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
                error
                sx={{ width: 260 }}
              />
            )}
          >
            <Suspense fallback={<FieldFallback />}>
              <JotaiFieldSelect
                fieldPropertiesAtom={targetAppFieldsAtom}
                fieldCode={field.targetFieldCode}
                onChange={handleTarget}
                label={t('config.compare.targetField')}
                placeholder={t('config.fieldPlaceholder')}
                sx={{ width: 260 }}
              />
            </Suspense>
          </ErrorBoundary>
        ) : (
          <TextField
            disabled
            label={t('config.compare.targetField')}
            placeholder={t('config.selectTargetAppFirst')}
            value=''
            sx={{ width: 260 }}
          />
        )}
      </div>

      {/* タイプ別の許容誤差設定 */}
      <div className='pt-2 border-t border-border/60 flex flex-wrap items-center gap-3'>
        {field.compareType === 'number' && (
          <>
            <TextField
              select
              size='small'
              label={t('config.compare.aggregation')}
              value={field.aggregation}
              onChange={(e) =>
                onUpdate(field.id, (d) => {
                  d.aggregation = e.target.value as CompareAggregation;
                })
              }
              sx={{ width: 190 }}
            >
              <MenuItem value='sum'>{t('config.compare.aggregation.sum')}</MenuItem>
              <MenuItem value='first'>{t('config.compare.aggregation.first')}</MenuItem>
              <MenuItem value='count'>{t('config.compare.aggregation.count')}</MenuItem>
            </TextField>

            <TextField
              select
              size='small'
              label={t('config.compare.toleranceMode')}
              value={field.numberToleranceMode}
              onChange={(e) =>
                onUpdate(field.id, (d) => {
                  d.numberToleranceMode = e.target.value as NumberToleranceMode;
                })
              }
              sx={{ width: 200 }}
            >
              <MenuItem value='none'>{t('config.compare.toleranceMode.none')}</MenuItem>
              <MenuItem value='absolute'>{t('config.compare.toleranceMode.absolute')}</MenuItem>
              <MenuItem value='percentage'>{t('config.compare.toleranceMode.percentage')}</MenuItem>
            </TextField>

            {field.numberToleranceMode !== 'none' && (
              <TextField
                type='number'
                size='small'
                label={t('config.compare.toleranceValue')}
                value={field.numberToleranceValue}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onUpdate(field.id, (d) => {
                    d.numberToleranceValue = Number.isNaN(val) ? 0 : Math.max(0, val);
                  });
                }}
                slotProps={{
                  htmlInput: {
                    min: 0,
                    step: field.numberToleranceMode === 'percentage' ? 0.1 : 1,
                  },
                  input: {
                    startAdornment: <InputAdornment position='start'>±</InputAdornment>,
                    endAdornment:
                      field.numberToleranceMode === 'percentage' ? (
                        <InputAdornment position='end'>%</InputAdornment>
                      ) : undefined,
                  },
                }}
                sx={{ width: 170 }}
              />
            )}
          </>
        )}

        {field.compareType === 'date' && (
          <div className='flex flex-col gap-1'>
            <TextField
              type='number'
              size='small'
              label={t('config.compare.dateToleranceDays')}
              value={field.dateToleranceDays}
              onChange={(e) => {
                const val = Number(e.target.value);
                onUpdate(field.id, (d) => {
                  d.dateToleranceDays = Number.isNaN(val) ? 0 : Math.max(0, Math.floor(val));
                });
              }}
              slotProps={{
                htmlInput: { min: 0, step: 1 },
                input: {
                  startAdornment: <InputAdornment position='start'>±</InputAdornment>,
                  endAdornment: <InputAdornment position='end'>日</InputAdornment>,
                },
              }}
              sx={{ width: 190 }}
            />
            <span className='text-[11px] text-muted-foreground'>
              ※同一キーに複数レコードがある場合、最新（レコードID最大）の1件を比較します。
            </span>
          </div>
        )}

        {field.compareType === 'text' && (
          <div className='flex flex-col gap-1'>
            <div className='flex flex-wrap gap-x-4 gap-y-1'>
              <FormControlLabel
                control={
                  <Checkbox
                    size='small'
                    checked={field.ignoreCase}
                    onChange={(_, checked) =>
                      onUpdate(field.id, (d) => {
                        d.ignoreCase = checked;
                      })
                    }
                  />
                }
                label={t('config.compare.text.ignoreCase')}
              />
              <FormControlLabel
                control={
                  <Checkbox
                    size='small'
                    checked={field.ignoreWhitespace}
                    onChange={(_, checked) =>
                      onUpdate(field.id, (d) => {
                        d.ignoreWhitespace = checked;
                      })
                    }
                  />
                }
                label={t('config.compare.text.ignoreWhitespace')}
              />
              <FormControlLabel
                control={
                  <Checkbox
                    size='small'
                    checked={field.ignoreWidth}
                    onChange={(_, checked) =>
                      onUpdate(field.id, (d) => {
                        d.ignoreWidth = checked;
                      })
                    }
                  />
                }
                label={t('config.compare.text.ignoreWidth')}
              />
            </div>
            <span className='text-[11px] text-muted-foreground'>
              ※同一キーに複数レコードがある場合、最新（レコードID最大）の1件を比較します。
            </span>
          </div>
        )}
      </div>
    </div>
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
    <PluginFormSection>
      <PluginFormTitle>{t('config.section.compare.title')}</PluginFormTitle>
      <PluginFormDescription last>{t('config.section.compare.desc')}</PluginFormDescription>

      <div className='flex flex-col gap-3'>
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
          <Button variant='outlined' size='small' startIcon={<AddIcon />} onClick={handleAdd}>
            {t('config.compare.add')}
          </Button>
        </div>
      </div>
    </PluginFormSection>
  );
};
