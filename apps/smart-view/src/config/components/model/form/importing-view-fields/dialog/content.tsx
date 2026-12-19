import { Button, Dialog, EmptyState, Loader, rbToast, Skeleton, Stack } from '@repo/design-system';
import { useAtomValue } from 'jotai';
import { useAtomCallback } from 'jotai/utils';
import { type FC, Suspense, useCallback } from 'react';
import { getNewViewField } from '@/lib/plugin';
import { listViewDialogShownAtom } from '../../../../../states/importing-view-fields';
import { listViewsAtom } from '../../../../../states/kintone';
import { getConditionPropertyAtom } from '../../../../../states/plugin';

type Props = {
  readonly onListItemClick: (id: string) => void;
};

const Component: FC<Props> = ({ onListItemClick }) => {
  const listViews = useAtomValue(listViewsAtom);

  if (!listViews) {
    return (
      <Stack gap='xs'>
        <Skeleton width='full' height='md' />
        <Skeleton width='full' height='md' />
        <Skeleton width='full' height='md' />
      </Stack>
    );
  }

  const entries = Object.entries(listViews);
  if (entries.length === 0) {
    return <EmptyState title='インポート可能な一覧がありません' />;
  }

  return (
    <Stack gap='xs'>
      {entries.map(([name, { id }]) => (
        <Button key={id} variant='outline' fullWidth onClick={() => onListItemClick(id)}>
          {name}
        </Button>
      ))}
    </Stack>
  );
};

const Container: FC = () => {
  const onListItemClick = useAtomCallback(
    useCallback(async (get, set, id: string) => {
      try {
        const viewsSnapshot = await get(listViewsAtom);

        if (!viewsSnapshot) {
          return;
        }

        const selectedView = Object.values(viewsSnapshot).find((view) => view.id === id);

        if (!selectedView) {
          rbToast.error('フィールド情報の取得に失敗しました');
          return;
        }

        if (selectedView.type === 'LIST') {
          set(
            getConditionPropertyAtom('viewFields'),
            selectedView.fields.map((fieldCode) => ({
              ...getNewViewField(),
              fieldCode,
            }))
          );
        }
      } finally {
        set(listViewDialogShownAtom, false);
      }
    }, [])
  );

  return (
    <Dialog.Body>
      <Suspense fallback={<Loader label='アプリ情報を取得しています' />}>
        <Component onListItemClick={onListItemClick} />
      </Suspense>
    </Dialog.Body>
  );
};

export default Container;
