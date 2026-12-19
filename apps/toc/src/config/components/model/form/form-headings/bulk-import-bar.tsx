import { Button, Card, Inline, rbToast, Skeleton } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { Wand2 } from 'lucide-react';
import { type FC, memo, Suspense, useMemo } from 'react';
import { appLayoutCatalogAtom } from '@/config/states/kintone';
import { conditionsAtom } from '@/config/states/plugin';
import { buildImportedConditions } from '@/lib/layout';
import type { HeadingTargetType } from '@/schema/plugin-config';

const Component: FC = () => {
  const catalog = useAtomValue(appLayoutCatalogAtom);
  const [conditions, setConditions] = useAtom(conditionsAtom);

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
      rbToast.success(`${labelName}を${addedCount}件取り込みました`);
    } else {
      rbToast.info(`新たに取り込む${labelName}はありませんでした`);
    }
  };

  return (
    <Card padding='sm' subtle>
      <Inline gap='xs' align='center'>
        <span className='mr-1 flex items-center gap-1 text-xs font-medium text-fg-muted'>
          <Wand2 className='size-4' aria-hidden='true' />
          フォームから一括取り込み:
        </span>
        <Button
          size='sm'
          variant='outline'
          disabled={catalog.groups.length === 0}
          onClick={() => importTargets(['group'], 'グループ')}
        >
          グループ（{catalog.groups.length}）
        </Button>
        <Button
          size='sm'
          variant='outline'
          disabled={uniqueLabelCount === 0}
          onClick={() => importTargets(['label'], 'ラベル')}
        >
          ラベル（{uniqueLabelCount}）
        </Button>
        <Button
          size='sm'
          variant='outline'
          disabled={catalog.spaces.length === 0}
          onClick={() => importTargets(['space'], 'スペース')}
        >
          スペース（{catalog.spaces.length}）
        </Button>
      </Inline>
    </Card>
  );
};

const Container: FC = () => (
  <Suspense fallback={<Skeleton width='lg' height='input' />}>
    <Component />
  </Suspense>
);

export default memo(Container);
