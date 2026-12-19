import { AppCombobox, Skeleton } from '@repo/design-system';
import { useAtomValue, useSetAtom } from 'jotai';
import { type FC, Suspense } from 'react';
import { dstAppIdAtom, dstSpaceIdAtom, isDstAppGuestSpaceAtom } from '@/config/states/plugin';
import { LANGUAGE } from '@/lib/global';
import { kintoneAppsState, kintoneSpacesState } from '../../../states/kintone';

const appLang: 'ja' | 'en' = LANGUAGE === 'en' ? 'en' : 'ja';

const Component: FC = () => {
  const allApps = useAtomValue(kintoneAppsState);
  const dstAppId = useAtomValue(dstAppIdAtom);
  const setDstAppId = useSetAtom(dstAppIdAtom);
  const spaces = useAtomValue(kintoneSpacesState);
  const setDstSpaceId = useSetAtom(dstSpaceIdAtom);
  const setIsDstAppGuestSpace = useSetAtom(isDstAppGuestSpaceAtom);

  const onAppChange = (value: string) => {
    setDstAppId(value);

    const dstApp = allApps.find((app) => app.appId === value);
    if (!dstApp) {
      return;
    }

    const dstSpace = spaces.find((space) => space.id === dstApp.spaceId);
    if (!dstSpace) {
      return;
    }
    setDstSpaceId(dstSpace.id ?? null);
    setIsDstAppGuestSpace(dstSpace.isGuest);
  };

  return (
    <AppCombobox
      apps={allApps}
      value={dstAppId}
      label='連携先アプリ'
      lang={appLang}
      width='lg'
      onChange={(appId) => onAppChange(appId)}
    />
  );
};

const Container: FC = () => {
  return (
    <Suspense fallback={<Skeleton width='lg' height='input' />}>
      <Component />
    </Suspense>
  );
};

export default Container;
