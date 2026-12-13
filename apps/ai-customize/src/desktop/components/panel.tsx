import {
  Badge,
  Drawer,
  PopoverMenu,
  PopoverMenuItem,
  PopoverMenuSeparator,
  type TabItem,
  Tabs,
} from '@repo/design-system';
import { getDeepActiveElement, useShadowRootContext } from '@repo/design-system/shadow';
import { loadable } from '@repo/jotai/utils';
import { useAtom, useAtomValue } from 'jotai';
import {
  FileCode2,
  MoreVertical,
  Palette,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Suspense, useEffect, useRef } from 'react';
import { buildNormalModeUrl, buildSafeModeUrl, type PanelTab } from '@/lib/browser-storage';
import { t } from '@/lib/i18n';
import { draggingAtom } from '../states/asset-edit';
import { chatAvailableAtom } from '../states/chat';
import { panelStateAtom, runtimeViewAtom, selectedAssetIdAtom } from '../states/launcher';
import { AiCustomizeIcon } from './ai-customize-icon';
import { AssetDetail } from './asset-detail';
import { AssetList } from './asset-list';
import { ChatPanel } from './chat/chat-panel';
import { PanelErrorBoundary, PanelLoading } from './panel-fallback';
import { StatusBanner } from './status-banner';
import { useBeforeUnloadGuard, useUnsavedGuard } from './use-unsaved-guard';

const canChatLoadableAtom = loadable(chatAvailableAtom);

/**
 * JS / CSS 一覧・詳細・AI チャットを管理するサイドドロワー（縦 100svh × 横 60svw 基準）
 *
 * - 非モーダル（`modal={false}`）で描画し、CSS プレビューや対象画面の確認を妨げない
 * - 開いたら見出しへフォーカスを移し、Tab はドロワー内で循環させ、閉じたら起動ボタンへ戻す
 * - `Escape` で閉じる（ドラッグ中・IME 変換中は閉じない）
 */
export function Panel(props: { onClosed: () => void }) {
  const shadow = useShadowRootContext();
  const [state, setState] = useAtom(panelStateAtom);
  const [selected, setSelected] = useAtom(selectedAssetIdAtom);
  const view = useAtomValue(runtimeViewAtom);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const guardUnsaved = useUnsavedGuard();
  const dragging = useAtomValue(draggingAtom);
  const chatAllowed = useAtomValue(canChatLoadableAtom);
  // 判定が済むまでは出さない(判定中・失敗は使えないものとして扱う)
  const showChat = chatAllowed.state === 'hasData' && chatAllowed.data;
  const tab: PanelTab = state.tab === 'chat' && !showChat ? 'js' : state.tab;
  const safeMode = view.phase === 'safe-mode';
  useBeforeUnloadGuard();

  // 一覧と詳細の行き来・削除・複製で、フォーカスしていた要素が消えたら見出しへ戻す
  // (Shadow Root の外へ落ちると `Escape` も Tab の循環も効かなくなる)
  // biome-ignore lint/correctness/useExhaustiveDependencies: 表示する画面が変わったときに確かめる
  useEffect(() => {
    const active = getDeepActiveElement();
    if (
      active === null ||
      active === document.body ||
      active === shadow?.shadowRoot.host ||
      shadow?.shadowRoot.activeElement === null
    ) {
      headingRef.current?.focus();
    }
  }, [selected, state.tab]);

  const close = () => {
    if (!guardUnsaved()) return;
    setState({ open: false });
    props.onClosed();
  };

  const changeTab = (next: PanelTab) => {
    if (!guardUnsaved()) return;
    setState({ tab: next });
    setSelected(null);
  };

  const tabItems: TabItem<PanelTab>[] = [
    {
      value: 'js',
      label: t('desktop.panel.tab.js'),
      icon: <FileCode2 className='size-4' strokeWidth={1.75} />,
      badge: (
        <Badge tone={view.applied.js.size > 0 ? 'primary' : 'neutral'} mono>
          {view.applied.js.size}
        </Badge>
      ),
    },
    {
      value: 'css',
      label: t('desktop.panel.tab.css'),
      icon: <Palette className='size-4' strokeWidth={1.75} />,
      badge: (
        <Badge tone={view.applied.css.size > 0 ? 'primary' : 'neutral'} mono>
          {view.applied.css.size}
        </Badge>
      ),
    },
    ...(showChat
      ? [
          {
            value: 'chat' as const,
            label: t('desktop.panel.tab.chat'),
            icon: <Sparkles className='size-4' strokeWidth={1.75} />,
          },
        ]
      : []),
  ];

  return (
    <Drawer.Root
      open
      onClose={close}
      side='right'
      size='wide'
      modal={false}
      dismissible={!dragging}
      trapFocus
    >
      <Drawer.Header
        icon={<AiCustomizeIcon className='size-5' />}
        closeLabel={t('desktop.panel.close')}
        actions={
          <PopoverMenu
            triggerIcon={<MoreVertical className='size-4' strokeWidth={1.75} />}
            triggerAriaLabel={t('desktop.panel.moreActions')}
            triggerSize='sm'
            align='end'
          >
            <PopoverMenuItem
              icon={<RefreshCw className='size-4' strokeWidth={1.75} />}
              onSelect={() => location.reload()}
            >
              {t('desktop.panel.reload')}
            </PopoverMenuItem>
            <PopoverMenuSeparator />
            <PopoverMenuItem
              href={safeMode ? buildNormalModeUrl(location.href) : buildSafeModeUrl(location.href)}
              tone={safeMode ? 'default' : 'destructive'}
              icon={
                safeMode ? (
                  <ShieldCheck className='size-4' strokeWidth={1.75} />
                ) : (
                  <ShieldAlert className='size-4' strokeWidth={1.75} />
                )
              }
            >
              {t(safeMode ? 'desktop.menu.exitSafeMode' : 'desktop.menu.safeMode')}
            </PopoverMenuItem>
          </PopoverMenu>
        }
      >
        <Drawer.Title ref={headingRef}>{t('desktop.panel.title')}</Drawer.Title>
      </Drawer.Header>
      <Tabs
        value={tab}
        onValueChange={changeTab}
        items={tabItems}
        fullWidth
        aria-label={t('desktop.panel.title')}
      />
      <StatusBanner />
      <Drawer.Body padding='none'>
        <PanelErrorBoundary>
          <Suspense fallback={<PanelLoading />}>
            {tab === 'chat' ? (
              <ChatPanel />
            ) : selected === null ? (
              <AssetList kind={tab} />
            ) : (
              <AssetDetail key={selected} assetId={selected} onBack={() => setSelected(null)} />
            )}
          </Suspense>
        </PanelErrorBoundary>
      </Drawer.Body>
    </Drawer.Root>
  );
}
