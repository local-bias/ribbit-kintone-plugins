import { Plus, Trash2, X } from 'lucide-react';
import { type KeyboardEvent, useCallback, useMemo, useState } from 'react';
import { Alert } from '../alert';
import { Button, IconButton } from '../button';
import { FieldCombobox, type KintoneFieldLike } from '../kintone-select';
import { Card, Inline, Stack } from '../layout';
import { SelectField } from '../select-field';
import { Radio, RadioGroup, SegmentedControl } from '../selection';
import { Skeleton } from '../skeleton';
import { TextareaField, TextField } from '../text-field';
import { Tooltip } from '../tooltip';
import {
  getQueryBuilderI18n,
  type QueryBuilderLocale,
  type QueryBuilderMessageKey,
  type QueryBuilderOperatorLabel,
} from './i18n';
import {
  buildKintoneQuery,
  getFunctionsForQueryFieldType,
  getNewQueryCondition,
  getNewQueryGroup,
  getOperatorsForQueryFieldType,
  getQueryValueInputType,
  normalizeQueryBuilderState,
  parseKintoneQuery,
  type QueryBuilderCondition,
  type QueryBuilderGroup,
  type QueryBuilderState,
  type QueryKintoneFunction,
  type QueryLogicalJoin,
  type QueryOperatorType,
} from './query-parser';

type BuilderMode = 'builder' | 'raw';

export interface QueryBuilderProps {
  /** 現在の kintone クエリ文字列 */
  value: string;
  /** クエリ変更時のコールバック */
  onChange: (nextQuery: string) => void;
  /** 対象アプリのフィールド一覧 */
  fields: readonly KintoneFieldLike[] | Record<string, KintoneFieldLike>;
  /** 表示言語（既定: `'ja'`） */
  locale?: QueryBuilderLocale | string;
  /** フィールド読み込み中フラグ */
  loading?: boolean;
  /** フィールド取得エラー等のメッセージ */
  error?: string;
  /** 無効化フラグ */
  disabled?: boolean;
}

