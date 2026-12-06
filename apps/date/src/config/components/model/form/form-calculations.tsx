import AddIcon from '@mui/icons-material/Add';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import DeleteIcon from '@mui/icons-material/Delete';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import {
  Alert,
  Button,
  FormControlLabel,
  IconButton,
  MenuItem,
  Radio,
  RadioGroup,
  Skeleton,
  TextField,
  Tooltip,
} from '@mui/material';
import { JotaiFieldSelect } from '@repo/jotai';
import { FieldConditionInput } from '@repo/kintone-react';
import { atom, useAtom, useAtomValue, useSetAtom } from 'jotai';
import { nanoid } from 'nanoid';
import { type FC, Suspense } from 'react';
import { basisDateFieldsAtom, conditionCandidateFieldsAtom } from '@/config/states/kintone';
import { calculationsAtom, unmatchedBehaviorAtom } from '@/config/states/plugin';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import { BASIS_TYPES, getNewCalculation, getNewMatchCondition } from '@/lib/plugin';
import type {
  ConditionLogic,
  DateCalculation,
  FieldConditionValue,
  UnmatchedBehavior,
} from '@/schema/plugin-config';
import { CalculationAdjustmentsForm, formatAdjustmentSummary } from './form-adjustments';

/** 計算カードの開閉状態（キー: calculation.id）。未登録のIDは既定ルールで判定する */
const expandedCalculationMapAtom = atom<Record<string, boolean>>({});

const toggleCalculationExpandedAtom = atom(
  null,
  (get, set, params: { id: string; currentExpanded: boolean }) => {
    const prev = get(expandedCalculationMapAtom);
    set(expandedCalculationMapAtom, {
      ...prev,
      [params.id]: !params.currentExpanded,
    });
  }
);

const addCalculationAtom = atom(null, (get, set) => {
  const newCalculation = getNewCalculation();
  set(calculationsAtom, [...get(calculationsAtom), newCalculation]);
  set(expandedCalculationMapAtom, {
    ...get(expandedCalculationMapAtom),
    [newCalculation.id]: true,
  });
});

const duplicateCalculationAtom = atom(null, (get, set, index: number) => {
  const calculations = get(calculationsAtom);
  const source = calculations[index];
  if (!source) return;
  const duplicated: DateCalculation = {
    ...source,
    id: nanoid(),
    matchConditions: source.matchConditions.map((mc) => ({ ...mc })),
    adjustments: source.adjustments.map((adj) => ({ ...adj })),
  };
  set(calculationsAtom, calculations.toSpliced(index + 1, 0, duplicated));
  set(expandedCalculationMapAtom, {
    ...get(expandedCalculationMapAtom),
    [duplicated.id]: true,
  });
});

const deleteCalculationAtom = atom(null, (get, set, index: number) => {
  const calculations = get(calculationsAtom);
  if (calculations.length <= 1) return;
  set(
    calculationsAtom,
    calculations.filter((_, i) => i !== index)
  );
});

const moveCalculationAtom = atom(null, (get, set, params: { index: number; delta: -1 | 1 }) => {
  const { index, delta } = params;
  const calculations = get(calculationsAtom);
  const targetIndex = index + delta;
  if (targetIndex < 0 || targetIndex >= calculations.length) return;
  const next = [...calculations];
  const [moved] = next.splice(index, 1);
  if (!moved) return;
  next.splice(targetIndex, 0, moved);
  set(calculationsAtom, next);
});

const updateCalculationAtom = atom(
  null,
  (get, set, params: { index: number; patch: Partial<DateCalculation> }) => {
    const calculations = get(calculationsAtom);
    const current = calculations[params.index];
    if (!current) return;
    set(calculationsAtom, calculations.toSpliced(params.index, 1, { ...current, ...params.patch }));
  }
);

const isUnconditionalCalculation = (calculation: DateCalculation): boolean => {
  const { matchConditions, matchConditionLogic } = calculation;
  if (matchConditions.length === 0) {
    return true;
  }
  return matchConditionLogic === 'or'
    ? matchConditions.some((mc) => mc.conditionType === 'always')
    : matchConditions.every((mc) => mc.conditionType === 'always');
};

