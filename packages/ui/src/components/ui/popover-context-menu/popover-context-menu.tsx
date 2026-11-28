import {
  Children,
  cloneElement,
  type HTMLAttributes,
  type MouseEvent,
  type MouseEventHandler,
  type PointerEvent,
  type PointerEventHandler,
  type ReactElement,
  type ReactNode,
  useCallback,
  useMemo,
  useRef,
  useState,
  type WheelEvent,
} from 'react';
import { LayerContext, RootContext, useRootContext } from './context';
import { getDeepActiveElement, showPopover } from './dom';
import { MenuItemElement, type MenuItemElementProps, MenuPanel } from './menu-panel';
import { type Point, placeAtPoint } from './position';
import { Layer, SeparatorBase } from './styles';

/** タッチ操作で、長押しとみなしてメニューを開くまでの時間（ms）。Radix と同じ値 */
const LONG_PRESS_DELAY = 700;

/** 項目を選んだときに onSelect に渡すイベントの種類 */
const ITEM_SELECT_EVENT = 'popover-context-menu.select';

/**
 * 右クリックメニュー。Radix の ContextMenu と同じ組み立て方で使える。
 *
 * Radix との違い:
 * - メニューを popover="manual" で最上位レイヤーに描画する。Portal は不要で、
 *   Shadow Root の中で使ってもそのまま Shadow Root のスタイルが当たり、kintone 側の overflow や z-index の影響を受けない
 * - 矢印キーでの移動を、document.activeElement ではなく同じツリーの activeElement で判定するため、Shadow Root の中でも動く
 * - 開いている間はページのスクロールを止めず、メニューの外でホイールを回すかウィンドウの大きさが変わると閉じる
 *
 * Radix にあって、まだないもの: 文字キーでの項目の頭出し（typeahead）、PageUp / PageDown、
 * サブメニューへ移動する経路の三角形の判定（代わりに、親の別の項目に乗ってから閉じるまで少し待つ）、
 * onOpenChange、modal={false}
 *
 * @example
 * <PopoverContextMenuRoot>
 *   <PopoverContextMenuTrigger asChild><div>右クリックする要素</div></PopoverContextMenuTrigger>
 *   <PopoverContextMenuContent>
 *     <PopoverContextMenuItem onSelect={open}>開く</PopoverContextMenuItem>
 *   </PopoverContextMenuContent>
 * </PopoverContextMenuRoot>
 */
export function PopoverContextMenuRoot({ children }: { children: ReactNode }) {
  const [point, setPoint] = useState<Point | null>(null);
  const open = useCallback((next: Point) => setPoint(next), []);
  const close = useCallback(() => setPoint(null), []);
  const value = useMemo(() => ({ point, open, close }), [point, open, close]);
  return <RootContext.Provider value={value}>{children}</RootContext.Provider>;
}

interface TriggerChildProps {
  onContextMenu?: MouseEventHandler;
  onPointerDown?: PointerEventHandler;
  onPointerMove?: PointerEventHandler;
  onPointerUp?: PointerEventHandler;
  onPointerCancel?: PointerEventHandler;
}

export interface PopoverContextMenuTriggerProps {
  /** 右クリック（タッチ操作では長押し）でメニューを開く要素。1つだけ渡す */
  children: ReactElement;
  /**
   * Radix と同じ書き方にするために受け取る。常に子要素にイベントを付ける（ラッパー要素を足さない）。
   */
  asChild?: boolean;
  disabled?: boolean;
}

export function PopoverContextMenuTrigger({
  children,
  disabled = false,
}: PopoverContextMenuTriggerProps) {
  const { open } = useRootContext();
  const longPressTimerRef = useRef<number | undefined>(undefined);
  // 子要素の props のうち、ここで読むのはイベントハンドラだけ。すでに持っているものはメニューの処理の前に呼ぶ
  const child = Children.only(children) as ReactElement<TriggerChildProps>;
  const childProps = child.props;

  const clearLongPress = () => {
    window.clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = undefined;
  };

  const cancelLongPressOnTouch = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') {
      clearLongPress();
    }
  };

  return cloneElement(child, {
    onContextMenu: (event: MouseEvent) => {
      childProps.onContextMenu?.(event);
      if (disabled || event.defaultPrevented) {
        return;
      }
      clearLongPress();
      event.preventDefault();
      open({ x: event.clientX, y: event.clientY });
    },
    onPointerDown: (event: PointerEvent) => {
      childProps.onPointerDown?.(event);
      if (disabled || event.defaultPrevented || event.pointerType === 'mouse') {
        return;
      }
      // iOS の Safari は長押しで contextmenu を発火しないため、自前で長押しを判定する
      clearLongPress();
      const point = { x: event.clientX, y: event.clientY };
      longPressTimerRef.current = window.setTimeout(() => open(point), LONG_PRESS_DELAY);
    },
    onPointerMove: (event: PointerEvent) => {
      childProps.onPointerMove?.(event);
      cancelLongPressOnTouch(event);
    },
    onPointerUp: (event: PointerEvent) => {
      childProps.onPointerUp?.(event);
      cancelLongPressOnTouch(event);
    },
    onPointerCancel: (event: PointerEvent) => {
      childProps.onPointerCancel?.(event);
      cancelLongPressOnTouch(event);
    },
  });
}

