import { CheckboxGroup } from '@repo/design-system';
import { useAtom, type WritableAtom } from 'jotai';
import type { SetStateAction } from 'react';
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
  const [value, setValue] = useAtom(targetEventsAtom);

  return (
    <CheckboxGroup
      aria-label='対象画面'
      selectAllLabel='すべての画面'
      options={TARGET_EVENT_OPTIONS}
      value={value}
      onValueChange={setValue}
    />
  );
}
