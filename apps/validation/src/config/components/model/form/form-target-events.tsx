import { Checkbox, Stack } from '@repo/design-system';
import { useAtomValue } from 'jotai';
import { useAtomCallback } from 'jotai/utils';
import { useCallback } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { TargetEvent } from '@/schema/plugin-config';

const OPTIONS: { value: TargetEvent; labelKey: 'create' | 'edit' }[] = [
  { value: 'create', labelKey: 'create' },
  { value: 'edit', labelKey: 'edit' },
];

const targetEventsAtom = getConditionPropertyAtom('targetEvents');

export default function TargetEventsForm() {
  const value = useAtomValue(targetEventsAtom);

  const onChange = useAtomCallback(
    useCallback((_, set, targetValue: TargetEvent, checked: boolean) => {
      set(targetEventsAtom, (prev) => {
        if (checked) {
          return prev.includes(targetValue) ? prev : [...prev, targetValue];
        }
        return prev.filter((v) => v !== targetValue);
      });
    }, [])
  );

  return (
    <Stack gap='xs'>
      {OPTIONS.map((option) => (
        <Checkbox
          key={option.value}
          checked={value.includes(option.value)}
          label={t(`config.condition.targetEvents.${option.labelKey}`)}
          onCheckedChange={(checked) => onChange(option.value, checked)}
        />
      ))}
    </Stack>
  );
}
