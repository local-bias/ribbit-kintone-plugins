export type SidebarState = 'OPEN' | 'CLOSED' | 'HISTORY' | 'COMMENTS';

export function getSidebarDisplayState(): Promise<SidebarState> {
  // @ts-expect-error - kintone.d.tsに定義がないため暫定対応
  return kintone.app.record.getSideBarDisplayState();
}

export function updateSidebarState(state: SidebarState): Promise<void> {
  // @ts-expect-error - kintone.d.tsに定義がないため暫定対応
  return kintone.app.record.showSideBar(state);
}

/**
 * グループフィールドの開閉状態を設定します
 */
export function setGroupFieldOpen(fieldCode: string, isOpen: boolean): void {
  try {
    kintone.app.record.setGroupFieldOpen(fieldCode, isOpen);
  } catch (error) {
    console.warn(`[toc] グループフィールド(${fieldCode})の開閉に失敗しました`, error);
  }
}
