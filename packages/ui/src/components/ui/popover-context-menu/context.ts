import { type Context, createContext, type RefObject, useContext } from 'react';
import type { Point } from './position';

export interface RootContextValue {
  /** メニューを開いた位置。閉じていれば null */
  point: Point | null;
  open(point: Point): void;
  close(): void;
}

export interface OpenSubState {
  id: string;
  /** 開いたときにサブメニューの先頭の項目へフォーカスを移すか（キーボードで開いたとき） */
  focusFirst: boolean;
}

export interface PanelContextValue {
  /** このパネルで開いているサブメニュー（同時に開けるのは1つだけ） */
  openSub: OpenSubState | null;
  setOpenSub(next: OpenSubState | null): void;
  /**
   * 開いているサブメニューを、少し待ってから閉じる（マウスが親の別の項目に乗ったとき）。
   * サブメニューへ斜めに移動する途中で親の項目を横切っても、すぐには閉じないようにするため。
   */
  scheduleCloseSub(): void;
  /** scheduleCloseSub で予約した処理を取り消す（サブメニューかそれを開く項目にマウスが戻ったとき） */
  cancelCloseSub(): void;
  /** パネル自身にフォーカスを戻す（マウスが項目から外れたとき） */
  focusPanel(): void;
}

export interface SubContextValue {
  contentId: string;
  isOpen: boolean;
  focusFirst: boolean;
  triggerRef: RefObject<HTMLDivElement | null>;
  open(focusFirst: boolean): void;
  /** サブメニューを閉じ、開いた項目にフォーカスを戻す */
  close(): void;
}

export const RootContext = createContext<RootContextValue | null>(null);
export const PanelContext = createContext<PanelContextValue | null>(null);
export const SubContext = createContext<SubContextValue | null>(null);
/** サブメニューの出力先（最上位レイヤーに載せたレイヤー要素） */
export const LayerContext = createContext<HTMLElement | null>(null);

const useRequiredContext = <T>(context: Context<T | null>, name: string): T => {
  const value = useContext(context);
  if (value === null) {
    throw new Error(`${name} の外では使えません`);
  }
  return value;
};

export const useRootContext = (): RootContextValue =>
  useRequiredContext(RootContext, 'PopoverContextMenuRoot');

export const usePanelContext = (): PanelContextValue =>
  useRequiredContext(PanelContext, 'PopoverContextMenuContent');

export const useSubContext = (): SubContextValue =>
  useRequiredContext(SubContext, 'PopoverContextMenuSub');
