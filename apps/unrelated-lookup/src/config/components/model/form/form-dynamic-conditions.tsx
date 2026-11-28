import { lookupEdition } from '#edition';
import { JotaiFieldSelect, useArray } from '@konomi-app/kintone-utilities-jotai';
import { ArrowRight } from '@mui/icons-material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import { Alert, IconButton, MenuItem, Skeleton, TextField, Tooltip } from '@mui/material';
import { useAtomValue } from '@repo/jotai';
import { Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import {
  dstAppDynamicFilterInsubtablePropertiesAtom,
  dstAppDynamicFilterPropertiesAtom,
  srcAppPropertiesState,
} from '@/config/states/kintone';
import { conditionTypeAtom, getConditionPropertyAtom } from '@/config/states/plugin';
import {
  type DynamicCondition,
  getDynamicConditionLabelKey,
  getDynamicConditionTypesForField,
  getFallbackDynamicConditionType,
  isDynamicConditionTypeAllowedForField,
} from '@/lib/dynamic-condition';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import SelectSrcFields from './select-src-fields';

const state = getConditionPropertyAtom('dynamicConditions');

type FieldLike = { code: string; type: string };

const findField = (fields: FieldLike[], fieldCode: string) =>
  fields.find((field) => field.code === fieldCode) ?? null;

const normalizeDynamicCondition = (
  condition: DynamicCondition,
  field?: FieldLike | null
): DynamicCondition => {
  if (isDynamicConditionTypeAllowedForField(condition.type, field)) {
    return condition;
  }
  return { ...condition, type: getFallbackDynamicConditionType(field) };
};

function DynamicConditionsFormComponent() {
  const dynamicConditions = useAtomValue(state);
  const pluginConditionType = useAtomValue(conditionTypeAtom);
  const dstAppProperties = useAtomValue(dstAppDynamicFilterPropertiesAtom);
  const dstAppInsubtableProperties = useAtomValue(dstAppDynamicFilterInsubtablePropertiesAtom);
  const srcAppProperties = useAtomValue(srcAppPropertiesState);
  const { addItem, updateItem, deleteItem } = useArray(state);

  if (!lookupEdition.features.dynamicConditions) {
    return (
      <Tooltip title='この機能は拡張ルックアップ プラスでのみご利用いただけます'>
        <div className='grid gap-4 opacity-60 pointer-events-none'>
          {dynamicConditions.map((condition) => (
            <div
              key={`${condition.conditionType}:${condition.dstAppFieldCode}:${condition.dstAppInsubtableFieldCode}:${condition.srcAppFieldCode}:${condition.type}`}
              className='flex flex-wrap items-center gap-3'
            >
              <TextField
                disabled
                label='絞り込み条件（現在のアプリ）'
                value={condition.dstAppFieldCode}
                sx={{ width: 240 }}
              />
              <TextField disabled label='比較方法' value={condition.type} sx={{ width: 190 }} />
              <TextField
                disabled
                label='検索対象（参照先アプリ）'
                value={condition.srcAppFieldCode}
                sx={{ width: 240 }}
              />
              <IconButton disabled size='small'>
                <AddIcon fontSize='small' fill='#0006' />
              </IconButton>
            </div>
          ))}
        </div>
      </Tooltip>
    );
  }

  return (
    <div className='grid gap-4'>
      {dynamicConditions.map((condition, index) => {
        const targetConditionType =
          pluginConditionType === 'subtable' ? condition.conditionType : 'appField';
        const dstField =
          targetConditionType === 'insubtableField'
            ? findField(dstAppInsubtableProperties, condition.dstAppInsubtableFieldCode)
            : findField(dstAppProperties, condition.dstAppFieldCode);
        const srcField = findField(srcAppProperties, condition.srcAppFieldCode);
        const conditionTypeField = srcField ?? dstField;
        const conditionTypes = getDynamicConditionTypesForField(conditionTypeField);
        const selectedType = isDynamicConditionTypeAllowedForField(
          condition.type,
          conditionTypeField
        )
          ? condition.type
          : getFallbackDynamicConditionType(conditionTypeField);

        const updateCondition = (
          newItem: DynamicCondition,
          field: FieldLike | null = conditionTypeField
        ) => updateItem({ index, newItem: normalizeDynamicCondition(newItem, field) });

        return (
          <div
            key={`${condition.conditionType}:${condition.dstAppFieldCode}:${condition.dstAppInsubtableFieldCode}:${condition.srcAppFieldCode}:${condition.type}`}
            className='flex flex-wrap items-center gap-3'
          >
            {pluginConditionType === 'subtable' && (
              <TextField
                select
                label='比較するフィールド'
                value={targetConditionType}
                sx={{ width: 240 }}
                onChange={(event) => {
                  const nextConditionType = event.target.value as DynamicCondition['conditionType'];
                  const nextDstField =
                    nextConditionType === 'insubtableField'
                      ? findField(dstAppInsubtableProperties, condition.dstAppInsubtableFieldCode)
                      : findField(dstAppProperties, condition.dstAppFieldCode);
                  updateCondition(
                    { ...condition, conditionType: nextConditionType },
                    srcField ?? nextDstField
                  );
                }}
              >
                <MenuItem value='appField'>アプリ内のフィールド</MenuItem>
                <MenuItem value='insubtableField'>サブテーブル内の同一行のフィールド</MenuItem>
              </TextField>
            )}
            {targetConditionType === 'insubtableField' ? (
              <JotaiFieldSelect
                fieldPropertiesAtom={dstAppDynamicFilterInsubtablePropertiesAtom}
                label='絞り込み条件（サブテーブル内の同一行）'
                fieldCode={condition.dstAppInsubtableFieldCode}
                onChange={(dstAppInsubtableFieldCode) => {
                  const nextDstField = findField(
                    dstAppInsubtableProperties,
                    dstAppInsubtableFieldCode
                  );
                  updateCondition(
                    { ...condition, conditionType: 'insubtableField', dstAppInsubtableFieldCode },
                    srcField ?? nextDstField
                  );
                }}
              />
            ) : (
              <JotaiFieldSelect
                fieldPropertiesAtom={dstAppDynamicFilterPropertiesAtom}
                label='絞り込み条件（現在のアプリ）'
                fieldCode={condition.dstAppFieldCode}
                onChange={(dstAppFieldCode) => {
                  const nextDstField = findField(dstAppProperties, dstAppFieldCode);
                  updateCondition(
                    { ...condition, conditionType: 'appField', dstAppFieldCode },
                    srcField ?? nextDstField
                  );
                }}
              />
            )}
            <TextField
              select
              label='比較方法'
              value={selectedType}
              sx={{ width: 190 }}
              onChange={(event) =>
                updateCondition({
                  ...condition,
                  conditionType: targetConditionType,
                  type: event.target.value as DynamicCondition['type'],
                })
              }
            >
              {conditionTypes.map((type) => (
                <MenuItem key={type} value={type}>
                  {t(getDynamicConditionLabelKey(type, conditionTypeField))}
                </MenuItem>
              ))}
            </TextField>
            <SelectSrcFields
              label='検索対象（参照先アプリ）'
              fieldCode={condition.srcAppFieldCode}
              onChange={(srcAppFieldCode) => {
                const nextSrcField = findField(srcAppProperties, srcAppFieldCode);
                updateCondition(
                  { ...condition, conditionType: targetConditionType, srcAppFieldCode },
                  nextSrcField ?? dstField
                );
              }}
            />
            <Tooltip title='動的絞り込みを追加する'>
              <IconButton
                size='small'
                onClick={() =>
                  addItem({
                    index: index + 1,
                    newItem: {
                      type: 'include',
                      conditionType: 'appField',
                      srcAppFieldCode: '',
                      dstAppFieldCode: '',
                      dstAppInsubtableFieldCode: '',
                    },
                  })
                }
              >
                <AddIcon fontSize='small' fill='#0006' />
              </IconButton>
            </Tooltip>
            {dynamicConditions.length > 1 && (
              <Tooltip title='この条件を削除する'>
                <IconButton size='small' onClick={() => deleteItem(index)}>
                  <DeleteIcon fontSize='small' fill='#0006' />
                </IconButton>
              </Tooltip>
            )}
          </div>
        );
      })}
    </div>
  );
}

function DynamicConditionsFormPlaceholder({ className }: { className?: string }) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {['first', 'second'].map((key) => (
        <div key={key} className='flex items-center gap-4'>
          <Skeleton variant='rounded' width={350} height={56} />
          <ArrowRight />
          <Skeleton variant='rounded' width={350} height={56} />
          <AddIcon fontSize='small' fill='#0006' />
        </div>
      ))}
    </div>
  );
}

export default function DynamicConditionsForm() {
  return (
    <ErrorBoundary
      FallbackComponent={({ error }) => (
        <div className='relative'>
          <DynamicConditionsFormPlaceholder className='opacity-50' />
          <div className='absolute inset-0 w-full h-full p-8 grid place-items-center'>
            <Alert severity='error'>
              フィールド情報の取得に失敗しました:{' '}
              {error instanceof Error ? error.message : String(error)}
            </Alert>
          </div>
        </div>
      )}
    >
      <Suspense fallback={<DynamicConditionsFormPlaceholder />}>
        <DynamicConditionsFormComponent />
      </Suspense>
    </ErrorBoundary>
  );
}
