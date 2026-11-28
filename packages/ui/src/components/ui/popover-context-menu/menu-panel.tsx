import {
  type HTMLAttributes,
  type KeyboardEvent,
  type Ref,
  type RefCallback,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react';
import { type OpenSubState, PanelContext, usePanelContext, useRootContext } from './context';
import { getActiveElementIn, getMenuItems } from './dom';
import { getNextIndex } from './navigation';
import { ItemBase, Panel } from './styles';

/** マウスが親の別の項目に乗ってから、開いているサブメニューを閉じるまでの時間（ms） */
const SUB_CLOSE_DELAY = 150;

interface MenuPanelProps extends HTMLAttributes<HTMLDivElement> {
  /** 位置合わせなど、パネルが描画されたときの処理 */
  panelRef?: RefCallback<HTMLDivElement>;
  /** サブメニューのとき、自分を閉じて親の項目にフォーカスを戻す（ArrowLeft） */
  closeSelf?: () => void;
  variant?: 'root' | 'sub';
}

/** メニューとサブメニューに共通の、項目を並べるパネル。矢印キーでの移動を受け持つ */
export function MenuPanel({
  children,
  panelRef,
  closeSelf,
  variant = 'root',
  onKeyDown,
  ...rest
}: MenuPanelProps) {
  const { close } = useRootContext();
  const [openSub, setOpenSub] = useState<OpenSubState | null>(null);
  const elementRef = useRef<HTMLDivElement | null>(null);

  const setRefs = useCallback(
    (element: HTMLDivElement | null) => {
      elementRef.current = element;
      return panelRef?.(element);
    },
    [panelRef]
  );

  const focusPanel = useCallback(() => {
    elementRef.current?.focus({ preventScroll: true });
  }, []);

  const closeSubTimerRef = useRef<number | undefined>(undefined);
  const cancelCloseSub = useCallback(() => {
    window.clearTimeout(closeSubTimerRef.current);
    closeSubTimerRef.current = undefined;
  }, []);
  const scheduleCloseSub = useCallback(() => {
    // pointermove は移動中に何度も届くため、予約済みなら延長しない
    if (closeSubTimerRef.current !== undefined) {
      return;
    }
    closeSubTimerRef.current = window.setTimeout(() => {
      closeSubTimerRef.current = undefined;
      setOpenSub(null);
    }, SUB_CLOSE_DELAY);
  }, []);
  const changeOpenSub = useCallback(
    (next: OpenSubState | null) => {
      cancelCloseSub();
      setOpenSub(next);
    },
    [cancelCloseSub]
  );

  const panelContext = useMemo(
    () => ({
      openSub,
      setOpenSub: changeOpenSub,
      scheduleCloseSub,
      cancelCloseSub,
      focusPanel,
    }),
    [openSub, changeOpenSub, scheduleCloseSub, cancelCloseSub, focusPanel]
  );

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    const panel = event.currentTarget;
    // サブメニューの中のキー操作も React のツリーを通ってここに届くため、このパネルで起きたものだけを扱う
    if (
      event.defaultPrevented ||
      !(event.target instanceof Element) ||
      event.target.closest('[role="menu"]') !== panel
    ) {
      return;
    }
    switch (event.key) {
      case 'Escape':
        event.preventDefault();
        close();
        return;
      case 'Tab':
        // フォーカスをメニューの外に出さない
        event.preventDefault();
        return;
      case 'ArrowLeft':
        if (closeSelf) {
          event.preventDefault();
          closeSelf();
        }
        return;
    }
    const items = getMenuItems(panel);
    const current = items.findIndex((item) => item === getActiveElementIn(panel));
    const next = getNextIndex(current, items.length, event.key);
    if (next === null) {
      return;
    }
    event.preventDefault();
    const nextItem = items[next];
    // 項目が多くパネルがスクロールするとき、選んだ項目が見えるようにスクロールさせる
    nextItem?.focus();
    // マウスで開いたサブメニューは、キーボードでそれを開く項目から離れたら閉じる
    if (openSub && nextItem?.getAttribute('aria-expanded') !== 'true') {
      changeOpenSub(null);
    }
  };

  return (
    <PanelContext.Provider value={panelContext}>
      <Panel
        ref={setRefs}
        role='menu'
        aria-orientation='vertical'
        tabIndex={-1}
        data-variant={variant}
        onKeyDown={handleKeyDown}
        {...rest}
      >
        {children}
      </Panel>
    </PanelContext.Provider>
  );
}

export interface MenuItemElementProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onSelect'> {
  ref?: Ref<HTMLDivElement>;
  disabled?: boolean;
  /** クリック、Enter、Space で呼ぶ */
  onActivate: () => void;
  /** マウスが乗ったときに呼ぶ。省略すると、このパネルで開いているサブメニューを少し待ってから閉じる */
  onPointerHighlight?: () => void;
}

/** メニューの項目とサブメニューを開く項目に共通の要素 */
export function MenuItemElement({
  ref,
  disabled = false,
  onActivate,
  onPointerHighlight,
  onClick,
  onKeyDown,
  onFocus,
  onBlur,
  onPointerMove,
  onPointerLeave,
  ...rest
}: MenuItemElementProps) {
  const panel = usePanelContext();
  // フォーカスされている項目を強調する（Radix と同じく data-highlighted で表す）
  const [isHighlighted, setHighlighted] = useState(false);

  return (
    <ItemBase
      ref={ref}
      role='menuitem'
      tabIndex={disabled ? undefined : -1}
      aria-disabled={disabled || undefined}
      data-disabled={disabled ? '' : undefined}
      data-highlighted={isHighlighted ? '' : undefined}
      onFocus={(event) => {
        onFocus?.(event);
        setHighlighted(true);
      }}
      onBlur={(event) => {
        onBlur?.(event);
        setHighlighted(false);
      }}
      onPointerMove={(event) => {
        onPointerMove?.(event);
        if (disabled || event.pointerType !== 'mouse') {
          return;
        }
        const item = event.currentTarget;
        if (getActiveElementIn(item) !== item) {
          item.focus({ preventScroll: true });
        }
        if (onPointerHighlight) {
          onPointerHighlight();
        } else if (panel.openSub) {
          panel.scheduleCloseSub();
        }
      }}
      onPointerLeave={(event) => {
        onPointerLeave?.(event);
        if (!disabled && event.pointerType === 'mouse') {
          panel.focusPanel();
        }
      }}
      onClick={(event) => {
        onClick?.(event);
        if (!disabled && !event.defaultPrevented) {
          onActivate();
        }
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (disabled || event.defaultPrevented) {
          return;
        }
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onActivate();
        }
      }}
      {...rest}
    />
  );
}
