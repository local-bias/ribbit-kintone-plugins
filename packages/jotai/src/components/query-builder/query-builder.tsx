import styled from '@emotion/styled';
import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import {
  Alert,
  Button,
  Chip,
  FormControl,
  FormControlLabel,
  IconButton,
  InputLabel,
  MenuItem,
  Radio,
  RadioGroup,
  Select,
  Skeleton,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { type Atom, type PrimitiveAtom, useAtom, useAtomValue } from 'jotai';
import React, { memo, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { JotaiFieldSelect } from '../field-select';
import type { QueryBuilderLocale, QueryBuilderMessageKey, QueryBuilderOperatorLabel } from './i18n';
import { getQueryBuilderI18n } from './i18n';
import { QueryBuilderModeToggle } from './mode-toggle';
import {
  type BuilderState,
  buildQuery,
  getBuilderStateFromQuery,
  getFunctionsForFieldType,
  getNewGroup,
  getNewQueryCondition,
  getOperatorsForFieldType,
  getValueInputType,
  type KintoneFunction,
  type LogicalJoin,
  normalizeBuilderState,
  type OperatorType,
  parseQuery,
  type QueryCondition,
  type QueryGroup,
} from './query-parser';

type BuilderModeValue = 'builder' | 'raw';

type OperatorLabel = QueryBuilderOperatorLabel<OperatorType>;

export interface QueryBuilderProps {
  queryAtom: PrimitiveAtom<string>;
  fieldsAtom: Atom<kintoneAPI.FieldProperty[] | Promise<kintoneAPI.FieldProperty[]>>;
  locale: QueryBuilderLocale | string;
}

interface MultiValueInputProps {
  value: string;
  onChange: (value: string) => void;
  functions: KintoneFunction[];
  t: (key: QueryBuilderMessageKey) => string;
}

interface TextValueInputProps {
  value: string;
  onChange: (value: string) => void;
  functions: KintoneFunction[];
  t: (key: QueryBuilderMessageKey) => string;
}

interface ConditionRowComponentProps {
  condition: QueryCondition;
  fieldsAtom: Atom<kintoneAPI.FieldProperty[] | Promise<kintoneAPI.FieldProperty[]>>;
  onChange: (id: string, updated: Partial<QueryCondition>) => void;
  onDelete: (id: string) => void;
  onAdd: () => void;
  canDelete: boolean;
  operatorLabels: OperatorLabel[];
  t: (key: QueryBuilderMessageKey) => string;
}

interface GroupComponentProps {
  group: QueryGroup;
  fieldsAtom: Atom<kintoneAPI.FieldProperty[] | Promise<kintoneAPI.FieldProperty[]>>;
  isMultiGroup: boolean;
  onChange: (groupId: string, updated: Partial<QueryGroup>) => void;
  onDeleteGroup: (groupId: string) => void;
  operatorLabels: OperatorLabel[];
  t: (key: QueryBuilderMessageKey) => string;
}

interface BuilderModeProps {
  queryAtom: PrimitiveAtom<string>;
  fieldsAtom: Atom<kintoneAPI.FieldProperty[] | Promise<kintoneAPI.FieldProperty[]>>;
  operatorLabels: OperatorLabel[];
  t: (key: QueryBuilderMessageKey) => string;
}

interface RawModeProps {
  queryAtom: PrimitiveAtom<string>;
  t: (key: QueryBuilderMessageKey) => string;
  placeholder: string;
}

const BuilderContainer = styled('div')`
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
  max-width: 800px;
`;

const ConditionRow = styled('div')`
  display: flex;
  align-items: flex-start;
  gap: 8px;
  flex-wrap: wrap;
`;

const ModeToggle = styled('div')`
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
`;

const GroupJoinControl = styled('div')`
  display: flex;
  align-items: center;
  gap: 8px;
  padding-left: 8px;
  margin-top: -4px;
  margin-bottom: -4px;
`;

const JoinLabel = styled(Typography)`
  font-size: 12px;
  font-weight: 600;
  color: #666;
  padding-left: 8px;
  margin-top: -4px;
  margin-bottom: -4px;
  text-transform: uppercase;
`;

const GroupContainer = styled('div')<{ isMultiGroup: boolean }>`
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: ${({ isMultiGroup }) => (isMultiGroup ? '12px' : '0')};
  border: ${({ isMultiGroup }) => (isMultiGroup ? '1px solid #e0e0e0' : 'none')};
  border-radius: ${({ isMultiGroup }) => (isMultiGroup ? '8px' : '0')};
  background: ${({ isMultiGroup }) => (isMultiGroup ? '#fafafa' : 'transparent')};
`;

const GroupHeader = styled('div')`
  display: flex;
  align-items: center;
  justify-content: space-between;
`;

function MultiValueInput({ value, onChange, functions, t }: MultiValueInputProps) {
  const values = value
    .split('\n')
    .map((entry) => entry.trim())
    .filter(Boolean);
  const [inputValue, setInputValue] = useState('');

  const handleAdd = useCallback(() => {
    if (!inputValue.trim()) return;
    const newValues = [...values, inputValue.trim()];
    onChange(newValues.join('\n'));
    setInputValue('');
  }, [inputValue, onChange, values]);

  const handleDelete = useCallback(
    (index: number) => {
      const newValues = values.filter((_, valueIndex) => valueIndex !== index);
      onChange(newValues.join('\n'));
    },
    [onChange, values]
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        handleAdd();
      }
    },
    [handleAdd]
  );

  const handleFunctionClick = useCallback(
    (func: KintoneFunction) => {
      const newValues = [...values, func.value];
      onChange(newValues.join('\n'));
    },
    [onChange, values]
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 200, flex: 1 }}>
      <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
        <TextField
          value={inputValue}
          onChange={(event) => setInputValue(event.target.value)}
          onKeyDown={handleKeyDown}
          label={t('value')}
          variant='outlined'
          sx={{ flex: 1 }}
          placeholder={t('inPlaceholder')}
        />
        <Button size='large' variant='outlined' onClick={handleAdd} disabled={!inputValue.trim()}>
          {t('addValue')}
        </Button>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
        {values.map((entry, index) => (
          <Chip
            key={`${entry}-${index}`}
            label={entry}
            size='small'
            onDelete={() => handleDelete(index)}
          />
        ))}
      </div>
      {functions.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 2 }}>
          {functions.map((func) => (
            <Chip
              key={func.value}
              label={func.label}
              size='small'
              variant='outlined'
              color='primary'
              onClick={() => handleFunctionClick(func)}
              sx={{ cursor: 'pointer' }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function TextValueInput({ value, onChange, functions, t }: TextValueInputProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 160, flex: 1 }}>
      <TextField
        value={value}
        onChange={(event) => onChange(event.target.value)}
        label={t('value')}
        variant='outlined'
        sx={{ width: '100%' }}
      />
      {functions.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {functions.map((func) => (
            <Chip
              key={func.value}
              label={func.label}
              size='small'
              variant='outlined'
              color='primary'
              onClick={() => onChange(func.value)}
              sx={{ cursor: 'pointer' }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ConditionRowComponent({
  condition,
  fieldsAtom,
  onChange,
  onDelete,
  onAdd,
  canDelete,
  operatorLabels,
  t,
}: ConditionRowComponentProps) {
  const fields = useAtomValue(fieldsAtom);
  const selectedField = useMemo(
    () => fields.find((field) => field.code === condition.fieldCode) ?? null,
    [condition.fieldCode, fields]
  );

  const fieldType = selectedField?.type;

  const availableOperators = useMemo(() => {
    const allowed = getOperatorsForFieldType(fieldType);
    return operatorLabels.filter((operator) => allowed.includes(operator.value));
  }, [fieldType, operatorLabels]);

  const functions = useMemo(() => getFunctionsForFieldType(fieldType), [fieldType]);
  const valueInputType = getValueInputType(condition.operator);

  const handleFieldChange = useCallback(
    (fieldCode: string) => {
      const field = fields.find((entry) => entry.code === fieldCode);
      const allowed = getOperatorsForFieldType(field?.type);
      const updates: Partial<QueryCondition> = { fieldCode };
      if (!allowed.includes(condition.operator)) {
        updates.operator = allowed[0];
        updates.value = '';
      }
      onChange(condition.id, updates);
    },
    [condition.id, condition.operator, fields, onChange]
  );

  const handleOperatorChange = useCallback(
    (operator: OperatorType) => {
      const updates: Partial<QueryCondition> = { operator };
      const newInputType = getValueInputType(operator);
      const oldInputType = getValueInputType(condition.operator);
      if (newInputType !== oldInputType) {
        updates.value = newInputType === 'empty' ? 'empty' : '';
      }
      onChange(condition.id, updates);
    },
    [condition.id, condition.operator, onChange]
  );

  return (
    <ConditionRow>
      <JotaiFieldSelect
        fieldPropertiesAtom={fieldsAtom}
        fieldCode={condition.fieldCode}
        onChange={handleFieldChange}
        label={t('field')}
        sx={{ minWidth: 200, flex: 1 }}
      />
      <FormControl sx={{ minWidth: 180 }}>
        <InputLabel>{t('operator')}</InputLabel>
        <Select
          value={
            availableOperators.some((operator) => operator.value === condition.operator)
              ? condition.operator
              : ''
          }
          label={t('operator')}
          onChange={(event) => handleOperatorChange(event.target.value as OperatorType)}
        >
          {availableOperators.map((operator) => (
            <MenuItem key={operator.value} value={operator.value}>
              {operator.label}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      {valueInputType === 'empty' ? (
        <Typography
          variant='body2'
          color='textSecondary'
          sx={{ minWidth: 60, fontStyle: 'italic' }}
        >
          empty
        </Typography>
      ) : valueInputType === 'multiText' ? (
        <MultiValueInput
          value={condition.value}
          onChange={(value) => onChange(condition.id, { value })}
          functions={functions}
          t={t}
        />
      ) : (
        <TextValueInput
          value={condition.value}
          onChange={(value) => onChange(condition.id, { value })}
          functions={functions}
          t={t}
        />
      )}
      <Tooltip title={t('addCondition')}>
        <IconButton size='small' onClick={onAdd}>
          <AddIcon fontSize='small' />
        </IconButton>
      </Tooltip>
      {canDelete && (
        <Tooltip title={t('deleteCondition')}>
          <IconButton size='small' onClick={() => onDelete(condition.id)}>
            <DeleteIcon fontSize='small' />
          </IconButton>
        </Tooltip>
      )}
    </ConditionRow>
  );
}

function GroupComponent({
  group,
  fieldsAtom,
  isMultiGroup,
  onChange,
  onDeleteGroup,
  operatorLabels,
  t,
}: GroupComponentProps) {
  const showInnerJoinControls = group.conditions.length > 1;
  const showHeader = showInnerJoinControls || isMultiGroup;

  const handleConditionChange = useCallback(
    (conditionId: string, updated: Partial<QueryCondition>) => {
      const newConditions = group.conditions.map((condition) =>
        condition.id === conditionId ? { ...condition, ...updated } : condition
      );
      onChange(group.id, { conditions: newConditions });
    },
    [group.conditions, group.id, onChange]
  );

  const handleConditionDelete = useCallback(
    (conditionId: string) => {
      const newConditions = group.conditions.filter((condition) => condition.id !== conditionId);
      if (newConditions.length === 0) {
        onDeleteGroup(group.id);
      } else {
        onChange(group.id, { conditions: newConditions });
      }
    },
    [group.conditions, group.id, onChange, onDeleteGroup]
  );

  const handleConditionAdd = useCallback(() => {
    onChange(group.id, {
      conditions: [...group.conditions, getNewQueryCondition()],
    });
  }, [group.conditions, group.id, onChange]);

  const handleInnerJoinChange = useCallback(
    (join: LogicalJoin) => {
      onChange(group.id, { innerJoin: join });
    },
    [group.id, onChange]
  );

  return (
    <GroupContainer isMultiGroup={isMultiGroup}>
      {showHeader && (
        <GroupHeader>
          {showInnerJoinControls ? (
            <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
              <Typography variant='caption' color='textSecondary'>
                {t('groupJoin')}:
              </Typography>
              <Button
                size='small'
                variant={group.innerJoin === 'and' ? 'contained' : 'outlined'}
                onClick={() => handleInnerJoinChange('and')}
                sx={{ minWidth: 50, textTransform: 'none', fontSize: '11px' }}
              >
                AND
              </Button>
              <Button
                size='small'
                variant={group.innerJoin === 'or' ? 'contained' : 'outlined'}
                onClick={() => handleInnerJoinChange('or')}
                sx={{ minWidth: 50, textTransform: 'none', fontSize: '11px' }}
              >
                OR
              </Button>
            </div>
          ) : (
            <div />
          )}
          {isMultiGroup && (
            <Tooltip title={t('deleteGroup')}>
              <IconButton size='small' onClick={() => onDeleteGroup(group.id)}>
                <DeleteIcon fontSize='small' />
              </IconButton>
            </Tooltip>
          )}
        </GroupHeader>
      )}
      {group.conditions.map((condition, index) => (
        <React.Fragment key={condition.id}>
          {index > 0 && <JoinLabel>{group.innerJoin.toUpperCase()}</JoinLabel>}
          <Suspense fallback={<Skeleton variant='rectangular' height={60} />}>
            <ConditionRowComponent
              condition={condition}
              fieldsAtom={fieldsAtom}
              onChange={handleConditionChange}
              onDelete={handleConditionDelete}
              onAdd={handleConditionAdd}
              canDelete={group.conditions.length > 1 || isMultiGroup}
              operatorLabels={operatorLabels}
              t={t}
            />
          </Suspense>
        </React.Fragment>
      ))}
    </GroupContainer>
  );
}

function BuilderMode({ queryAtom, fieldsAtom, operatorLabels, t }: BuilderModeProps) {
  const [query, setQuery] = useAtom(queryAtom);
  const [state, setState] = useState<BuilderState>(() => getBuilderStateFromQuery(query));
  const stateRef = useRef(state);
  const lastCommittedQueryRef = useRef(query);
  stateRef.current = state;

  useEffect(() => {
    if (query === lastCommittedQueryRef.current) {
      return;
    }

    const nextState = getBuilderStateFromQuery(query);
    stateRef.current = nextState;
    setState(nextState);
    lastCommittedQueryRef.current = query;
  }, [query]);

  const isMultiGroup = state.groups.length > 1;

  const commitState = useCallback(
    (updater: (prev: BuilderState) => BuilderState) => {
      const nextState = normalizeBuilderState(updater(stateRef.current));
      const nextQuery = buildQuery(nextState);
      stateRef.current = nextState;
      setState(nextState);
      lastCommittedQueryRef.current = nextQuery;
      setQuery(nextQuery);
    },
    [setQuery]
  );

  const handleGroupChange = useCallback(
    (groupId: string, updated: Partial<QueryGroup>) => {
      commitState((prev) => ({
        ...prev,
        groups: prev.groups.map((group) =>
          group.id === groupId ? { ...group, ...updated } : group
        ),
      }));
    },
    [commitState]
  );

  const handleGroupDelete = useCallback(
    (groupId: string) => {
      commitState((prev) => ({
        ...prev,
        groups: prev.groups.filter((group) => group.id !== groupId),
      }));
    },
    [commitState]
  );

  const handleAddGroup = useCallback(() => {
    commitState((prev) => ({
      ...prev,
      groups: [...prev.groups, getNewGroup('or')],
    }));
  }, [commitState]);

  const handleAddCondition = useCallback(() => {
    commitState((prev) => {
      if (prev.groups.length === 0) {
        return {
          ...prev,
          groups: [getNewGroup()],
        };
      }

      return {
        ...prev,
        groups: prev.groups.map((group, index) =>
          index === prev.groups.length - 1
            ? { ...group, conditions: [...group.conditions, getNewQueryCondition()] }
            : group
        ),
      };
    });
  }, [commitState]);

  const handleGroupJoinChange = useCallback(
    (groupId: string, join: LogicalJoin) => {
      commitState((prev) => ({
        ...prev,
        groups: prev.groups.map((group) =>
          group.id === groupId ? { ...group, joinWithPrevious: join } : group
        ),
      }));
    },
    [commitState]
  );

  if (state.groups.length === 0) {
    return (
      <BuilderContainer>
        <Typography variant='body2' color='textSecondary' sx={{ fontStyle: 'italic' }}>
          {t('noConditions')}
        </Typography>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button
            variant='outlined'
            size='small'
            startIcon={<AddIcon />}
            onClick={handleAddCondition}
          >
            {t('addCondition')}
          </Button>
        </div>
      </BuilderContainer>
    );
  }

  return (
    <BuilderContainer>
      {state.groups.map((group, index) => (
        <React.Fragment key={group.id}>
          {index > 0 && (
            <GroupJoinControl>
              <Typography variant='caption' color='textSecondary'>
                {t('groupsJoin')}:
              </Typography>
              <RadioGroup
                row
                value={group.joinWithPrevious ?? 'or'}
                onChange={(event) =>
                  handleGroupJoinChange(group.id, event.target.value as LogicalJoin)
                }
              >
                <FormControlLabel
                  value='and'
                  control={<Radio size='small' />}
                  label='AND'
                  sx={{ mr: 1 }}
                />
                <FormControlLabel value='or' control={<Radio size='small' />} label='OR' />
              </RadioGroup>
            </GroupJoinControl>
          )}
          <GroupComponent
            group={group}
            fieldsAtom={fieldsAtom}
            isMultiGroup={isMultiGroup}
            onChange={handleGroupChange}
            onDeleteGroup={handleGroupDelete}
            operatorLabels={operatorLabels}
            t={t}
          />
        </React.Fragment>
      ))}
      <div style={{ display: 'flex', gap: 8 }}>
        <Button
          variant='outlined'
          size='small'
          startIcon={<AddIcon />}
          onClick={handleAddCondition}
        >
          {t('addCondition')}
        </Button>
        <Button variant='outlined' size='small' color='secondary' onClick={handleAddGroup}>
          {t('addGroup')}
        </Button>
      </div>
    </BuilderContainer>
  );
}

function RawMode({ queryAtom, t, placeholder }: RawModeProps) {
  const [query, setQuery] = useAtom(queryAtom);

  return (
    <TextField
      value={query}
      onChange={(event) => setQuery(event.target.value)}
      label={t('rawLabel')}
      placeholder={placeholder}
      variant='outlined'
      multiline
      minRows={1}
      maxRows={4}
      sx={{ width: 600 }}
    />
  );
}

function QueryBuilder({ queryAtom, fieldsAtom, locale }: QueryBuilderProps) {
  const query = useAtomValue(queryAtom);
  const { operatorLabels, rawPlaceholder, t } = useMemo(
    () => getQueryBuilderI18n<OperatorType>(locale),
    [locale]
  );

  const [isRawMode, setIsRawMode] = useState<boolean>(() => {
    const trimmed = query.trim();
    if (!trimmed) return false;
    return parseQuery(trimmed) === null;
  });

  const modeValue: BuilderModeValue = isRawMode ? 'raw' : 'builder';

  const handleToggle = useCallback(
    (_: React.MouseEvent<HTMLElement>, nextMode: BuilderModeValue | null) => {
      if (!nextMode) {
        return;
      }
      setIsRawMode(nextMode === 'raw');
    },
    []
  );

  return (
    <div>
      <ModeToggle>
        <QueryBuilderModeToggle modeValue={modeValue} handleToggle={handleToggle} t={t} />
      </ModeToggle>
      {isRawMode ? (
        <RawMode queryAtom={queryAtom} t={t} placeholder={rawPlaceholder} />
      ) : (
        <ErrorBoundary
          FallbackComponent={({ error }) => (
            <Alert severity='error'>
              {t('parseError')}
              <Typography variant='caption' sx={{ mt: 1, whiteSpace: 'pre-wrap' }}>
                {error instanceof Error ? error.message : String(error)}
              </Typography>
            </Alert>
          )}
        >
          <BuilderMode
            queryAtom={queryAtom}
            fieldsAtom={fieldsAtom}
            operatorLabels={operatorLabels}
            t={t}
          />
        </ErrorBoundary>
      )}
    </div>
  );
}

export default memo(QueryBuilder);
