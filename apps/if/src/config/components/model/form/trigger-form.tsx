import {
  Checkbox,
  FieldConditionInput,
  IconButton,
  Inline,
  SelectField,
  Skeleton,
  Stack,
  Tooltip,
} from '@repo/design-system';
import { useArray } from '@repo/jotai';
import { useAtom, useAtomValue } from 'jotai';
import { Plus, Trash2 } from 'lucide-react';
import { Suspense } from 'react';
import { currentAppFieldsAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { getNewFieldCondition } from '@/lib/plugin';
import type { ConditionLogic, TargetEvent, TriggerTiming } from '@/schema/plugin-config';

const targetEventsAtom = getConditionPropertyAtom('targetEvents');
const triggerTimingsAtom = getConditionPropertyAtom('triggerTimings');
const conditionLogicAtom = getConditionPropertyAtom('conditionLogic');
const conditionsAtom = getConditionPropertyAtom('conditions');

const TARGET_EVENT_OPTIONS: { value: TargetEvent; label: string }[] = [
  { value: 'create', label: 'レコード追加画面' },
  { value: 'edit', label: 'レコード編集画面' },
];

const TRIGGER_TIMING_OPTIONS: { value: TriggerTiming; label: string }[] = [
  { value: 'submit', label: 'レコード保存時' },
  { value: 'change', label: 'フィールド変更時' },
  { value: 'show', label: '画面表示時' },
];

const CONDITION_LOGIC_OPTIONS: { value: ConditionLogic; label: string }[] = [
  { value: 'and', label: 'すべての条件を満たす（AND）' },
  { value: 'or', label: 'いずれかの条件を満たす（OR）' },
];

export function TargetEventForm() {
  const [targetEvents, setTargetEvents] = useAtom(targetEventsAtom);

  const toggle = (value: TargetEvent, checked: boolean) => {
    setTargetEvents((prev) =>
      checked
        ? prev.includes(value)
          ? prev
          : [...prev, value]
        : prev.filter((item) => item !== value)
    );
  };

  return (
    <Inline gap='md'>
      {TARGET_EVENT_OPTIONS.map((option) => (
        <Checkbox
          key={option.value}
          checked={targetEvents.includes(option.value)}
          label={option.label}
          onCheckedChange={(checked) => toggle(option.value, checked)}
        />
      ))}
    </Inline>
  );
}

export function TriggerTimingForm() {
  const [triggerTimings, setTriggerTimings] = useAtom(triggerTimingsAtom);

  const toggle = (value: TriggerTiming, checked: boolean) => {
    setTriggerTimings((prev) =>
      checked
        ? prev.includes(value)
          ? prev
          : [...prev, value]
        : prev.filter((item) => item !== value)
    );
  };

  return (
    <Inline gap='md'>
      {TRIGGER_TIMING_OPTIONS.map((option) => (
        <Checkbox
          key={option.value}
          checked={triggerTimings.includes(option.value)}
          label={option.label}
          onCheckedChange={(checked) => toggle(option.value, checked)}
        />
      ))}
    </Inline>
  );
}

export function ConditionLogicForm() {
  const [logic, setLogic] = useAtom(conditionLogicAtom);

  return (
    <SelectField
      label='条件の結合方法'
      value={logic}
      options={CONDITION_LOGIC_OPTIONS}
      width='sm'
      onChange={(event) => setLogic(event.target.value as ConditionLogic)}
    />
  );
}

function ConditionsFormComponent() {
  const fields = useAtomValue(currentAppFieldsAtom);
  const conditions = useAtomValue(conditionsAtom);
  const { addItem, updateItem, deleteItem } = useArray(conditionsAtom);

  if (conditions.length === 0) {
    return (
      <div>
        <Tooltip content='条件を追加する'>
          <IconButton
            size='sm'
            aria-label='条件を追加'
            onClick={() => addItem({ index: 0, newItem: getNewFieldCondition() })}
          >
            <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
          </IconButton>
        </Tooltip>
      </div>
    );
  }

  return (
    <Stack gap='sm'>
      {conditions.map((condition, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: 条件値自体に id がなくスキーマ互換を維持するため index を使用する
        <div key={i} className='flex flex-wrap items-start gap-3'>
          <FieldConditionInput
            fields={fields}
            value={condition}
            lang='ja'
            onChange={(newCondition) => updateItem({ index: i, newItem: newCondition })}
          />
          <div className='flex items-center gap-1 pt-0.5'>
            <Tooltip content='条件を追加する'>
              <IconButton
                size='sm'
                aria-label='条件を追加'
                onClick={() => addItem({ index: i + 1, newItem: getNewFieldCondition() })}
              >
                <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
              </IconButton>
            </Tooltip>
            <Tooltip content='この条件を削除する'>
              <IconButton
                size='sm'
                tone='destructive'
                aria-label='この条件を削除'
                onClick={() => deleteItem(i)}
              >
                <Trash2 className='size-4' strokeWidth={1.75} aria-hidden='true' />
              </IconButton>
            </Tooltip>
          </div>
        </div>
      ))}
    </Stack>
  );
}

export function ConditionsForm() {
  return (
    <Suspense fallback={<Skeleton width='lg' height='input' />}>
      <ConditionsFormComponent />
    </Suspense>
  );
}
