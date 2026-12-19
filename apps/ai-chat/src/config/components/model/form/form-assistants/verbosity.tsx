import { SelectField } from '@repo/design-system';
import { useAtom } from 'jotai';
import { verbosityAtom } from '@/config/states/plugin';
import type { VerbosityType } from '@/schema/ai';

const VERBOSITY_OPTIONS = [
  { value: 'model-default', label: 'Model Default - モデルデフォルト' },
  { value: 'low', label: 'Low - 簡潔' },
  { value: 'medium', label: 'Medium - 標準' },
  { value: 'high', label: 'High - 詳細' },
] as const satisfies { value: VerbosityType; label: string }[];

export default function Verbosity() {
  const [verbosity, setVerbosity] = useAtom(verbosityAtom);

  return (
    <SelectField
      label='詳細度'
      value={verbosity}
      width='md'
      options={VERBOSITY_OPTIONS}
      onChange={(event) => setVerbosity(event.currentTarget.value as VerbosityType)}
    />
  );
}
