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
          startIcon={<Trash2 className='h-3.5 w-3.5' strokeWidth={1.75} />}
          onClick={() => setConfirmOpen(true)}
        >
          {t('config.condition.deleteButton')}
        </Button>
      </div>

      <Dialog.Root open={confirmOpen} onClose={() => setConfirmOpen(false)} size='sm'>
        <Dialog.Header closeLabel={t('config.dialog.close')}>
          <Dialog.Title>{t('config.condition.deleteDialogTitle')}</Dialog.Title>
        </Dialog.Header>
        <Dialog.Body>
          <p className='m-0 text-[13.5px] leading-[1.7] text-fg-body'>
            {t('config.condition.deleteDialogMessage')}
          </p>
        </Dialog.Body>
        <Dialog.Footer>
          <Button variant='outline' onClick={() => setConfirmOpen(false)}>
            {t('config.footer.resetCancel')}
          </Button>
          <Button
            variant='destructive'
            onClick={() => {
              setConfirmOpen(false);
              deleteCondition();
            }}
          >
            {t('config.condition.deleteButton')}
          </Button>
        </Dialog.Footer>
      </Dialog.Root>
    </>
  );
}
