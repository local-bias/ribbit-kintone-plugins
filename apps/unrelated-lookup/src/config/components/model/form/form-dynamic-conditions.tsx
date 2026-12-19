import {
  Alert,
  FieldCombobox,
  IconButton,
  SelectField,
  Skeleton,
  TextField,
  Tooltip,
} from '@repo/design-system';
import { useArray } from '@repo/jotai/hooks';
import { cn } from '@repo/utils';
import { useAtomValue } from 'jotai';
import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import { Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { lookupEdition } from '#edition';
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
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import SelectSrcFields from './select-src-fields';

const state = getConditionPropertyAtom('dynamicConditions');
const fieldLang: 'ja' | 'en' = LANGUAGE === 'en' ? 'en' : 'ja';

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

const CONDITION_TARGET_OPTIONS = [
  { value: 'appField', label: 'アプリ内のフィールド' },
  { value: 'insubtableField', label: 'サブテーブル内の同一行のフィールド' },
];

function DynamicConditionsFormComponent() {
  const dynamicConditions = useAtomValue(state);
  const pluginConditionType = useAtomValue(conditionTypeAtom);
  const dstAppProperties = useAtomValue(dstAppDynamicFilterPropertiesAtom);
  const dstAppInsubtableProperties = useAtomValue(dstAppDynamicFilterInsubtablePropertiesAtom);
  const srcAppProperties = useAtomValue(srcAppPropertiesState);
  const { addItem, updateItem, deleteItem } = useArray(state);

  if (!lookupEdition.features.dynamicConditions) {
    return (
      <Tooltip content='この機能は拡張ルックアップ プラスでのみご利用いただけます' block>
        <span className='block w-full'>
          <div className='grid gap-3 opacity-60 pointer-events-none'>
            {dynamicConditions.map((condition, index) => (
              <div key={index} className='flex flex-wrap items-center gap-3'>
                <TextField
                  disabled
                  label='絞り込み条件（現在のアプリ）'
                  value={condition.dstAppFieldCode}
                  width='md'
                />
                <TextField disabled label='比較方法' value={condition.type} width='sm' />
                <TextField
                  disabled
                  label='検索対象（参照先アプリ）'
                  value={condition.srcAppFieldCode}
                  width='md'
                />
                <IconButton disabled size='sm' aria-label='動的絞り込みを追加する'>
                  <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
                </IconButton>
              </div>
            ))}
          </div>
        </span>
      </Tooltip>
    );
  }

  return (
    <div className='grid gap-3'>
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
          <div key={index} className='flex flex-wrap items-center gap-3'>
            {pluginConditionType === 'subtable' && (
              <SelectField
                label='比較するフィールド'
                value={targetConditionType}
                options={CONDITION_TARGET_OPTIONS}
                width='md'
                onChange={(event) => {
                  const nextConditionType = event.currentTarget
                    .value as DynamicCondition['conditionType'];
                  const nextDstField =
                    nextConditionType === 'insubtableField'
                      ? findField(dstAppInsubtableProperties, condition.dstAppInsubtableFieldCode)
                      : findField(dstAppProperties, condition.dstAppFieldCode);
                  updateCondition(
                    { ...condition, conditionType: nextConditionType },
                    srcField ?? nextDstField
                  );
                }}
              />
            )}
            {targetConditionType === 'insubtableField' ? (
              <FieldCombobox
                fields={dstAppInsubtableProperties}
                label='絞り込み条件（サブテーブル内の同一行）'
                value={condition.dstAppInsubtableFieldCode}
                lang={fieldLang}
                width='md'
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
              <FieldCombobox
                fields={dstAppProperties}
                label='絞り込み条件（現在のアプリ）'
                value={condition.dstAppFieldCode}
                lang={fieldLang}
                width='md'
                onChange={(dstAppFieldCode) => {
                  const nextDstField = findField(dstAppProperties, dstAppFieldCode);
                  updateCondition(
                    { ...condition, conditionType: 'appField', dstAppFieldCode },
                    srcField ?? nextDstField
                  );
                }}
              />
            )}
            <SelectField
              label='比較方法'
              value={selectedType}
              width='sm'
              options={conditionTypes.map((type) => ({
                value: type,
                label: t(getDynamicConditionLabelKey(type, conditionTypeField)),
              }))}
              onChange={(event) =>
                updateCondition({
                  ...condition,
                  conditionType: targetConditionType,
                  type: event.currentTarget.value as DynamicCondition['type'],
                })
              }
            />
            <SelectSrcFields
              label='検索対象（参照先アプリ）'
              fieldCode={condition.srcAppFieldCode}
              width='md'
              onChange={(srcAppFieldCode) => {
                const nextSrcField = findField(srcAppProperties, srcAppFieldCode);
                updateCondition(
                  { ...condition, conditionType: targetConditionType, srcAppFieldCode },
                  nextSrcField ?? dstField
                );
              }}
            />
            <div className='flex shrink-0 items-center gap-1'>
              <Tooltip content='動的絞り込みを追加する'>
                <IconButton
                  size='sm'
                  aria-label='動的絞り込みを追加する'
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
                  <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
                </IconButton>
              </Tooltip>
              {dynamicConditions.length > 1 && (
                <Tooltip content='この条件を削除する'>
                  <IconButton
                    size='sm'
                    tone='destructive'
                    aria-label='この条件を削除する'
                    onClick={() => deleteItem(index)}
                  >
                    <Trash2 className='size-4' strokeWidth={1.75} aria-hidden='true' />
                  </IconButton>
                </Tooltip>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function DynamicConditionsFormPlaceholder({ className }: { className?: string }) {
  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {['first', 'second'].map((key) => (
        <div key={key} className='flex items-center gap-3'>
          <Skeleton width='md' height='input' />
          <ArrowRight className='size-4 shrink-0 text-fg-subtle' aria-hidden='true' />
          <Skeleton width='md' height='input' />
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
          <div className='mt-3'>
            <Alert tone='destructive'>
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
