import { Button, Dialog } from '@repo/design-system';
import { useAtomValue, useSetAtom } from 'jotai';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { handlePluginConditionDeleteAtom, hasMultipleConditionsAtom } from '@/config/states/plugin';

export default function ConditionDeleteButton() {
  const hasMultiple = useAtomValue(hasMultipleConditionsAtom);
  const deleteCondition = useSetAtom(handlePluginConditionDeleteAtom);
  const [confirmOpen, setConfirmOpen] = useState(false);

  if (!hasMultiple) {
    return null;
  }

  return (
    <>
      <div className='flex justify-end'>
        <Button
          variant='destructive-outline'
          size='sm'
          startIcon={<Trash2 className='h-3.5 w-3.5' strokeWidth={1.75} />}
          onClick={() => setConfirmOpen(true)}
        >
          この設定を削除
        </Button>
      </div>

      <Dialog.Root open={confirmOpen} onClose={() => setConfirmOpen(false)} size='sm'>
        <Dialog.Header>
          <Dialog.Title>この設定を削除しますか？</Dialog.Title>
        </Dialog.Header>
        <Dialog.Body>
          <p className='m-0 text-sm leading-[1.7] text-fg-body'>
            選択中のツールチップ設定を削除します。この操作は「設定を保存」を押すまで確定されません。
          </p>
        </Dialog.Body>
        <Dialog.Footer>
          <Button variant='outline' onClick={() => setConfirmOpen(false)}>
            キャンセル
          </Button>
          <Button
            variant='destructive'
            onClick={() => {
              setConfirmOpen(false);
              deleteCondition();
            }}
          >
            削除する
          </Button>
        </Dialog.Footer>
      </Dialog.Root>
    </>
  );
}
