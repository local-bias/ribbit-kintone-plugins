import { Button, Dialog } from '@repo/design-system';
import { useAtomValue, useSetAtom } from 'jotai';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { handlePluginConditionDeleteAtom, hasMultipleConditionsAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';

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
          startIcon={<Trash2 className='size-3.5' strokeWidth={1.75} />}
          onClick={() => setConfirmOpen(true)}
        >
          {t('config.condition.delete.button')}
        </Button>
      </div>

      <Dialog.Root open={confirmOpen} onClose={() => setConfirmOpen(false)} size='sm'>
        <Dialog.Header>
          <Dialog.Title>{t('config.condition.delete.dialog.title')}</Dialog.Title>
        </Dialog.Header>
        <Dialog.Body>
          <p className='m-0 text-sm leading-[1.7] text-fg-body'>
            {t('config.condition.delete.dialog.description')}
          </p>
        </Dialog.Body>
        <Dialog.Footer>
          <Button variant='outline' onClick={() => setConfirmOpen(false)}>
            {t('config.condition.delete.dialog.cancel')}
          </Button>
          <Button
            variant='destructive'
            onClick={() => {
              setConfirmOpen(false);
              deleteCondition();
            }}
          >
            {t('config.condition.delete.dialog.confirm')}
          </Button>
        </Dialog.Footer>
      </Dialog.Root>
    </>
  );
}
