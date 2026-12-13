import { Button, ConfirmDialog } from '@repo/design-system';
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

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          deleteCondition();
        }}
        title={t('config.condition.delete.dialog.title')}
        description={t('config.condition.delete.dialog.description')}
        confirmLabel={t('config.condition.delete.dialog.confirm')}
        cancelLabel={t('config.condition.delete.dialog.cancel')}
        closeLabel={t('desktop.close')}
        tone='destructive'
      />
    </>
  );
}
