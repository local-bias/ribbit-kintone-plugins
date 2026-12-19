import { ChevronDown, Download, GripVertical, Plus, RotateCcw, Save, Upload } from 'lucide-react';
import { type ChangeEvent, type ReactNode, useRef, useState } from 'react';
import { cn } from '../../lib/cn';
import { Button } from '../button';
import { Dialog } from '../dialog';
import { PopoverMenu, PopoverMenuItem, PopoverMenuSeparator } from '../popover';
import { ToastViewport } from '../toast';

export interface ConfigShellProps {
  sidebar?: ReactNode;
  banner?: ReactNode;
  footer?: ReactNode;
  /** メインコンテンツ先頭に表示するお知らせ（バージョン更新通知など） */
  notice?: ReactNode;
  /** フッター下に埋め込むプロモーション iframe URL */
  promotionUrl?: string;
  children: ReactNode;
}

/**
 * kintone プラグイン設定画面の共通骨格。
 *
 * - 左: 条件サイドバー（省略可） / 中央: 設定コンテンツ / 右（広幅時）: バナー / 下: 固定アクションフッター
 * - `<ToastViewport />` を内包するため、アプリ側で別途配置する必要はない。
 */
export function ConfigShell({
  sidebar,
  banner,
  footer,
  notice,
  promotionUrl,
  children,
}: ConfigShellProps) {
  return (
    <div className='min-h-(--rb-config-min-h) bg-bg-subtle text-fg-body'>
      <div
        className={cn(
          'grid min-h-(--rb-config-min-h)',
          sidebar &&
            banner &&
            'grid-cols-1 lg:grid-cols-[var(--rb-config-sidebar-w)_minmax(0,1fr)] 2xl:grid-cols-[var(--rb-config-sidebar-w)_minmax(0,1fr)_var(--rb-config-banner-w)]',
          sidebar &&
            !banner &&
            'grid-cols-1 lg:grid-cols-[var(--rb-config-sidebar-w)_minmax(0,1fr)]',
          !sidebar &&
            banner &&
            'grid-cols-1 2xl:grid-cols-[minmax(0,1fr)_var(--rb-config-banner-w)]',
          !sidebar && !banner && 'grid-cols-1'
        )}
      >
        {sidebar && <div className='border-r border-hairline bg-surface'>{sidebar}</div>}
        <main className='min-w-0 p-6 sm:p-8'>
          {notice && <div className='mb-6 empty:hidden'>{notice}</div>}
          {children}
        </main>
        {banner && (
          <aside className='hidden border-l border-hairline bg-surface 2xl:block'>
            {/* 高さは --rb-config-banner-h（ビューポートに追従し、上限あり）。sticky の上端は kintone ヘッダー直下。余白はバナー側が持つためコンテナに padding は付けない */}
            <div className='sticky top-(--rb-kintone-header-h) h-(--rb-config-banner-h)'>
              <div className='h-full overflow-y-auto'>{banner}</div>
            </div>
          </aside>
        )}
      </div>
      {footer}
      {promotionUrl && (
        <iframe
          title='promotion'
          loading='lazy'
          src={promotionUrl}
          className='block h-16 w-full border-0'
        />
      )}
      <ToastViewport />
    </div>
  );
}

export interface ConfigSidebarProps {
  appendLabel?: string;
  onAppend?: () => void;
  children: ReactNode;
}

/**
 * 現行設定画面サイドバーの美学（純白・極薄ヘアライン・上部 Primary Outlined 追加ボタン）を継承したサイドバー枠。
 */
export function ConfigSidebar({
  appendLabel = '新しい設定',
  onAppend,
  children,
}: ConfigSidebarProps) {
  return (
    <aside className='sticky top-(--rb-kintone-header-h) flex max-h-(--rb-config-sidebar-max-h) flex-col bg-surface'>
      {onAppend && (
        <div className='border-b border-hairline p-4'>
          <Button
            variant='primary-outline'
            size='sm'
            fullWidth
            startIcon={<Plus className='h-4 w-4' strokeWidth={1.75} />}
            onClick={onAppend}
          >
            {appendLabel}
          </Button>
        </div>
      )}
      <nav className='flex flex-1 flex-col overflow-y-auto'>{children}</nav>
    </aside>
  );
}

export interface ConfigSidebarCommonItemProps {
  active: boolean;
  label?: string;
  badge?: ReactNode;
  onClick: () => void;
}

/**
 * 共通設定タブ。下のドラッグハンドル付き項目と左テキスト開始ライン（52px）を揃える。
 */
