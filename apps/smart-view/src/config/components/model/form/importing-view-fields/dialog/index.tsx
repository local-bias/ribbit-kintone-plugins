import { Dialog, Loader } from '@repo/design-system';
import { useAtom } from 'jotai';
import { type FC, Suspense } from 'react';
import { t } from '@/lib/i18n';
import { listViewDialogShownAtom } from '../../../../../states/importing-view-fields';
import Content from './content';

const Component: FC = () => {
  const [open, setOpen] = useAtom(listViewDialogShownAtom);

  const onDialogClose = () => {
    setOpen(false);
  };

  return (
    <Dialog.Root open={open} onClose={onDialogClose} size='sm'>
      <Dialog.Header>
        <Dialog.Title>{t('config.app.form.importViewFields.dialog.title')}</Dialog.Title>
      </Dialog.Header>
      <Suspense
        fallback={
          <Dialog.Body>
            <Loader label='アプリ情報を取得しています' />
          </Dialog.Body>
        }
      >
        <Content />
      </Suspense>
    </Dialog.Root>
  );
};

export default Component;
