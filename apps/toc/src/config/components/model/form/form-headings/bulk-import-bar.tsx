import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh';
import { Button, Skeleton } from '@mui/material';
import { useAtom, useAtomValue } from 'jotai';
import { useSnackbar } from 'notistack';
import { type FC, memo, Suspense, useMemo } from 'react';
import { appLayoutCatalogAtom } from '@/config/states/kintone';
import { conditionsAtom } from '@/config/states/plugin';
import { buildImportedConditions } from '@/lib/layout';
import type { HeadingTargetType } from '@/schema/plugin-config';

const Component: FC = () => {
  const catalog = useAtomValue(appLayoutCatalogAtom);
  const [conditions, setConditions] = useAtom(conditionsAtom);
  const { enqueueSnackbar } = useSnackbar();

  const uniqueLabelCount = useMemo(
    () => new Set(catalog.labels.map((l) => l.key)).size,
    [catalog.labels]
  );

  const importTargets = (targetTypes: HeadingTargetType[], labelName: string) => {
    const prevNonEmptyCount = conditions.filter((c) => c.targetKey !== '' || c.label !== '').length;
    const next = buildImportedConditions(catalog, conditions, targetTypes);
    const addedCount = next === conditions ? 0 : next.length - prevNonEmptyCount;

    if (addedCount > 0) {
      setConditions(next);
      enqueueSnackbar(`${labelName}を${addedCount}件取り込みました`, { variant: 'success' });
    } else {
      enqueueSnackbar(`新たに取り込む${labelName}はありませんでした`, { variant: 'info' });
    }
  };

  return (
    <div className='flex flex-wrap items-center gap-2 mb-4 p-3 rounded-md border border-border bg-muted/30'>
      <span className='text-xs font-medium text-foreground/70 flex items-center gap-1 mr-1'>
        <AutoFixHighIcon fontSize='small' />
        フォームから一括取り込み:
      </span>
      <Button
        size='small'
        variant='outlined'
        disabled={catalog.groups.length === 0}
        onClick={() => importTargets(['group'], 'グループ')}
      >
        グループ（{catalog.groups.length}）
      </Button>
      <Button
        size='small'
        variant='outlined'
        disabled={uniqueLabelCount === 0}
        onClick={() => importTargets(['label'], 'ラベル')}
      >
        ラベル（{uniqueLabelCount}）
      </Button>
      <Button
        size='small'
        variant='outlined'
        disabled={catalog.spaces.length === 0}
        onClick={() => importTargets(['space'], 'スペース')}
      >
        スペース（{catalog.spaces.length}）
      </Button>
    </div>
  );
};

const Container: FC = () => (
  <Suspense fallback={<Skeleton variant='rounded' width={520} height={48} sx={{ mb: 2 }} />}>
    <Component />
  </Suspense>
);

export default memo(Container);
