import { Checkbox, Stack } from '@repo/design-system';
import { useAtomValue } from 'jotai';
import { useAtomCallback } from 'jotai/utils';
import { type FC, useCallback } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import type { PluginCondition } from '@/schema/plugin-config';

type OptionValue = PluginCondition['targetEvents'][number];

const OPTIONS: { value: OptionValue; label: string }[] = [
  {
    value: 'create',
    label: 'レコード追加画面',
  },
  {
    value: 'edit',
    label: 'レコード編集画面',
  },
  {
    value: 'detail',
    label: 'レコード詳細画面',
  },
];

const state = getConditionPropertyAtom('targetEvents');

const TargetEventsForm: FC = () => {
  const value = useAtomValue(state);

  const onChange = useAtomCallback(
    useCallback((_, set, optionValue: OptionValue, checked: boolean) => {
      set(state, (prev) => {
        if (checked) {
          return prev.includes(optionValue) ? prev : [...prev, optionValue];
        }
        return prev.filter((v) => v !== optionValue);
      });
    }, [])
  );

  return (
    <Stack gap='sm'>
      {OPTIONS.map((option) => (
        <Checkbox
          key={option.value}
          label={option.label}
          checked={value.includes(option.value)}
          onCheckedChange={(checked) => onChange(option.value, checked)}
        />
      ))}
    </Stack>
  );
};

export default TargetEventsForm;
