import { Button } from '@repo/design-system';
import { useAtomValue, useSetAtom } from 'jotai';
import { Maximize2, Minimize2 } from 'lucide-react';
import type { FC } from 'react';
import { t } from '@/lib/i18n';
import { isMaximizedAtom, toggleMaximizedAtom } from '../public-state';

/** ボードの全画面表示を切り替えるボタン */
export const MaximizeButton: FC = () => {
  const isMaximized = useAtomValue(isMaximizedAtom);
  const toggleMaximized = useSetAtom(toggleMaximizedAtom);
  const Icon = isMaximized ? Minimize2 : Maximize2;

  return (
    <Button
      variant='outline'
      size='sm'
      startIcon={<Icon className='size-3.5' strokeWidth={1.75} />}
      onClick={toggleMaximized}
    >
      {/* 狭い画面ではツールバーの段数を増やさないよう、アイコンだけを見せる */}
      <span className='max-sm:sr-only'>
        {t(isMaximized ? 'desktop.toolbar.restore' : 'desktop.toolbar.maximize')}
      </span>
    </Button>
  );
};
