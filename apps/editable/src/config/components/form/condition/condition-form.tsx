import {
  FieldCombobox,
  FormSection,
  IconButton,
  SelectField,
  Skeleton,
  Stack,
  Switch,
  TextField,
  Tooltip,
} from '@repo/design-system';
import { atom, useAtomValue, useSetAtom } from 'jotai';
import { Plus, Trash2 } from 'lucide-react';
import { Suspense } from 'react';
import { clone } from 'remeda';
import { currentAppFormFieldsAtom } from '@/config/states/kintone';
import { RULE_TYPES, type RuleTypeKey } from '@/lib/constants';
import { getNewRule } from '@/lib/plugin';
import { handleTargetFieldChangeAtom, rulesAtom, targetFieldAtom } from '../../../states/plugin';
import ConditionDeleteButton from '../condition-delete-button';

const RULE_TYPE_OPTIONS = RULE_TYPES.map(({ key, label }) => ({
  value: key,
  label,
}));

const handleRuleTypeChangeAtom = atom(null, (_, set, i: number, value: RuleTypeKey) => {
  set(rulesAtom, (prev) => {
    const newRules = clone(prev);
    const target = newRules[i];
    if (target) {
      target.type = value;
    }
    return newRules;
  });
});

const handleRuleFieldChangeAtom = atom(null, (_, set, i: number, value: string) => {
  set(rulesAtom, (prev) => {
    const newRules = clone(prev);
    const target = newRules[i];
    if (target) {
      target.field = value;
    }
    return newRules;
  });
});

const handleRuleValueChangeAtom = atom(null, (_, set, i: number, value: string) => {
  set(rulesAtom, (prev) => {
    const newRules = clone(prev);
    const target = newRules[i];
    if (target) {
      target.value = value;
    }
    return newRules;
  });
});

const handleRuleEditableChangeAtom = atom(null, (_, set, i: number, checked: boolean) => {
  set(rulesAtom, (prev) => {
    const newRules = clone(prev);
    const target = newRules[i];
    if (target) {
      target.editable = checked;
    }
    return newRules;
  });
});

const addRuleAtom = atom(null, (_, set, i: number) => {
  set(rulesAtom, (prev) => {
    const newRules = clone(prev);
    newRules.splice(i + 1, 0, getNewRule());
    return newRules;
  });
});

const removeRuleAtom = atom(null, (_, set, i: number) => {
  set(rulesAtom, (prev) => {
    const newRules = clone(prev);
    newRules.splice(i, 1);
    return newRules;
  });
});

function TargetFieldFormContent() {
  const fields = useAtomValue(currentAppFormFieldsAtom);
  const targetField = useAtomValue(targetFieldAtom);
  const onTargetChange = useSetAtom(handleTargetFieldChangeAtom);

  return (
    <FieldCombobox
      fields={fields}
      value={targetField}
      label='対象フィールド'
      width='lg'
      onChange={onTargetChange}
    />
  );
}

function RulesFormContent() {
  const fields = useAtomValue(currentAppFormFieldsAtom);
  const rules = useAtomValue(rulesAtom);

  const onRuleTypeChange = useSetAtom(handleRuleTypeChangeAtom);
  const onRuleFieldChange = useSetAtom(handleRuleFieldChangeAtom);
  const onRuleValueChange = useSetAtom(handleRuleValueChangeAtom);
  const onRuleEditableChange = useSetAtom(handleRuleEditableChangeAtom);
  const addRule = useSetAtom(addRuleAtom);
  const removeRule = useSetAtom(removeRuleAtom);

  return (
    <div className='flex flex-col gap-4'>
      {rules.map((rule, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: ルール配列に一意IDフィールドがないためインデックスをキーとする
        <div key={i} className='flex flex-wrap items-center gap-2'>
          {rule.type !== 'always' && (
            <FieldCombobox
              fields={fields}
              value={rule.field}
              label='条件フィールド'
              width='md'
              onChange={(code) => onRuleFieldChange(i, code)}
            />
          )}

          <SelectField
            label='条件'
            value={rule.type}
            width='md'
            options={RULE_TYPE_OPTIONS}
            onChange={(e) => onRuleTypeChange(i, e.target.value as RuleTypeKey)}
          />
          {!['always', 'full', 'empty'].includes(rule.type) && (
            <TextField
              value={rule.value}
              label='値'
              width='md'
              onChange={(e) => onRuleValueChange(i, e.target.value)}
            />
          )}
          <Switch
            checked={rule.editable}
            onCheckedChange={(checked) => onRuleEditableChange(i, checked)}
            label={rule.editable ? '編集可' : '編集不可'}
          />
          <Tooltip content='条件設定を追加する'>
            <IconButton size='sm' aria-label='条件設定を追加する' onClick={() => addRule(i)}>
              <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
            </IconButton>
          </Tooltip>
          {rules.length > 1 && (
            <Tooltip content='この条件設定を削除する'>
              <IconButton
                size='sm'
                tone='destructive'
                aria-label='この条件設定を削除する'
                onClick={() => removeRule(i)}
              >
                <Trash2 className='size-4' strokeWidth={1.75} aria-hidden='true' />
              </IconButton>
            </Tooltip>
          )}
        </div>
      ))}
    </div>
  );
}

export default function ConditionForm() {
  return (
    <Stack gap='lg'>
      <FormSection title='入力可否を制御するフィールド'>
        <Suspense fallback={<Skeleton width='lg' height='input' />}>
          <TargetFieldFormContent />
        </Suspense>
      </FormSection>
      <FormSection title='ルール'>
        <Suspense
          fallback={
            <div className='flex flex-col gap-4'>
              <Skeleton width='full' height='input' />
            </div>
          }
        >
          <RulesFormContent />
        </Suspense>
      </FormSection>
      <ConditionDeleteButton />
    </Stack>
  );
}
