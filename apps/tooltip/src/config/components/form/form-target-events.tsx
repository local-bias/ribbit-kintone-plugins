import { Checkbox, FormControlLabel, FormGroup } from '@mui/material';
import { useAtomValue, type WritableAtom } from '@repo/jotai';
import { useAtomCallback } from '@repo/jotai/utils';
import { type SetStateAction, useCallback } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { TARGET_EVENT_OPTIONS } from '@/lib/tooltip-presets';
import type { TargetEvent } from '@/schema/plugin-config';

type TargetEventsAtom = WritableAtom<TargetEvent[], [SetStateAction<TargetEvent[]>], void>;

const defaultConditionTargetEventsAtom = getConditionPropertyAtom('targetEvents');

export default function TargetEventsForm({
  targetEventsAtom = defaultConditionTargetEventsAtom,
}: {
  targetEventsAtom?: TargetEventsAtom;
}) {
  const value = useAtomValue(targetEventsAtom);

  const onChange = useAtomCallback(
    useCallback(
      (_, set, optionValue: TargetEvent, checked: boolean) => {
        set(targetEventsAtom, (prev) => {
          if (checked) {
            return prev.includes(optionValue) ? prev : [...prev, optionValue];
          }
          return prev.filter((v) => v !== optionValue);
        });
      },
      [targetEventsAtom]
    )
  );

  return (
    <div>
      <FormGroup>
        {TARGET_EVENT_OPTIONS.map((option) => (
          <FormControlLabel
            key={option.value}
            control={
              <Checkbox
                checked={value.includes(option.value)}
                onChange={(_, checked) => onChange(option.value, checked)}
              />
            }
            label={option.label}
          />
        ))}
      </FormGroup>
    </div>
  );
}
