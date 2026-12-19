import { SegmentedControl, Stack } from '@repo/design-system';
import { useAtom } from 'jotai';
import { providerTypeAtom } from '@/config/states/plugin';
import type { AiProviderType } from '@/schema/plugin-config';

const AI_PROVIDER_TYPE_OPTIONS: {
  value: AiProviderType;
  label: string;
}[] = [
  { value: 'openrouter', label: 'OpenRouter' },
  { value: 'openai', label: 'OpenAI' },
];

export default function AiProviderTypeForm() {
  const [providerType, setProviderType] = useAtom(providerTypeAtom);

  return (
    <Stack gap='xs'>
      <div className='text-sm font-semibold text-fg'>使用するAIプロバイダー</div>
      <SegmentedControl
        aria-label='使用するAIプロバイダー'
        value={providerType}
        options={AI_PROVIDER_TYPE_OPTIONS}
        onValueChange={setProviderType}
      />
    </Stack>
  );
}
