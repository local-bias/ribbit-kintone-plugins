import {
  Alert,
  Badge,
  Button,
  CollapsibleCard,
  FieldCombobox,
  FieldConditionInput,
  IconButton,
  Inline,
  SegmentedControl,
  Skeleton,
  Stack,
  TextField,
} from '@repo/design-system';
import { atom, useAtom, useAtomValue, useSetAtom } from 'jotai';
import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from 'lucide-react';
import { nanoid } from 'nanoid';
import { type FC, Suspense } from 'react';
import {
  basisDateFieldComboboxItemsAtom,
  conditionCandidateFieldsAtom,
} from '@/config/states/kintone';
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

const setCalculationExpandedAtom = atom(
  null,
  (get, set, params: { id: string; expanded: boolean }) => {
    const prev = get(expandedCalculationMapAtom);
    set(expandedCalculationMapAtom, {
      ...prev,
      [params.id]: params.expanded,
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
      <Inline gap='sm' align='center'>
        <Badge tone='neutral'>{t('config.condition.calculations.matchConditions.always')}</Badge>
        <Button
          variant='outline'
          size='sm'
          startIcon={<Plus className='size-3.5' strokeWidth={1.75} />}
          onClick={() => addCondition(0)}
        >
          {t('config.condition.calculations.matchConditions.add')}
        </Button>
      </Inline>
    );
  }

  return (
    <Stack gap='sm'>
      {matchConditions.length > 1 && (
        <SegmentedControl<ConditionLogic>
          aria-label={t('config.condition.calculations.matchConditions.logic')}
          value={matchConditionLogic}
          onValueChange={onChangeLogic}
          options={[
            { value: 'and', label: t('config.condition.calculations.matchConditions.logic.and') },
            { value: 'or', label: t('config.condition.calculations.matchConditions.logic.or') },
          ]}
        />
      )}
      {matchConditions.map((matchCondition, i) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: 適用条件はインデックス単位で追加・更新・削除するため
          key={i}
          className='flex flex-wrap items-start gap-2.5 rounded-control border border-hairline bg-bg-subtle p-3'
        >
          <div className='min-w-0 flex-1'>
            <FieldConditionInput
              fields={fields}
              value={matchCondition}
              lang={LANGUAGE}
              size='sm'
              onChange={(nextCondition) => updateCondition(i, nextCondition)}
            />
          </div>
          <div className='flex shrink-0 items-center gap-0.5 pt-1.5'>
            <IconButton
              size='sm'
              aria-label={t('config.condition.calculations.matchConditions.add')}
              title={t('config.condition.calculations.matchConditions.add')}
              onClick={() => addCondition(i + 1)}
            >
              <Plus className='size-4' strokeWidth={1.75} />
            </IconButton>
            <IconButton
              size='sm'
              tone='destructive'
              aria-label={t('config.condition.calculations.matchConditions.delete')}
              title={t('config.condition.calculations.matchConditions.delete')}
              onClick={() => deleteCondition(i)}
            >
              <Trash2 className='size-4' strokeWidth={1.75} />
            </IconButton>
          </div>
        </div>
      ))}
    </Stack>
  );
};

const MatchConditionsEditor: FC<MatchConditionsEditorProps> = (props) => (
  <Suspense fallback={<Skeleton width='full' height='input' />}>
    <MatchConditionsEditorContent {...props} />
  </Suspense>
);

const BasisFieldSelect: FC<{
  value: string;
  onChange: (fieldCode: string) => void;
}> = ({ value, onChange }) => {
  const fields = useAtomValue(basisDateFieldComboboxItemsAtom);
  return (
    <FieldCombobox
      fields={fields}
      value={value}
      label={t('config.condition.basisFieldCode.label')}
      size='sm'
      width='lg'
      lang={LANGUAGE === 'en' ? 'en' : 'ja'}
      onChange={(nextCode) => onChange(nextCode)}
    />
  );
};

type CalculationCardProps = {
  calculation: DateCalculation;
  index: number;
  total: number;
};

