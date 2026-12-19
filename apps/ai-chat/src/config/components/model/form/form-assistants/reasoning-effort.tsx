import { SelectField } from '@repo/design-system';
import { useAtom } from 'jotai';
import { reasoningEffortAtom } from '@/config/states/plugin';
import type { ReasoningEffortType } from '@/schema/ai';

const REASONING_EFFORT_OPTIONS = [
  { value: 'model-default', label: 'Model Default - モデルデフォルト' },
  { value: 'none', label: 'None - なし' },
  { value: 'minimal', label: 'Minimal - 最小限' },
  { value: 'low', label: 'Low - 低' },
  { value: 'medium', label: 'Medium - 中' },
  { value: 'high', label: 'High - 高' },
] as const satisfies { value: ReasoningEffortType; label: string }[];

export default function ReasoningEffort() {
  const [reasoningEffort, setReasoningEffort] = useAtom(reasoningEffortAtom);

  return (
    <SelectField
      label='推論レベル'
      value={reasoningEffort}
      width='md'
      options={REASONING_EFFORT_OPTIONS}
      onChange={(event) => setReasoningEffort(event.currentTarget.value as ReasoningEffortType)}
    />
  );
}
