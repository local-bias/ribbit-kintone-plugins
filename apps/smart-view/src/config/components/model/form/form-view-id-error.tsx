import { Alert } from '@repo/design-system';
import { useAtomValue } from 'jotai';
import type { FC } from 'react';
import { t } from '@/lib/i18n';
import { allAppViewsErrorMessageAtom } from '../../../states/kintone';

const ViewIdFormError: FC = () => {
  const errorMessage = useAtomValue(allAppViewsErrorMessageAtom);

  if (!errorMessage) {
    return null;
  }

  return (
    <Alert tone='destructive' title={t('config.app.form.view-id.error.title')}>
      {errorMessage}
    </Alert>
  );
};

export default ViewIdFormError;
