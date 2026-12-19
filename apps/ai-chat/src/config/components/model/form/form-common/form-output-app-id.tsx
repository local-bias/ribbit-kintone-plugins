import { AppCombobox, Skeleton } from '@repo/design-system';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { Suspense } from 'react';
import { allKintoneAppsState } from '@/config/states/kintone';
import { outputAppIdAtom, outputAppSpaceIdAtom } from '@/config/states/plugin';

function FormOutputAppIdComponent() {
  const allApps = useAtomValue(allKintoneAppsState);
  const [appId, setAppId] = useAtom(outputAppIdAtom);
  const setSpaceId = useSetAtom(outputAppSpaceIdAtom);

  return (
    <AppCombobox
      label='アプリID'
      apps={allApps}
      value={appId}
      width='lg'
      onChange={(nextAppId, app) => {
        setAppId(nextAppId);
        setSpaceId(app?.spaceId ?? undefined);
      }}
    />
  );
}

export default function FormOutputAppId() {
  return (
    <Suspense fallback={<Skeleton width='lg' height='input' />}>
      <FormOutputAppIdComponent />
    </Suspense>
  );
}