/** メニューの中身。開いている間だけ、画面全体を覆うレイヤーを最上位レイヤーに載せて描画する */
export function PopoverContextMenuContent({ children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  const { point, close } = useRootContext();
  const [layer, setLayer] = useState<HTMLElement | null>(null);
  /**
   * レイヤーの上で押し始めたか。
   * 長押しで開いたとき、指を離した直後の click がレイヤーに届くため、それでは閉じないようにする。
   */
  const isPressStartedOnLayerRef = useRef(false);

  const showLayer = useCallback(
    (element: HTMLDivElement | null) => {
      if (!element || !point) {
        return;
      }
      // 閉じたときにフォーカスを戻す先。Shadow Root の中まで降りて探す
      const previouslyFocused = getDeepActiveElement(element.ownerDocument);
      showPopover(element);
      setLayer(element);

      const panel = element.firstElementChild;
      if (panel instanceof HTMLElement) {
        // 開くときのアニメーション（scale）で縮んだ大きさにならないよう、変形の影響を受けない大きさで測る
        const position = placeAtPoint(
          point,
          { width: panel.offsetWidth, height: panel.offsetHeight },
          { width: element.clientWidth, height: element.clientHeight }
        );
        panel.style.left = `${position.x}px`;
        panel.style.top = `${position.y}px`;
        panel.focus({ preventScroll: true });
      }

      // 画面の大きさが変わると、メニューと右クリックした要素の位置がずれるため閉じる
      const view = element.ownerDocument.defaultView;
      view?.addEventListener('resize', close);

      return () => {
        view?.removeEventListener('resize', close);
        setLayer(null);
        if (previouslyFocused?.isConnected) {
          previouslyFocused.focus({ preventScroll: true });
        }
      };
    },
    [point, close]
  );

  if (!point) {
    return null;
  }

  // メニューの外（レイヤー自身）のクリックと右クリックで閉じる。レイヤーが受け止めるので下の要素には届かない
  const handleLayerPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    isPressStartedOnLayerRef.current = event.target === event.currentTarget;
  };
  const handleLayerClick = (event: MouseEvent<HTMLDivElement>) => {
    const isPressStartedOnLayer = isPressStartedOnLayerRef.current;
    isPressStartedOnLayerRef.current = false;
    if (isPressStartedOnLayer && event.target === event.currentTarget) {
      close();
    }
  };
  // メニューの外でホイールを回すと裏のページだけがスクロールし、どの要素のメニューかわからなくなるため閉じる
  const handleLayerWheel = (event: WheelEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) {
      close();
    }
  };
  const handleLayerContextMenu = (event: MouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (event.target === event.currentTarget) {
      close();
    }
  };

  return (
    <LayerContext.Provider value={layer}>
      <Layer
        ref={showLayer}
        popover='manual'
        onPointerDown={handleLayerPointerDown}
        onClick={handleLayerClick}
        onContextMenu={handleLayerContextMenu}
        onWheel={handleLayerWheel}
      >
        <MenuPanel {...rest}>{children}</MenuPanel>
      </Layer>
    </LayerContext.Provider>
  );
}

export interface PopoverContextMenuItemProps
  extends Omit<MenuItemElementProps, 'onActivate' | 'onPointerHighlight'> {
  /**
   * 項目を選んだときに呼ぶ。event.preventDefault() を呼ぶと、メニューを閉じない。
   */
  onSelect?: (event: Event) => void;
}

export function PopoverContextMenuItem({ onSelect, ...rest }: PopoverContextMenuItemProps) {
  const { close } = useRootContext();

  const handleActivate = () => {
    const event = new Event(ITEM_SELECT_EVENT, { cancelable: true });
    onSelect?.(event);
    if (!event.defaultPrevented) {
      close();
    }
  };

  return <MenuItemElement onActivate={handleActivate} {...rest} />;
}

/** 削除など、取り消せない操作の項目 */
export function PopoverContextMenuDestructiveItem(props: PopoverContextMenuItemProps) {
  return <PopoverContextMenuItem data-variant='destructive' {...props} />;
}

export function PopoverContextMenuSeparator(props: HTMLAttributes<HTMLDivElement>) {
  return <SeparatorBase role='separator' aria-orientation='horizontal' {...props} />;
}