export function ConfigSidebarCommonItem({
  active,
  label = '共通設定',
  badge,
  onClick,
}: ConfigSidebarCommonItemProps) {
  return (
    <div
      className={cn(
        'border-0 border-r-2 bg-surface transition-[color,background-color,border-color] duration-150 ease-[var(--rb-ease)]',
        active
          ? 'border-r-primary bg-primary-wash text-primary active:bg-primary-wash-active'
          : 'border-r-transparent text-fg-body hover:bg-surface-subtle active:bg-primary-wash-active'
      )}
    >
      <button
        type='button'
        aria-current={active ? 'page' : undefined}
        onClick={onClick}
        className={cn(
          'flex w-full cursor-pointer items-center justify-between gap-2 border-0 bg-transparent py-4 pr-4 pl-13 text-left text-md leading-5',
          'focus-visible:outline-none focus-visible:shadow-focus-inset',
          active ? 'font-medium text-primary' : 'text-fg-body'
        )}
      >
        <span className='truncate'>{label}</span>
        {badge}
      </button>
    </div>
  );
}

export interface ConfigSidebarItemProps {
  active: boolean;
  dragging?: boolean;
  meta?: string;
  label: ReactNode;
  badge?: ReactNode;
  showGrip?: boolean;
  onClick: () => void;
}

/**
 * 現行サイドバーの条件タブ（右辺 2px コバルトライン × 透けるブルーウォッシュ × 2 段タイポ × ドラッグ時浮遊影）。
 */
export function ConfigSidebarItem({
  active,
  dragging = false,
  meta,
  label,
  badge,
  showGrip = true,
  onClick,
}: ConfigSidebarItemProps) {
  return (
    <div
      className={cn(
        'grid grid-cols-[auto_1fr] border-0 border-r-2 bg-surface',
        'transition-[color,background-color,border-color,box-shadow] duration-150 ease-[var(--rb-ease)]',
        active
          ? 'border-r-primary bg-primary-wash text-primary active:bg-primary-wash-active'
          : 'border-r-transparent text-fg-body hover:bg-surface-subtle active:bg-primary-wash-active',
        dragging && 'relative z-20 bg-surface shadow-elev-3'
      )}
    >
      {showGrip ? (
        <span
          className='grid cursor-grab place-items-center p-4 text-fg-subtle hover:text-fg-muted'
          aria-hidden='true'
        >
          <GripVertical className='h-5 w-5' strokeWidth={1.6} />
        </span>
      ) : (
        <span className='w-4' aria-hidden='true' />
      )}
      <button
        type='button'
        aria-current={active ? 'page' : undefined}
        onClick={onClick}
        className={cn(
          'flex w-full cursor-pointer items-center justify-between gap-2 border-0 bg-transparent py-2.5 pr-4 pl-0 text-left text-md leading-5',
          'focus-visible:outline-none focus-visible:shadow-focus-inset',
          active ? 'font-medium text-primary' : 'text-fg-body'
        )}
      >
        <span className='min-w-0 flex-1'>
          {meta && (
            <span
              className={cn(
                'block text-2xs font-normal leading-4',
                active ? 'text-primary/80' : 'text-fg-subtle'
              )}
            >
              {meta}
            </span>
          )}
          <span className='block truncate'>{label}</span>
        </span>
        {badge}
      </button>
    </div>
  );
}

export interface ConfigFooterLabels {
  save: string;
  back: string;
  moreActions: string;
  exportConfig: string;
  importConfig: string;
  resetConfig: string;
  resetDialogTitle: string;
  resetDialogMessage: string;
  resetCancel: string;
  resetConfirm: string;
  closeDialog?: string;
}

const DEFAULT_FOOTER_LABELS: ConfigFooterLabels = {
  save: '設定を保存',
  back: 'プラグイン一覧へ戻る',
  moreActions: 'その他の操作',
  exportConfig: '設定をエクスポート',
  importConfig: '設定をインポート',
  resetConfig: '設定をリセット',
  resetDialogTitle: '設定をリセットしますか？',
  resetDialogMessage:
    '現在のプラグイン設定を初期状態に戻します。この操作は「設定を保存」を押すまで確定されません。',
  resetCancel: 'キャンセル',
  resetConfirm: '初期状態に戻す',
  closeDialog: '閉じる',
};

export interface ConfigFooterProps {
  saving?: boolean;
  /** 保存ボタンのみ個別に無効化する（復元エラー時の上書き防止ロック等） */
  saveDisabled?: boolean;
  onSave: () => void | Promise<void>;
  onBack?: () => void;
  onExport?: () => void | Promise<void>;
  onImport?: (event: ChangeEvent<HTMLInputElement>) => void | Promise<void>;
  onReset?: () => void | Promise<void>;
  labels?: Partial<ConfigFooterLabels>;
}

/**
 * 設定画面の固定アクションフッター。
 * 保存・戻るボタンに加え、エクスポート／インポート／確認ダイアログ付きリセットを統一提供する。
 */
