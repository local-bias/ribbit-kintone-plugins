import { Alert, Button, Dialog, SelectField, Stack, TextField } from '@repo/design-system';
import type { FC, FormEvent } from 'react';
import type { ColumnOption } from '@/lib/column-field';
import { t } from '@/lib/i18n';

interface AddCardDialogProps {
  open: boolean;
  /** 初期選択するカラムの内部キー */
  initialStatus: string;
  /** 初期選択するカラムの表示ラベル */
  initialStatusLabel: string;
  statusOptions: ColumnOption[];
  saving: boolean;
  errorMessage?: string | null;
  onClose: () => void;
  onSave: (title: string, status: string) => void;
}

export const AddCardDialog: FC<AddCardDialogProps> = ({
  open,
  initialStatus,
  initialStatusLabel,
  statusOptions,
  saving,
  errorMessage,
  onClose,
  onSave,
}) => {
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const titleInput = form.elements.namedItem('cardTitle') as HTMLInputElement;
    const statusSelect = form.elements.namedItem('cardStatus') as HTMLSelectElement;
    onSave(titleInput.value, statusSelect.value);
  };

  const dialogTitle = initialStatusLabel
    ? t('desktop.addCard.titleWithColumn', initialStatusLabel)
    : t('desktop.addCard.title');

  return (
    <Dialog.Root open={open} onClose={onClose} dismissible={!saving} size='sm'>
      <Dialog.Header closeLabel={t('desktop.close')}>
        <Dialog.Title>{dialogTitle}</Dialog.Title>
      </Dialog.Header>
      <form onSubmit={handleSubmit} className='flex min-h-0 flex-1 flex-col'>
        <Dialog.Body>
          <Stack gap='md'>
            <TextField
              name='cardTitle'
              label={t('desktop.addCard.fieldTitle')}
              autoFocus
              required
              disabled={saving}
            />
            <SelectField
              name='cardStatus'
              label={t('desktop.addCard.fieldStatus')}
              defaultValue={initialStatus}
              disabled={saving}
              options={statusOptions.map((option) => ({
                value: option.key,
                label: option.label || t('desktop.noStatus'),
              }))}
            />
            {errorMessage && <Alert tone='destructive'>{errorMessage}</Alert>}
          </Stack>
        </Dialog.Body>
        <Dialog.Footer>
          <Button variant='outline' disabled={saving} onClick={onClose}>
            {t('desktop.addCard.cancel')}
          </Button>
          <Button type='submit' variant='primary' loading={saving}>
            {saving ? t('desktop.addCard.saving') : t('desktop.addCard.save')}
          </Button>
        </Dialog.Footer>
      </form>
    </Dialog.Root>
  );
};
