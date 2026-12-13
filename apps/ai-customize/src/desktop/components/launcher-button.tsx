import { FloatingActionButton } from '@repo/design-system';
import { useAtomValue } from 'jotai';
import { AlertTriangle, Clock } from 'lucide-react';
import type { MouseEventHandler, Ref } from 'react';
import { t } from '@/lib/i18n';
import { summarizeLauncher } from '@/lib/launcher-status';
import { runtimeViewAtom } from '../states/launcher';
import { AiCustomizeIcon } from './ai-customize-icon';

type Props = {
  ref?: Ref<HTMLButtonElement>;
  expanded: boolean;
  onClick: MouseEventHandler<HTMLButtonElement>;
};

/**
 * 画面右下に常時見える起動ボタン
 *
 * 状態は色だけで伝えず、記号と読み上げ用の文言を添える(docs/06-ui.md 10章)
 */
export function LauncherButton({ ref, expanded, onClick }: Props) {
  const view = useAtomValue(runtimeViewAtom);
  const summary = summarizeLauncher({
    phase: view.phase,
    appliedIds: new Set([...view.applied.js, ...view.applied.css]),
    problemAssetIds: new Set(view.problems.keys()),
  });
  const states = [
    summary.safeMode ? t('desktop.launcher.safeMode') : null,
    summary.appliedCount > 0 ? t('desktop.launcher.applied', String(summary.appliedCount)) : null,
    summary.notLoaded ? t('desktop.launcher.notLoaded') : null,
    summary.hasProblems ? t('desktop.launcher.problems') : null,
  ].filter((state): state is string => state !== null);
  const label = [t('desktop.launcher.open'), ...states].join(' / ');

  const status = summary.notLoaded
    ? {
        tone: 'warning' as const,
        icon: <Clock className='size-3' strokeWidth={2.25} />,
      }
    : summary.hasProblems
      ? {
          tone: 'destructive' as const,
          icon: <AlertTriangle className='size-3' strokeWidth={2.25} />,
        }
      : undefined;

  return (
    <FloatingActionButton
      ref={ref}
      aria-label={label}
      aria-expanded={expanded}
      tooltip={label}
      active={expanded}
      muted={summary.safeMode}
      count={summary.appliedCount}
      status={status}
      onClick={onClick}
    >
      <AiCustomizeIcon className='size-7' />
    </FloatingActionButton>
  );
}