const CalculationCard: FC<CalculationCardProps> = ({ calculation, index, total }) => {
  const expandedMap = useAtomValue(expandedCalculationMapAtom);
  const setExpanded = useSetAtom(setCalculationExpandedAtom);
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
    <CollapsibleCard
      expanded={isExpanded}
      onExpandedChange={(expanded) => setExpanded({ id: calculation.id, expanded })}
      leading={
        <Badge tone='neutral' mono>
          {index + 1}
        </Badge>
      }
      title={title}
      badge={
        <Badge tone={isUnconditional ? 'neutral' : 'primary'}>
          {formatMatchConditionSummary(calculation)}
        </Badge>
      }
      summary={formatCalculationSummary(calculation)}
      actions={
        <>
          {total > 1 && (
            <>
              <IconButton
                size='sm'
                aria-label={t('config.condition.calculations.moveUp')}
                title={t('config.condition.calculations.moveUp')}
                disabled={index === 0}
                onClick={() => moveCalculation({ index, delta: -1 })}
              >
                <ArrowUp className='size-4' strokeWidth={1.75} />
              </IconButton>
              <IconButton
                size='sm'
                aria-label={t('config.condition.calculations.moveDown')}
                title={t('config.condition.calculations.moveDown')}
                disabled={index === total - 1}
                onClick={() => moveCalculation({ index, delta: 1 })}
              >
                <ArrowDown className='size-4' strokeWidth={1.75} />
              </IconButton>
            </>
          )}
          <IconButton
            size='sm'
            aria-label={t('config.condition.calculations.duplicate')}
            title={t('config.condition.calculations.duplicate')}
            onClick={() => duplicateCalculation(index)}
          >
            <Copy className='size-4' strokeWidth={1.75} />
          </IconButton>
          {total > 1 && (
            <IconButton
              size='sm'
              tone='destructive'
              aria-label={t('config.condition.calculations.delete')}
              title={t('config.condition.calculations.delete')}
              onClick={() => deleteCalculation(index)}
            >
              <Trash2 className='size-4' strokeWidth={1.75} />
            </IconButton>
          )}
        </>
      }
      notice={
        shadowsSubsequent ? (
          <Alert tone='warning'>
            {t('config.condition.calculations.matchConditions.shadowingWarning')}
          </Alert>
        ) : undefined
      }
    >
      <Stack gap='lg'>
        <TextField
          label={t('config.condition.calculations.label.field')}
          placeholder={t('config.condition.calculations.label.placeholder')}
          value={calculation.label}
          size='sm'
          width='lg'
          onChange={(event) =>
            updateCalculation({ index, patch: { label: event.currentTarget.value } })
          }
        />

        <Stack gap='xs'>
          <div className='text-sm font-semibold text-fg'>
            {t('config.condition.calculations.matchConditions.title')}
          </div>
          <p className='m-0 text-xs leading-[1.6] text-fg-muted'>
            {t('config.condition.calculations.matchConditions.description')}
          </p>
          <div className='pt-1.5'>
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
        </Stack>

        <Stack gap='xs'>
          <div className='text-sm font-semibold text-fg'>
            {t('config.condition.basisType.title')}
          </div>
          <p className='m-0 text-xs leading-[1.6] text-fg-muted'>
            {t('config.condition.basisType.description')}
          </p>
          <div className='pt-1'>
            <SegmentedControl<DateCalculation['basisType']>
              aria-label={t('config.condition.basisType.title')}
              value={calculation.basisType}
              options={BASIS_TYPES}
              onValueChange={(basisType) => updateCalculation({ index, patch: { basisType } })}
            />
          </div>
          {calculation.basisType === 'field' && (
            <div className='pt-2'>
              <Suspense fallback={<Skeleton width='lg' height='input' />}>
                <BasisFieldSelect
                  value={calculation.basisFieldCode}
                  onChange={(basisFieldCode) =>
                    updateCalculation({ index, patch: { basisFieldCode } })
                  }
                />
              </Suspense>
            </div>
          )}
        </Stack>

        <Stack gap='xs'>
          <div className='text-sm font-semibold text-fg'>
            {t('config.condition.adjustments.title')}
          </div>
          <p className='m-0 text-xs leading-[1.6] text-fg-muted'>
            {t('config.condition.adjustments.description')}
          </p>
          <div className='pt-1.5'>
            <CalculationAdjustmentsForm
              adjustments={calculation.adjustments}
              onChange={(adjustments) => updateCalculation({ index, patch: { adjustments } })}
            />
          </div>
        </Stack>
      </Stack>
    </CollapsibleCard>
  );
};

const UnmatchedBehaviorField: FC = () => {
  const [behavior, setBehavior] = useAtom(unmatchedBehaviorAtom);

  return (
    <Stack gap='xs'>
      <div className='text-sm font-semibold text-fg'>
        {t('config.condition.calculations.unmatchedBehavior.title')}
      </div>
      <SegmentedControl<UnmatchedBehavior>
        aria-label={t('config.condition.calculations.unmatchedBehavior.title')}
        value={behavior}
        onValueChange={setBehavior}
        options={[
          { value: 'keep', label: t('config.condition.calculations.unmatchedBehavior.keep') },
          { value: 'clear', label: t('config.condition.calculations.unmatchedBehavior.clear') },
        ]}
      />
    </Stack>
  );
};

export default function CalculationsForm() {
  const calculations = useAtomValue(calculationsAtom);
  const addCalculation = useSetAtom(addCalculationAtom);
  const hasConditionalCalculation = calculations.some((calc) => !isUnconditionalCalculation(calc));

  return (
    <Stack gap='md'>
      <Stack gap='sm'>
        {calculations.map((calculation, index) => (
          <CalculationCard
            key={calculation.id}
            calculation={calculation}
            index={index}
            total={calculations.length}
          />
        ))}
      </Stack>

      <Inline>
        <Button
          variant='primary-outline'
          size='sm'
          startIcon={<Plus className='size-4' strokeWidth={1.75} />}
          onClick={() => addCalculation()}
        >
          {t('config.condition.calculations.add')}
        </Button>
      </Inline>

      {hasConditionalCalculation && (
        <div className='border-t border-hairline pt-4'>
          <UnmatchedBehaviorField />
        </div>
      )}
    </Stack>
  );
}
