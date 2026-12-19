import { IconButton, Stack, TextField, Tooltip } from '@repo/design-system';
import { produce } from 'immer';
import { atom, useAtomValue, useSetAtom } from 'jotai';
import { Plus, Trash2 } from 'lucide-react';
import { assistantExamplesAtom } from '@/config/states/plugin';

const handleExampleChangeAtom = atom(null, (_, set, value: string, index: number) => {
  set(assistantExamplesAtom, (prev) =>
    produce(prev, (draft) => {
      draft[index] = value;
    })
  );
});

const handleExampleAddAtom = atom(null, (_, set, index: number) => {
  set(assistantExamplesAtom, (prev) =>
    produce(prev, (draft) => {
      draft.splice(index + 1, 0, '');
    })
  );
});

const handleExampleDeleteAtom = atom(null, (_, set, index: number) => {
  set(assistantExamplesAtom, (prev) =>
    produce(prev, (draft) => {
      draft.splice(index, 1);
    })
  );
});

export default function AssistantExamples() {
  const examples = useAtomValue(assistantExamplesAtom);
  const onChange = useSetAtom(handleExampleChangeAtom);
  const addRow = useSetAtom(handleExampleAddAtom);
  const deleteRow = useSetAtom(handleExampleDeleteAtom);

  return (
    <Stack gap='sm'>
      {examples.map((ex, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: 例文は並び替えを行わずインデックスで更新・削除する
        <div key={i} className='flex items-center gap-2'>
          <div className='min-w-0 flex-1'>
            <TextField
              label='例文'
              width='full'
              value={ex}
              onChange={(e) => onChange(e.currentTarget.value, i)}
            />
          </div>
          <Tooltip content='例文を追加'>
            <IconButton size='sm' aria-label='例文を追加' onClick={() => addRow(i)}>
              <Plus className='size-4' />
            </IconButton>
          </Tooltip>
          {examples.length > 1 && (
            <Tooltip content='この例文を削除'>
              <IconButton
                size='sm'
                tone='destructive'
                aria-label='この例文を削除'
                onClick={() => deleteRow(i)}
              >
                <Trash2 className='size-4' />
              </IconButton>
            </Tooltip>
          )}
        </div>
      ))}
    </Stack>
  );
}