function MultiValueInput({
  value,
  onChange,
  functions,
  disabled,
  t,
}: {
  value: string;
  onChange: (value: string) => void;
  functions: QueryKintoneFunction[];
  disabled?: boolean;
  t: (key: QueryBuilderMessageKey) => string;
}) {
  const values = value
    .split('\n')
    .map((entry) => entry.trim())
    .filter(Boolean);
  const [inputValue, setInputValue] = useState('');

  const handleAdd = useCallback(() => {
    const trimmed = inputValue.trim();
    if (!trimmed) return;
    onChange([...values, trimmed].join('\n'));
    setInputValue('');
  }, [inputValue, onChange, values]);

  const handleDelete = useCallback(
    (index: number) => {
      onChange(values.filter((_, i) => i !== index).join('\n'));
    },
    [onChange, values]
  );

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      handleAdd();
    }
  };

  return (
    <div className='flex min-w-50 flex-1 flex-col gap-1.5'>
      <div className='flex items-start gap-2'>
        <div className='min-w-0 flex-1'>
          <TextField
            label={t('value')}
            value={inputValue}
            disabled={disabled}
            placeholder={t('inPlaceholder')}
            onChange={(event) => setInputValue(event.currentTarget.value)}
            onKeyDown={handleKeyDown}
          />
        </div>
        <Button
          variant='outline'
          size='md'
          disabled={disabled || !inputValue.trim()}
          onClick={handleAdd}
        >
          {t('addValue')}
        </Button>
      </div>
      {values.length > 0 && (
        <div className='flex flex-wrap gap-1.5'>
          {values.map((entry, index) => (
            <span
              key={`${entry}-${index}`}
              className='inline-flex items-center gap-1 rounded-pill border border-border bg-surface-subtle px-2.5 py-0.5 text-xs text-fg'
            >
              <span>{entry}</span>
              {!disabled && (
                <IconButton
                  size='sm'
                  aria-label={t('deleteCondition')}
                  onClick={() => handleDelete(index)}
                >
                  <X className='size-3' strokeWidth={2} aria-hidden='true' />
                </IconButton>
              )}
            </span>
          ))}
        </div>
      )}
      {functions.length > 0 && (
        <div className='flex flex-wrap gap-1'>
          {functions.map((func) => (
            <Button
              key={func.value}
              variant='ghost'
              size='sm'
              disabled={disabled}
              onClick={() => onChange([...values, func.value].join('\n'))}
            >
              {func.label}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

function TextValueInput({
  value,
  onChange,
  functions,
  disabled,
  t,
}: {
  value: string;
  onChange: (value: string) => void;
  functions: QueryKintoneFunction[];
  disabled?: boolean;
  t: (key: QueryBuilderMessageKey) => string;
}) {
  return (
    <div className='flex min-w-45 flex-1 flex-col gap-1.5'>
      <TextField
        label={t('value')}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
      {functions.length > 0 && (
        <div className='flex flex-wrap gap-1'>
          {functions.map((func) => (
            <Button
              key={func.value}
              variant='ghost'
              size='sm'
              disabled={disabled}
              onClick={() => onChange(func.value)}
            >
              {func.label}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

function ConditionRow({
  condition,
  fields,
  fieldMap,
  onChange,
  onDelete,
  onAdd,
  canDelete,
  disabled,
  operatorLabels,
  fieldLang,
  t,
}: {
  condition: QueryBuilderCondition;
  fields: readonly KintoneFieldLike[];
  fieldMap: Map<string, KintoneFieldLike>;
  onChange: (id: string, updated: Partial<QueryBuilderCondition>) => void;
  onDelete: (id: string) => void;
  onAdd: () => void;
  canDelete: boolean;
  disabled?: boolean;
  operatorLabels: QueryBuilderOperatorLabel<QueryOperatorType>[];
  fieldLang: 'ja' | 'en';
  t: (key: QueryBuilderMessageKey) => string;
}) {
  const fieldType = fieldMap.get(condition.fieldCode)?.type;
  const availableOperators = useMemo(() => getOperatorsForQueryFieldType(fieldType), [fieldType]);
  const availableFunctions = useMemo(() => getFunctionsForQueryFieldType(fieldType), [fieldType]);
  const inputType = getQueryValueInputType(condition.operator);

  const operatorOptions = useMemo(
    () =>
      operatorLabels
        .filter((op) => availableOperators.includes(op.value))
        .map((op) => ({ value: op.value, label: op.label })),
    [operatorLabels, availableOperators]
  );

  const handleFieldChange = (fieldCode: string) => {
    const nextType = fieldMap.get(fieldCode)?.type;
    const nextOperators = getOperatorsForQueryFieldType(nextType);
    const nextOperator = nextOperators.includes(condition.operator)
      ? condition.operator
      : (nextOperators[0] ?? '=');
    onChange(condition.id, {
      fieldCode,
      operator: nextOperator,
      value: nextOperator === 'is' || nextOperator === 'is not' ? 'empty' : condition.value,
    });
  };

  const handleOperatorChange = (nextOperator: QueryOperatorType) => {
    const nextInputType = getQueryValueInputType(nextOperator);
    onChange(condition.id, {
      operator: nextOperator,
      value:
        nextInputType === 'empty'
          ? 'empty'
          : condition.operator === 'is' || condition.operator === 'is not'
            ? ''
            : condition.value,
    });
  };

  return (
    <div className='flex flex-wrap items-start gap-2'>
      <div className='min-w-52 flex-1'>
        <FieldCombobox
          fields={fields}
          value={condition.fieldCode}
          onChange={handleFieldChange}
          label={t('field')}
          lang={fieldLang}
          disabled={disabled}
        />
      </div>
      <SelectField
        label={t('operator')}
        value={condition.operator}
        options={operatorOptions}
        onChange={(event) => handleOperatorChange(event.currentTarget.value as QueryOperatorType)}
        width='md'
        disabled={disabled}
      />
      {inputType === 'multiText' && (
        <MultiValueInput
          value={condition.value}
          onChange={(value) => onChange(condition.id, { value })}
          functions={availableFunctions}
          disabled={disabled}
          t={t}
        />
      )}
      {inputType === 'text' && (
        <TextValueInput
          value={condition.value}
          onChange={(value) => onChange(condition.id, { value })}
          functions={availableFunctions}
          disabled={disabled}
          t={t}
        />
      )}
      <div className='flex shrink-0 items-center gap-1 pt-2'>
        <Tooltip content={t('addCondition')}>
          <IconButton aria-label={t('addCondition')} disabled={disabled} onClick={onAdd}>
            <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
          </IconButton>
        </Tooltip>
        {canDelete && (
          <Tooltip content={t('deleteCondition')}>
            <IconButton
              tone='destructive'
              aria-label={t('deleteCondition')}
              disabled={disabled}
              onClick={() => onDelete(condition.id)}
            >
              <Trash2 className='size-4' strokeWidth={1.75} aria-hidden='true' />
            </IconButton>
          </Tooltip>
        )}
      </div>
    </div>
  );
}

/**
 * kintone REST API クエリをビジュアルフォームまたは直接テキスト入力で編集する共通コンポーネント（Jotai 非依存）。
 */
export function QueryBuilder({
  value,
  onChange,
  fields,
  locale = 'ja',
  loading = false,
  error,
  disabled = false,
}: QueryBuilderProps) {
  const {
    locale: resolvedLocale,
    t,
    operatorLabels,
    rawPlaceholder,
  } = useMemo(() => getQueryBuilderI18n<QueryOperatorType>(locale), [locale]);
  const fieldLang: 'ja' | 'en' = resolvedLocale === 'en' ? 'en' : 'ja';

  const normalizedFields = useMemo(
    () => (Array.isArray(fields) ? fields : Object.values(fields)),
    [fields]
  );
  const fieldMap = useMemo(
    () => new Map(normalizedFields.map((field) => [field.code, field])),
    [normalizedFields]
  );

  const initialParsed = useMemo(() => parseKintoneQuery(value), [value]);
  const [mode, setMode] = useState<BuilderMode>(() =>
    value.trim() !== '' && initialParsed === null ? 'raw' : 'builder'
  );
  const [parseError, setParseError] = useState(() => value.trim() !== '' && initialParsed === null);
  const [builderState, setBuilderState] = useState<QueryBuilderState>(
    () => initialParsed ?? { groups: [] }
  );
  const [syncedValue, setSyncedValue] = useState<string>(value);

  // 外部から value が書き換えられた場合のみ再パースして同期する（純粋な state 比較で Concurrent 安全に保つ）
  if (syncedValue !== value) {
    setSyncedValue(value);
    const parsed = parseKintoneQuery(value);
    if (value.trim() !== '' && parsed === null) {
      setMode('raw');
      setParseError(true);
    } else {
      setBuilderState(parsed ?? { groups: [] });
      setParseError(false);
    }
  }

  const commitState = useCallback(
    (nextState: QueryBuilderState) => {
      const normalized = normalizeQueryBuilderState(nextState);
      setBuilderState(normalized);
      const nextQuery = buildKintoneQuery(normalized);
      setSyncedValue(nextQuery);
      onChange(nextQuery);
    },
    [onChange]
  );

  const handleModeChange = (nextMode: BuilderMode) => {
    if (nextMode === mode) return;
    if (nextMode === 'builder') {
      const parsed = parseKintoneQuery(value);
      if (value.trim() !== '' && parsed === null) {
        setParseError(true);
        return;
      }
      setBuilderState(parsed ?? { groups: [] });
      setParseError(false);
    } else {
      setParseError(false);
    }
    setMode(nextMode);
  };

  const handleUpdateGroup = (groupId: string, updated: Partial<QueryBuilderGroup>) => {
    commitState({
      groups: builderState.groups.map((group) =>
        group.id === groupId ? { ...group, ...updated } : group
      ),
    });
  };

  const handleDeleteGroup = (groupId: string) => {
    commitState({
      groups: builderState.groups.filter((group) => group.id !== groupId),
    });
  };

  const handleAddGroup = () => {
    commitState({
      groups: [
        ...builderState.groups,
        getNewQueryGroup(builderState.groups.length > 0 ? 'or' : undefined),
      ],
    });
  };

  const handleAddConditionToGroup = (groupId: string) => {
    commitState({
      groups: builderState.groups.map((group) =>
        group.id === groupId
          ? { ...group, conditions: [...group.conditions, getNewQueryCondition()] }
          : group
      ),
    });
  };

  const isMultiGroup = builderState.groups.length > 1;

  return (
    <Stack gap='sm'>
      <Inline justify='between' align='center' gap='sm' wrap>
        <SegmentedControl
          value={mode}
          onValueChange={handleModeChange}
          aria-label={t('rawLabel')}
          options={[
            { value: 'builder', label: t('builderMode') },
            { value: 'raw', label: t('rawMode') },
          ]}
        />
      </Inline>

      {parseError && mode === 'raw' && <Alert tone='warning'>{t('parseError')}</Alert>}
      {error && <Alert tone='destructive'>{error}</Alert>}

      {mode === 'raw' ? (
        <TextareaField
          label={t('rawLabel')}
          value={value}
          disabled={disabled}
          placeholder={rawPlaceholder}
          rows={3}
          onChange={(event) => {
            const nextQuery = event.currentTarget.value;
            setSyncedValue(nextQuery);
            onChange(nextQuery);
          }}
        />
      ) : loading ? (
        <Skeleton width='full' height='input' />
      ) : (
        <Stack gap='sm'>
          {builderState.groups.length === 0 ? (
            <div className='rounded-surface border border-hairline bg-surface-subtle p-4 text-sm text-fg-muted'>
              <Stack gap='sm'>
                <p className='m-0'>{t('noConditions')}</p>
                <div>
                  <Button
                    variant='outline'
                    size='sm'
                    disabled={disabled}
                    startIcon={<Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />}
                    onClick={handleAddGroup}
                  >
                    {t('addCondition')}
                  </Button>
                </div>
              </Stack>
            </div>
          ) : (
            builderState.groups.map((group, groupIndex) => (
              <Stack key={group.id} gap='xs'>
                {groupIndex > 0 && (
                  <div className='pl-2'>
                    <RadioGroup
                      orientation='horizontal'
                      name={`qb-group-join-${group.id}`}
                      aria-label={t('groupsJoin')}
                      value={group.joinWithPrevious ?? 'or'}
                      onValueChange={(next) =>
                        handleUpdateGroup(group.id, { joinWithPrevious: next as QueryLogicalJoin })
                      }
                    >
                      <Radio value='and' label='AND' disabled={disabled} />
                      <Radio value='or' label='OR' disabled={disabled} />
                    </RadioGroup>
                  </div>
                )}
                {(() => {
                  const content = (
                    <Stack gap='sm'>
                      {group.conditions.length > 1 && (
                        <Inline justify='between' align='center' gap='sm'>
                          <RadioGroup
                            orientation='horizontal'
                            name={`qb-inner-join-${group.id}`}
                            aria-label={t('groupJoin')}
                            value={group.innerJoin}
                            onValueChange={(next) =>
                              handleUpdateGroup(group.id, { innerJoin: next as QueryLogicalJoin })
                            }
                          >
                            <Radio value='and' label='AND' disabled={disabled} />
                            <Radio value='or' label='OR' disabled={disabled} />
                          </RadioGroup>
                          {isMultiGroup && (
                            <Tooltip content={t('deleteGroup')}>
                              <IconButton
                                tone='destructive'
                                size='sm'
                                aria-label={t('deleteGroup')}
                                disabled={disabled}
                                onClick={() => handleDeleteGroup(group.id)}
                              >
                                <Trash2 className='size-4' strokeWidth={1.75} aria-hidden='true' />
                              </IconButton>
                            </Tooltip>
                          )}
                        </Inline>
                      )}
                      {isMultiGroup && group.conditions.length === 1 && (
                        <div className='flex justify-end'>
                          <Tooltip content={t('deleteGroup')}>
                            <IconButton
                              tone='destructive'
                              size='sm'
                              aria-label={t('deleteGroup')}
                              disabled={disabled}
                              onClick={() => handleDeleteGroup(group.id)}
                            >
                              <Trash2 className='size-4' strokeWidth={1.75} aria-hidden='true' />
                            </IconButton>
                          </Tooltip>
                        </div>
                      )}
                      {group.conditions.map((condition) => (
                        <ConditionRow
                          key={condition.id}
                          condition={condition}
                          fields={normalizedFields}
                          fieldMap={fieldMap}
                          canDelete={isMultiGroup || group.conditions.length > 1}
                          disabled={disabled}
                          operatorLabels={operatorLabels}
                          fieldLang={fieldLang}
                          t={t}
                          onAdd={() => handleAddConditionToGroup(group.id)}
                          onDelete={(conditionId) => {
                            const nextConditions = group.conditions.filter(
                              (c) => c.id !== conditionId
                            );
                            if (nextConditions.length === 0) {
                              handleDeleteGroup(group.id);
                            } else {
                              handleUpdateGroup(group.id, { conditions: nextConditions });
                            }
                          }}
                          onChange={(conditionId, updated) => {
                            handleUpdateGroup(group.id, {
                              conditions: group.conditions.map((c) =>
                                c.id === conditionId ? { ...c, ...updated } : c
                              ),
                            });
                          }}
                        />
                      ))}
                    </Stack>
                  );
                  return isMultiGroup ? <Card padding='sm'>{content}</Card> : content;
                })()}
              </Stack>
            ))
          )}
          {builderState.groups.length > 0 && (
            <Inline gap='sm'>
              <Button
                variant='outline'
                size='sm'
                disabled={disabled}
                startIcon={<Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />}
                onClick={handleAddGroup}
              >
                {t('addGroup')}
              </Button>
            </Inline>
          )}
        </Stack>
      )}
    </Stack>
  );
}
