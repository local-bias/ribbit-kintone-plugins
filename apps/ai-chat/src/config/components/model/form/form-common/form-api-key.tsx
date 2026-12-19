import { TextField } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { openaiApiKeyAtom, openrouterApiKeyAtom, providerTypeAtom } from '@/config/states/plugin';

export default function ApiKeyForm() {
  const providerType = useAtomValue(providerTypeAtom);
  const apiKeyAtom = providerType === 'openai' ? openaiApiKeyAtom : openrouterApiKeyAtom;
  const [apiKey, setApiKey] = useAtom(apiKeyAtom);

  return (
    <TextField
      type='password'
      label='APIキー'
      placeholder='sk-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'
      value={apiKey}
      width='lg'
      onChange={(event) => setApiKey(event.currentTarget.value)}
    />
  );
}
