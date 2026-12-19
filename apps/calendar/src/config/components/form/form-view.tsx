import { Skeleton, ViewCombobox } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { type FC, Suspense } from 'react';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n-plugin';
import { customViewsAtom } from '../../states/kintone';
import { viewIdState } from '../../states/plugin';

const ViewSelectInner: FC = () => {
  const [viewId, setViewId] = useAtom(viewIdState);
  const views = useAtomValue(customViewsAtom);

  return (
    <ViewCombobox
      label={t('config.form.viewName')}
      views={views}
      value={viewId}
      lang={LANGUAGE === 'en' ? 'en' : 'ja'}
      width='md'
      onChange={(nextId) => setViewId(nextId)}
    />
  );
};

const Container: FC = () => (
  <Suspense fallback={<Skeleton width='md' height='input' />}>
    <ViewSelectInner />
  </Suspense>
);

export default Container;