const formatMatchConditionSummary = (calculation: DateCalculation): string => {
  if (isUnconditionalCalculation(calculation)) {
    return t('config.condition.calculations.matchConditions.always');
  }
  const { matchConditions, matchConditionLogic } = calculation;
  const activeCount = matchConditions.filter((mc) => mc.conditionType !== 'always').length;
  const logicSuffix = activeCount > 1 ? ` (${matchConditionLogic.toUpperCase()})` : '';
  return `${activeCount}${t('config.condition.calculations.matchConditions.summaryCount')}${logicSuffix}`;
};

const formatCalculationSummary = (calculation: DateCalculation): string => {
  const basisSummary =
    calculation.basisType === 'currentDate'
      ? BASIS_TYPES[0].label
      : calculation.basisFieldCode || t('config.condition.basisFieldCode.label');
  const adjustmentsSummary = calculation.adjustments.map(formatAdjustmentSummary).join(' → ');
  return adjustmentsSummary ? `${basisSummary} / ${adjustmentsSummary}` : basisSummary;
};

type MatchConditionsEditorProps = {
  matchConditions: FieldConditionValue[];
  matchConditionLogic: ConditionLogic;
  onChangeConditions: (next: FieldConditionValue[]) => void;
  onChangeLogic: (next: ConditionLogic) => void;
};

const MatchConditionsEditorContent: FC<MatchConditionsEditorProps> = ({
  matchConditions,
  matchConditionLogic,
  onChangeConditions,
  onChangeLogic,
}) => {
  const fields = useAtomValue(conditionCandidateFieldsAtom);

  const addCondition = (index: number) => {
    onChangeConditions(matchConditions.toSpliced(index, 0, getNewMatchCondition()));
  };

  const updateCondition = (index: number, nextCondition: FieldConditionValue) => {
    onChangeConditions(matchConditions.toSpliced(index, 1, nextCondition));
  };

  const deleteCondition = (index: number) => {
    onChangeConditions(matchConditions.filter((_, i) => i !== index));
  };

  if (matchConditions.length === 0) {
    return (
      <div className='flex flex-wrap items-center gap-3'>
        <span className='text-sm text-muted-foreground'>
          {t('config.condition.calculations.matchConditions.always')}
        </span>
        <Button
          variant='outlined'
          size='small'
          startIcon={<AddIcon fontSize='small' />}
          onClick={() => addCondition(0)}
        >
          {t('config.condition.calculations.matchConditions.add')}
        </Button>
      </div>
    );
  }

  return (
    <div className='flex flex-col gap-3'>
      {matchConditions.length > 1 && (
        <TextField
          select
          label={t('config.condition.calculations.matchConditions.logic')}
          value={matchConditionLogic}
          sx={{ width: 280, maxWidth: '100%' }}
          onChange={(e) => onChangeLogic(e.target.value as ConditionLogic)}
        >
          <MenuItem value='and'>
            {t('config.condition.calculations.matchConditions.logic.and')}
          </MenuItem>
          <MenuItem value='or'>
            {t('config.condition.calculations.matchConditions.logic.or')}
          </MenuItem>
        </TextField>
      )}
      {matchConditions.map((matchCondition, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: 適用条件はインデックス単位で追加・更新・削除するため
        <div key={i} className='flex flex-wrap items-start gap-3'>
          <FieldConditionInput
            fields={fields}
            value={matchCondition}
            lang={LANGUAGE}
            onChange={(nextCondition) => updateCondition(i, nextCondition)}
          />
          <div className='flex items-center gap-1 pt-1'>
            <Tooltip title={t('config.condition.calculations.matchConditions.add')}>
              <IconButton
                size='small'
                aria-label={t('config.condition.calculations.matchConditions.add')}
                onClick={() => addCondition(i + 1)}
              >
                <AddIcon fontSize='small' />
              </IconButton>
            </Tooltip>
            <Tooltip title={t('config.condition.calculations.matchConditions.delete')}>
              <IconButton
                size='small'
                aria-label={t('config.condition.calculations.matchConditions.delete')}
                onClick={() => deleteCondition(i)}
              >
                <DeleteIcon fontSize='small' />
              </IconButton>
            </Tooltip>
          </div>
        </div>
      ))}
    </div>
  );
};

