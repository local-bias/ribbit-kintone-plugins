import { Button } from '@repo/design-system';
import { useSetAtom } from 'jotai';
import { Copy } from 'lucide-react';
import type { FC } from 'react';
import { t } from '@/lib/i18n';
import { listViewDialogShownAtom } from '../../../../states/importing-view-fields';

const ViewFieldsImportButton: FC = () => {
  const setListViewDialogShown = useSetAtom(listViewDialogShownAtom);

  const onClick = () => {
    setListViewDialogShown(true);
  };

  return (
    <Button
      variant='primary-outline'
      size='md'
      onClick={onClick}
      startIcon={<Copy className='size-4' strokeWidth={1.75} aria-hidden='true' />}
    >
      {t('config.app.form.importViewFieldsButton.label')}
    </Button>
  );
};

export default ViewFieldsImportButton;
