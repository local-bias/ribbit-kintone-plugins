import {
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useContext,
  useId,
  useMemo,
  useRef,
} from 'react';
import { createPortal } from 'react-dom';
import { LayerContext, SubContext, usePanelContext, useSubContext } from './context';
import { getMenuItems } from './dom';
import { MenuItemElement, type MenuItemElementProps, MenuPanel } from './menu-panel';
import { placeBeside } from './position';

/** サブメニューを開く項目（PopoverContextMenuSubTrigger）と、その中身（PopoverContextMenuSubContent）を囲む */
export function PopoverContextMenuSub({ children }: { children: ReactNode }) {
  const panel = usePanelContext();
  const id = useId();
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const isOpen = panel.openSub?.id === id;
  const focusFirst = isOpen && (panel.openSub?.focusFirst ?? false);
  const { setOpenSub } = panel;

  const value = useMemo(
    () => ({
      contentId: `${id}-content`,
      isOpen,
      focusFirst,
      triggerRef,
      open: (shouldFocusFirst: boolean) => setOpenSub({ id, focusFirst: shouldFocusFirst }),
      close: () => {
        setOpenSub(null);
        triggerRef.current?.focus({ preventScroll: true });
      },
    }),
    [id, isOpen, focusFirst, setOpenSub]
  );

  return <SubContext.Provider value={value}>{children}</SubContext.Provider>;
}

export type PopoverContextMenuSubTriggerProps = Omit<
  MenuItemElementProps,
  'onActivate' | 'onPointerHighlight' | 'ref'
>;

/** サブメニューを開く項目。マウスを乗せる、クリック、Enter / Space / ArrowRight で開く */
export function PopoverContextMenuSubTrigger({
  onKeyDown,
  ...rest
}: PopoverContextMenuSubTriggerProps) {
  const sub = useSubContext();
  const parentPanel = usePanelContext();

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    if (!event.defaultPrevented && event.key === 'ArrowRight') {
      event.preventDefault();
      sub.open(true);
    }
  };

  return (
    <MenuItemElement
      ref={sub.triggerRef}
      aria-haspopup='menu'
      aria-expanded={sub.isOpen}
      aria-controls={sub.isOpen ? sub.contentId : undefined}
      data-state={sub.isOpen ? 'open' : 'closed'}
      onActivate={() => sub.open(true)}
      onPointerHighlight={() => {
        if (sub.isOpen) {
          // 親の別の項目を横切って戻ってきたときは、予約された「閉じる」を取り消す
          parentPanel.cancelCloseSub();
        } else {
          sub.open(false);
        }
      }}
      onKeyDown={handleKeyDown}
      {...rest}
    />
  );
}

export interface PopoverContextMenuSubContentProps extends HTMLAttributes<HTMLDivElement> {
  /** サブメニューを開く項目との間の距離（px） */
  sideOffset?: number;
  /** サブメニューを開く項目の上端からのずれ（px） */
  alignOffset?: number;
}

/**
 * サブメニューの中身。親のメニューと同じレイヤー（最上位レイヤー）に、親のパネルの兄弟として描画する。
 * 親のパネルの子孫にしないのは、親のアニメーションの transform が位置の基準を変えてしまうため。
 */
export function PopoverContextMenuSubContent({
  children,
  sideOffset = 2,
  alignOffset = 0,
  onPointerEnter,
  ...rest
}: PopoverContextMenuSubContentProps) {
  const sub = useSubContext();
  // ここではまだ自分のパネルの Context の外なので、親のパネルが返る
  const parentPanel = usePanelContext();
  const layer = useContext(LayerContext);
  const { triggerRef, focusFirst } = sub;

  const placeAndFocus = useCallback(
    (panel: HTMLDivElement | null) => {
      if (!panel || !layer) {
        return;
      }
      const anchor = triggerRef.current;
      if (anchor) {
        // 開くときのアニメーション（scale）で縮んだ大きさにならないよう、変形の影響を受けない大きさで測る
        const position = placeBeside(
          anchor.getBoundingClientRect(),
          { width: panel.offsetWidth, height: panel.offsetHeight },
          { width: layer.clientWidth, height: layer.clientHeight },
          { sideOffset, alignOffset }
        );
        panel.style.left = `${position.x}px`;
        panel.style.top = `${position.y}px`;
      }
      if (focusFirst) {
        getMenuItems(panel)[0]?.focus({ preventScroll: true });
      }
    },
    [layer, triggerRef, focusFirst, sideOffset, alignOffset]
  );

  if (!sub.isOpen || !layer) {
    return null;
  }

  return createPortal(
    <MenuPanel
      id={sub.contentId}
      variant='sub'
      panelRef={placeAndFocus}
      closeSelf={sub.close}
      onPointerEnter={(event) => {
        onPointerEnter?.(event);
        // 親の項目を横切ってサブメニューにたどり着いたら、予約された「閉じる」を取り消す
        parentPanel.cancelCloseSub();
      }}
      {...rest}
    >
      {children}
    </MenuPanel>,
    layer
  );
}
