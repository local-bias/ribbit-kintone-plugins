import { keyframes } from '@emotion/react';
import styled from '@emotion/styled';

const fadeIn = keyframes`
  from {
    opacity: 0;
    transform: scale(0.96);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
`;

/**
 * 画面全体を覆う透明なレイヤー。popover="manual" で最上位レイヤー（top layer）に載せる。
 * メニューの外のクリックをこの要素で受け止め、下の要素（カードなど）に届かないようにする。
 */
export const Layer = styled.div`
  /* popover のブラウザ既定（中央寄せ・枠線・余白・背景・大きさ）を打ち消す */
  position: fixed;
  inset: 0;
  width: auto;
  height: auto;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  overflow: hidden;
  /* Popover API のないブラウザでは最上位レイヤーに載らないため、できるだけ前面に出す */
  z-index: 2147483647;
`;

export const Panel = styled.div`
  position: absolute;
  min-width: 180px;
  max-height: calc(100% - 8px);
  overflow-y: auto;
  /* 項目が多くスクロールするとき、端まで来ても裏のページをスクロールさせない */
  overscroll-behavior: contain;
  background-color: #fff;
  border-radius: 6px;
  padding: 4px;
  box-shadow:
    0 10px 38px -10px rgba(22, 23, 24, 0.35),
    0 10px 20px -15px rgba(22, 23, 24, 0.2);
  outline: none;
  animation: ${fadeIn} 0.1s ease-out;

  &[data-variant='sub'] {
    min-width: 140px;
  }
`;

export const ItemBase = styled.div`
  font-size: 13px;
  line-height: 1;
  color: #333;
  display: flex;
  align-items: center;
  height: 32px;
  padding: 0 12px;
  position: relative;
  user-select: none;
  outline: none;
  border-radius: 4px;
  cursor: pointer;
  gap: 8px;

  /* サブメニューを開いている項目は、フォーカスがサブメニューに移っても開いていることがわかるようにする */
  &[data-state='open']:not([data-highlighted]) {
    background-color: #e8f0fe;
  }

  &[data-highlighted] {
    background-color: #4285f4;
    color: #fff;
  }

  &[data-variant='destructive'] {
    color: #ea4335;
  }

  &[data-variant='destructive'][data-highlighted] {
    background-color: #ea4335;
    color: #fff;
  }

  &[data-disabled] {
    color: #aaa;
    cursor: default;
    pointer-events: none;
  }
`;

export const SeparatorBase = styled.div`
  height: 1px;
  background-color: #e0e0e0;
  margin: 4px 0;
`;

/** 項目の先頭に置くアイコンの枠 */
export const PopoverContextMenuIconWrapper = styled.span`
  display: inline-flex;
  width: 16px;
  height: 16px;
  align-items: center;
  justify-content: center;
  font-size: 14px;
`;

/** サブメニューを開く項目の右端に置く矢印 */
export const PopoverContextMenuSubTriggerArrow = styled.span`
  margin-left: auto;
  font-size: 11px;
`;