const MatchConditionsEditor: FC<MatchConditionsEditorProps> = (props) => (
  <Suspense fallback={<Skeleton variant='rounded' width={480} height={56} />}>
    <MatchConditionsEditorContent {...props} />
  </Suspense>
);

type CalculationCardProps = {
  calculation: DateCalculation;
  index: number;
  total: number;
};

const CalculationCard: FC<CalculationCardProps> = ({ calculation, index, total }) => {
  const expandedMap = useAtomValue(expandedCalculationMapAtom);
  const toggleExpanded = useSetAtom(toggleCalculationExpandedAtom);
  const moveCalculation = useSetAtom(moveCalculationAtom);
  const duplicateCalculation = useSetAtom(duplicateCalculationAtom);
  const deleteCalculation = useSetAtom(deleteCalculationAtom);
  const updateCalculation = useSetAtom(updateCalculationAtom);

  const isExpanded = expandedMap[calculation.id] ?? (total === 1 || index === 0);
  const title =
    calculation.label.trim() || `${t('config.condition.calculations.defaultLabel')}${index + 1}`;
  const isUnconditional = isUnconditionalCalculation(calculation);
  const shadowsSubsequent = isUnconditional && index < total - 1;

  return (
    <div className='rounded-md border border-border bg-background'>
      <div className='flex items-center gap-2 px-3 py-2.5'>
        <button
          type='button'
          aria-expanded={isExpanded}
          className='flex min-w-0 flex-1 items-center gap-3 rounded text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
          onClick={() => toggleExpanded({ id: calculation.id, currentExpanded: isExpanded })}
        >
          <ExpandMoreIcon
            fontSize='small'
            className={`shrink-0 text-muted-foreground transition-transform ${
              isExpanded ? 'rotate-180' : ''
            }`}
          />
          <span className='inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded bg-muted px-1.5 text-xs font-medium text-muted-foreground'>
            {index + 1}
          </span>
          <div className='min-w-0 flex-1'>
            <div className='flex flex-wrap items-center gap-2'>
              <span className='font-medium text-foreground'>{title}</span>
              <span
                className={`inline-flex items-center rounded px-2 py-0.5 text-xs ${
                  !isUnconditional ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
                }`}
              >
                {formatMatchConditionSummary(calculation)}
              </span>
            </div>
            <div className='mt-0.5 truncate text-xs text-muted-foreground'>
              {formatCalculationSummary(calculation)}
            </div>
          </div>
        </button>

        <div className='flex shrink-0 items-center gap-0.5'>
          {total > 1 && (
            <>
              <Tooltip title={t('config.condition.calculations.moveUp')}>
                <span>
                  <IconButton
                    size='small'
                    aria-label={t('config.condition.calculations.moveUp')}
                    disabled={index === 0}
                    onClick={() => moveCalculation({ index, delta: -1 })}
                  >
                    <ArrowUpwardIcon fontSize='small' />
                  </IconButton>
                </span>
              </Tooltip>
              <Tooltip title={t('config.condition.calculations.moveDown')}>
                <span>
                  <IconButton
                    size='small'
                    aria-label={t('config.condition.calculations.moveDown')}
                    disabled={index === total - 1}
                    onClick={() => moveCalculation({ index, delta: 1 })}
                  >
                    <ArrowDownwardIcon fontSize='small' />
                  </IconButton>
                </span>
              </Tooltip>
            </>
          )}
          <Tooltip title={t('config.condition.calculations.duplicate')}>
            <IconButton
              size='small'
              aria-label={t('config.condition.calculations.duplicate')}
              onClick={() => duplicateCalculation(index)}
            >
              <ContentCopyIcon fontSize='small' />
            </IconButton>
          </Tooltip>
          {total > 1 && (
            <Tooltip title={t('config.condition.calculations.delete')}>
              <IconButton
                size='small'
                aria-label={t('config.condition.calculations.delete')}
                onClick={() => deleteCalculation(index)}
              >
                <DeleteIcon fontSize='small' />
              </IconButton>
            </Tooltip>
          )}
        </div>
      </div>

      {shadowsSubsequent && (
        <div className='px-3 pb-2.5'>
          <Alert severity='warning'>
            {t('config.condition.calculations.matchConditions.shadowingWarning')}
          </Alert>
        </div>
      )}

      {isExpanded && (
        <div className='flex flex-col gap-6 border-t border-border px-4 py-4'>
          <div>
            <TextField
              label={t('config.condition.calculations.label.field')}
              placeholder={t('config.condition.calculations.label.placeholder')}
              value={calculation.label}
              sx={{ width: 320, maxWidth: '100%' }}
              onChange={(e) => updateCalculation({ index, patch: { label: e.target.value } })}
            />
          </div>

          <div className='flex flex-col gap-2'>
            <div className='text-sm font-medium text-foreground'>
              {t('config.condition.calculations.matchConditions.title')}
            </div>
            <p className='text-xs text-muted-foreground'>
              {t('config.condition.calculations.matchConditions.description')}
            </p>
            <div className='pt-1'>
              <MatchConditionsEditor
                matchConditions={calculation.matchConditions}
                matchConditionLogic={calculation.matchConditionLogic}
                onChangeConditions={(matchConditions) =>
                  updateCalculation({ index, patch: { matchConditions } })
                }
                onChangeLogic={(matchConditionLogic) =>
                  updateCalculation({ index, patch: { matchConditionLogic } })
                }
              />
            </div>
          </div>

          <div className='flex flex-col gap-2'>
            <div className='text-sm font-medium text-foreground'>
              {t('config.condition.basisType.title')}
            </div>
            <p className='text-xs text-muted-foreground'>
              {t('config.condition.basisType.description')}
            </p>
            <RadioGroup
              row
              value={calculation.basisType}
              onChange={(e) =>
                updateCalculation({
                  index,
                  patch: { basisType: e.target.value as DateCalculation['basisType'] },
                })
              }
            >
              {BASIS_TYPES.map(({ label, value }) => (
                <FormControlLabel key={value} value={value} control={<Radio />} label={label} />
              ))}
            </RadioGroup>
            {calculation.basisType === 'field' && (
              <div className='pt-1'>
                <JotaiFieldSelect
                  fieldPropertiesAtom={basisDateFieldsAtom}
                  fieldCode={calculation.basisFieldCode}
                  onChange={(basisFieldCode) =>
                    updateCalculation({ index, patch: { basisFieldCode } })
                  }
                  label={t('config.condition.basisFieldCode.label')}
                />
              </div>
            )}
          </div>

          <div className='flex flex-col gap-2'>
            <div className='text-sm font-medium text-foreground'>
              {t('config.condition.adjustments.title')}
            </div>
            <p className='text-xs text-muted-foreground'>
              {t('config.condition.adjustments.description')}
            </p>
            <div className='pt-1'>
              <CalculationAdjustmentsForm
                adjustments={calculation.adjustments}
                onChange={(adjustments) => updateCalculation({ index, patch: { adjustments } })}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const UnmatchedBehaviorSelect: FC = () => {
  const [behavior, setBehavior] = useAtom(unmatchedBehaviorAtom);

  return (
    <TextField
      select
      label={t('config.condition.calculations.unmatchedBehavior.title')}
      value={behavior}
      sx={{ width: 320, maxWidth: '100%' }}
      onChange={(e) => setBehavior(e.target.value as UnmatchedBehavior)}
    >
      <MenuItem value='keep'>{t('config.condition.calculations.unmatchedBehavior.keep')}</MenuItem>
      <MenuItem value='clear'>
        {t('config.condition.calculations.unmatchedBehavior.clear')}
      </MenuItem>
    </TextField>
  );
};

export default function CalculationsForm() {
  const calculations = useAtomValue(calculationsAtom);
  const addCalculation = useSetAtom(addCalculationAtom);
  const hasConditionalCalculation = calculations.some((calc) => !isUnconditionalCalculation(calc));

  return (
    <div className='flex flex-col gap-4'>
      <div className='flex flex-col gap-3'>
        {calculations.map((calculation, index) => (
          <CalculationCard
            key={calculation.id}
            calculation={calculation}
            index={index}
            total={calculations.length}
          />
        ))}
      </div>

      <div className='flex flex-wrap items-center gap-4'>
        <Button variant='outlined' startIcon={<AddIcon />} onClick={() => addCalculation()}>
          {t('config.condition.calculations.add')}
        </Button>
      </div>

      {hasConditionalCalculation && (
        <div className='pt-2'>
          <UnmatchedBehaviorSelect />
        </div>
      )}
    </div>
  );
}
