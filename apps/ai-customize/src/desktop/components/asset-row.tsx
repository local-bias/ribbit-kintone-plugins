import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Badge, IconButton, Switch, Tooltip } from '@repo/design-system';
import { clsx } from 'clsx';
import { useAtomValue, useSetAtom } from 'jotai';
import { AlertTriangle, ChevronRight, GripVertical } from 'lucide-react';
import type { KeyboardEvent, MouseEvent } from 'react';
import type { AssetRow as AssetRowModel } from '@/lib/asset-panel';
import { decideToggle } from '@/lib/asset-toggle';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import { formatRelativeTime } from '@/lib/relative-time';
import {
  pendingReloadIdsAtom,
  selectedAssetIdAtom,
  servicesAtom,
  toggleAssetAtom,
} from '../states/launcher';
import { assetTitle, permissionChips, problemLabel } from './asset-labels';
import { isTrustedEvent, useEditAction } from './use-edit-action';

/** 並べ替えの可否。`lockedReason`が空でなければ、ハンドルを無効にして理由を出す */
export type RowReorder = { enabled: boolean; lockedReason: string };

/** 一覧の1行(ドラッグハンドル・タイトル・影響範囲・有効スイッチ・権限・状態) */
export function AssetRow(props: { row: AssetRowModel; reorder: RowReorder }) {
  const { row, reorder } = props;
  const { asset } = row;
  const sortable = useSortable({ id: asset.id, disabled: !reorder.enabled });
  const services = useAtomValue(servicesAtom);
  const pendingReload = useAtomValue(pendingReloadIdsAtom);
  const select = useSetAtom(selectedAssetIdAtom);
  const toggle = useSetAtom(toggleAssetAtom);
  const [busy, run] = useEditAction();

  const title = assetTitle(asset);
  const action = decideToggle({ enabled: asset.enabled, muted: row.muted, access: row.access });
  const disabledReason =
    action.type === 'forbidden'
      ? t(
          action.reason === 'unavailable'
            ? 'desktop.toggle.unavailable'
            : 'desktop.toggle.noPermission'
        )
      : action.type === 'mute'
        ? t(
            row.access.unavailable
              ? 'desktop.panel.unavailableHint'
              : 'desktop.panel.noPermissionHint'
          )
        : '';
  const isSelf = asset.ownerCode !== '' && asset.ownerCode === services?.loginUserCode;
  const updated =
    row.updatedAt === null ? '' : formatRelativeTime(row.updatedAt, new Date(), LANGUAGE ?? 'ja');

  const handleSwitchClick = (event: MouseEvent<HTMLButtonElement>) => {
    // 有効にする(できることが増える)操作は、利用者の操作によるものだけを受け付ける
    if (!row.switchedOn && !isTrustedEvent(event)) {
      event.preventDefault();
    }
  };

  const handleToggle = () => {
    void run(() => toggle({ asset, muted: row.muted, access: row.access }));
  };

  const handleOpenDetailKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      select(asset.id);
    }
  };

  return (
    <li
      ref={sortable.setNodeRef}
      data-dragging={sortable.isDragging ? 'true' : undefined}
      style={{
        transform: CSS.Transform.toString(sortable.transform),
        transition: sortable.transition,
      }}
      className={clsx(
        'relative flex items-center gap-3 bg-surface px-4 py-3.5',
        'motion-safe:transition-colors duration-150 ease-[var(--rb-ease)]',
        sortable.isDragging ? 'z-10 bg-surface shadow-elev-3' : 'hover:bg-bg-subtle'
      )}
    >
      <Tooltip content={reorder.lockedReason || t('desktop.order.hint')} placement='right'>
        <span className='inline-flex shrink-0 touch-none'>
          <IconButton
            ref={sortable.setActivatorNodeRef}
            size='sm'
            disabled={!reorder.enabled}
            aria-label={t('desktop.order.handle', title)}
            {...sortable.attributes}
            {...sortable.listeners}
          >
            <GripVertical className='size-4' strokeWidth={1.75} />
          </IconButton>
        </span>
      </Tooltip>

      {/* biome-ignore lint/a11y/useSemanticElements: タイトルとメタ情報・バッジ群をブロックとして選択可能にする */}
      <div
        role='button'
        tabIndex={0}
        aria-label={t('desktop.row.openDetail', title)}
        onClick={() => select(asset.id)}
        onKeyDown={handleOpenDetailKeyDown}
        className='group min-w-0 flex-1 cursor-pointer rounded-control py-0.5 outline-none focus-visible:shadow-focus'
      >
        <div className='flex flex-wrap items-center gap-2'>
          <span className='text-sm font-semibold text-fg wrap-anywhere group-hover:text-primary group-hover:underline'>
            {title}
          </span>
          <Badge tone={asset.scope === 'public' ? 'primary' : 'neutral'}>
            {t(asset.scope === 'public' ? 'desktop.row.scope.public' : 'desktop.row.scope.private')}
          </Badge>
          {permissionChips(asset).map((chip) => (
            <Badge
              key={chip.label}
              tone={chip.caution ? 'warning' : 'neutral'}
              icon={chip.caution ? <AlertTriangle className='size-3' strokeWidth={2} /> : undefined}
            >
              {chip.label}
            </Badge>
          ))}
        </div>

        <div className='mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-muted'>
          <span className='tabular-nums'>
            {[`#${asset.id}`, isSelf ? t('desktop.row.owner.self') : row.ownerName, updated]
              .filter(Boolean)
              .join(' · ')}
          </span>
          {row.muted && <Badge tone='neutral'>{t('desktop.row.muted')}</Badge>}
          {pendingReload.has(asset.id) && (
            <Badge tone='primary'>{t('desktop.row.reloadToApply')}</Badge>
          )}
          {row.problems.map((problem) => (
            <Badge
              key={problem}
              tone='destructive'
              icon={<AlertTriangle className='size-3' strokeWidth={2} />}
            >
              {problemLabel(problem)}
            </Badge>
          ))}
        </div>
      </div>

      <div className='flex shrink-0 items-center gap-2'>
        <Tooltip content={disabledReason} placement='left'>
          <Switch
            size='sm'
            checked={row.switchedOn}
            onClick={handleSwitchClick}
            onCheckedChange={handleToggle}
            disabled={busy || action.type === 'forbidden'}
            aria-label={t('desktop.row.toggle', title)}
          />
        </Tooltip>
        <IconButton
          size='sm'
          aria-label={t('desktop.row.openDetail', title)}
          onClick={() => select(asset.id)}
        >
          <ChevronRight className='size-4' strokeWidth={1.75} />
        </IconButton>
      </div>
    </li>
  );
}
