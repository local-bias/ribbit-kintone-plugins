import { Button, Dialog } from '@repo/design-system';
import { useAtomValue, useSetAtom } from 'jotai';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { handlePluginConditionDeleteAtom, hasMultipleConditionsAtom } from '@/config/states/plugin';

export default function DeleteButton() {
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
          この帳票設定を削除
        </Button>
      </div>

      <Dialog.Root open={confirmOpen} onClose={() => setConfirmOpen(false)} size='sm'>
        <Dialog.Header closeLabel='閉じる'>
          <Dialog.Title>帳票設定を削除しますか？</Dialog.Title>
        </Dialog.Header>
        <Dialog.Body>
          <p className='m-0 text-sm leading-relaxed text-fg-body'>
            選択中の帳票設定を削除します。テンプレート管理アプリ側のレコード本体は削除されません。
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