export function ConfigFooter({
  saving = false,
  saveDisabled = false,
  onSave,
  onBack = () => history.back(),
  onExport,
  onImport,
  onReset,
  labels: labelsProp,
}: ConfigFooterProps) {
  const labels: ConfigFooterLabels = { ...DEFAULT_FOOTER_LABELS, ...labelsProp };
  const [resetOpen, setResetOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const hasSecondaryActions = Boolean(onExport || onImport || onReset);

  const runSafely = (action: () => void | Promise<void>) => {
    try {
      void Promise.resolve(action()).catch(() => {
        // 呼び出し元のストア側で通知済みのため、Unhandled Rejection のみ抑止する
      });
    } catch {
      // 同期例外も抑止する
    }
  };

  return (
    <>
      <footer className='sticky bottom-0 z-30 flex flex-wrap items-center justify-between gap-3 border-t border-hairline bg-surface px-6 py-3 shadow-elev-footer sm:px-8'>
        <div className='flex flex-wrap items-center gap-2.5'>
          <Button
            variant='primary'
            size='sm'
            loading={saving}
            disabled={saveDisabled || saving}
            startIcon={<Save className='h-4 w-4' strokeWidth={1.75} />}
            onClick={() => runSafely(onSave)}
          >
            {labels.save}
          </Button>
          <Button variant='outline' size='sm' disabled={saving} onClick={onBack}>
            {labels.back}
          </Button>
        </div>

        {hasSecondaryActions && (
          <div className='flex items-center gap-2'>
            {onImport && (
              <input
                ref={fileInputRef}
                type='file'
                accept='.json,application/json'
                disabled={saving}
                className='sr-only'
                onChange={(event) => {
                  const input = event.currentTarget;
                  let result: void | Promise<void>;
                  try {
                    result = onImport(event);
                  } catch {
                    input.value = '';
                    return;
                  }
                  void Promise.resolve(result)
                    .catch(() => {})
                    .finally(() => {
                      // 非同期の FileList 読み込み完了後に同一ファイルの再選択を許可する
                      input.value = '';
                    });
                }}
              />
            )}
            <PopoverMenu
              triggerLabel={labels.moreActions}
              triggerVariant='ghost'
              triggerSize='sm'
              disabled={saving}
              triggerEndIcon={<ChevronDown className='h-4 w-4' strokeWidth={1.75} />}
            >
              {onExport && (
                <PopoverMenuItem
                  disabled={saving}
                  icon={<Download className='size-4.5' strokeWidth={1.5} />}
                  onSelect={() => runSafely(onExport)}
                >
                  {labels.exportConfig}
                </PopoverMenuItem>
              )}
              {onImport && (
                <PopoverMenuItem
                  disabled={saving}
                  icon={<Upload className='size-4.5' strokeWidth={1.5} />}
                  onSelect={() => fileInputRef.current?.click()}
                >
                  {labels.importConfig}
                </PopoverMenuItem>
              )}
              {(onExport || onImport) && onReset && <PopoverMenuSeparator />}
              {onReset && (
                <PopoverMenuItem
                  tone='destructive'
                  disabled={saving}
                  icon={<RotateCcw className='size-4.5' strokeWidth={1.5} />}
                  onSelect={() => setResetOpen(true)}
                >
                  {labels.resetConfig}
                </PopoverMenuItem>
              )}
            </PopoverMenu>
          </div>
        )}
      </footer>

      {onReset && (
        <Dialog.Root open={resetOpen} onClose={() => setResetOpen(false)} size='sm'>
          <Dialog.Header closeLabel={labels.closeDialog}>
            <Dialog.Title>{labels.resetDialogTitle}</Dialog.Title>
          </Dialog.Header>
          <Dialog.Body>
            <p className='m-0 text-sm leading-[1.7] text-fg-body'>{labels.resetDialogMessage}</p>
          </Dialog.Body>
          <Dialog.Footer>
            <Button variant='outline' onClick={() => setResetOpen(false)}>
              {labels.resetCancel}
            </Button>
            <Button
              variant='destructive'
              onClick={() => {
                setResetOpen(false);
                runSafely(onReset);
              }}
            >
              {labels.resetConfirm}
            </Button>
          </Dialog.Footer>
        </Dialog.Root>
      )}
    </>
  );
}

export interface ConfigBannerProps {
  url: string;
  title?: string;
}

/**
 * 設定画面右ペイン用のバナー iframe。
 * `ConfigShell` の `banner` スロットなど、高さが確定した親コンテナ内で使用する。
 */
export function ConfigBanner({ url, title = 'sidebar-banner' }: ConfigBannerProps) {
  return <iframe title={title} loading='lazy' src={url} className='block h-full w-full border-0' />;
}
