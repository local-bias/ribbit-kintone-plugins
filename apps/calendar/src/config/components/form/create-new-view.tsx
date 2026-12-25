import { getAppId, getViews, type kintoneAPI, updateViews } from '@konomi-app/kintone-utilities';
import { Button, rbToast } from '@repo/design-system';
import { handleLoadingEndAtom, handleLoadingStartAtom, loadingAtom } from '@repo/jotai';
import { atom, useAtomValue, useSetAtom } from 'jotai';
import type { FC } from 'react';
import { allAppViewsAtom } from '@/config/states/kintone';
import { viewIdState } from '@/config/states/plugin';
import { VIEW_ROOT_ID } from '@/lib/constants';
import { GUEST_SPACE_ID, isDev } from '@/lib/global';
import { t } from '@/lib/i18n-plugin';

const handleCreateNewViewAtom = atom(null, async (get, set) => {
  try {
    set(handleLoadingStartAtom);
    const app = getAppId();
    if (!app) {
      throw new Error(t('config.error.appIdNotFound'));
    }
    const allViews = await get(allAppViewsAtom);

    const views = Object.entries(allViews);

    let viewName = t('config.form.calendarName');
    let counter = 1;
    while (views.some(([key]) => key === viewName)) {
      viewName = `${t('config.form.calendarName')} (${counter})`;
      counter++;
    }

    const newViews: Record<string, kintoneAPI.view.Parameter> = {
      ...allViews,
      [viewName]: {
        type: 'CUSTOM',
        device: 'ANY',
        pager: false,
        name: viewName,
        html: `<div id='${VIEW_ROOT_ID}' class="🐸"></div>`,
        index: views.length,
      },
    };

    await updateViews({
      app,
      views: newViews,
      debug: isDev,
      guestSpaceId: GUEST_SPACE_ID,
    });

    const latestViews = await getViews({
      app,
      preview: true,
      guestSpaceId: GUEST_SPACE_ID,
      debug: isDev,
    });

    const viewId = latestViews.views[viewName]?.id ?? '';

    set(allAppViewsAtom, latestViews.views);
    set(viewIdState, viewId);
    rbToast.success(t('config.toast.viewCreated'));
  } catch (error) {
    isDev && console.error(error);
    rbToast.error(t('config.toast.viewCreationFailed'));
  } finally {
    set(handleLoadingEndAtom);
  }
});

const Component: FC = () => {
  const loading = useAtomValue(loadingAtom);
  const onClick = useSetAtom(handleCreateNewViewAtom);

  return (
    <Button variant='outline' size='lg' onClick={onClick} loading={loading}>
      {t('config.form.createNewView')}
    </Button>
  );
};

export default Component;
