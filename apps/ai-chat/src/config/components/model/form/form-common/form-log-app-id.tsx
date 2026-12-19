import { AppCombobox, Skeleton } from '@repo/design-system';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { Suspense } from 'react';
import { allKintoneAppsState } from '@/config/states/kintone';
import { logAppIdAtom, logAppSpaceIdAtom } from '@/config/states/plugin';

function FormLogAppIdComponent() {
  const allApps = useAtomValue(allKintoneAppsState);
  const [appId, setAppId] = useAtom(logAppIdAtom);
  const setSpaceId = useSetAtom(logAppSpaceIdAtom);

  return (
    <AppCombobox
      label='アプリID'
      apps={allApps}
      value={appId ?? ''}
      width='lg'
      onChange={(nextAppId, app) => {
        setAppId(nextAppId);
        setSpaceId(app?.spaceId ?? undefined);
      }}
    />
  );
}

export default function FormLogAppId() {
  return (
    <Suspense fallback={<Skeleton width='lg' height='input' />}>
      <FormLogAppIdComponent />
    </Suspense>
  );
}
