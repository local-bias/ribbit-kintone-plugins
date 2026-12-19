import { Skeleton, ViewCombobox } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { type FC, Suspense } from 'react';
import { t } from '@/lib/i18n';
import { customViewsAtom } from '../../../states/kintone';
import { viewIdAtom } from '../../../states/plugin';

const ViewIdForm: FC = () => {
  const views = useAtomValue(customViewsAtom);
  const [viewId, setViewId] = useAtom(viewIdAtom);

  return (
    <ViewCombobox
      label={t('config.app.form.view-id.label')}
      views={views}
      value={viewId}
      width='md'
      clearable={false}
      onChange={(nextId) => setViewId(nextId)}
    />
  );
};

const ViewIdFormContainer: FC = () => (
  <Suspense fallback={<Skeleton width='md' height='input' />}>
    <ViewIdForm />
  </Suspense>
);

export default ViewIdFormContainer;
