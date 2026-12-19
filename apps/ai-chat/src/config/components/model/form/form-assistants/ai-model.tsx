import { Combobox, type ComboboxOption, Skeleton } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { Suspense, useMemo } from 'react';
import { selectableModelsAtom } from '@/config/states/ai';
import { aiModelAtom } from '@/config/states/plugin';

function AiModelFormComponent() {
  const models = useAtomValue(selectableModelsAtom);
  const [aiModel, setAiModel] = useAtom(aiModelAtom);

  const options = useMemo<ComboboxOption[]>(() => {
    const list: ComboboxOption[] = models.map((model) => ({ value: model, label: model }));
    if (aiModel && !models.includes(aiModel)) {
      list.unshift({ value: aiModel, label: aiModel });
    }
    return list;
  }, [models, aiModel]);

  return (
    <Combobox
      label='モデル名'
      options={options}
      value={aiModel}
      freeSolo
      width='lg'
      onChange={(nextValue) => {
        if (nextValue) {
          setAiModel(nextValue);
        }
      }}
    />
  );
}

export default function AiModelForm() {
  return (
    <Suspense fallback={<Skeleton width='lg' height='input' />}>
      <AiModelFormComponent />
    </Suspense>
  );
}
