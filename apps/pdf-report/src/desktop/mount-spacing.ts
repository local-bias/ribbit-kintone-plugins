export type DesktopMountPlacement = 'detail-header' | 'detail-space' | 'index-header';

/**
 * kintone の配置先ごとの Shadow Host 外側余白。
 *
 * kintone の内部クラスや共有コンテナ（getHeaderMenuSpaceElement / getSpaceElement）自体は書き換えず、
 * 自プラグインのホスト要素側に margin を付与することで他プラグインとの共存とアップデート耐性を両立する。
 */
export const DESKTOP_MOUNT_HOST_MARGINS: Record<DesktopMountPlacement, string> = {
  // 詳細画面ヘッダーメニュースペースは上下余白がないため、
  // 上下 12px（複数帳票時の Combobox フローティングラベル分も含めて確保）・左右 16px（kintone レコード枠の余白基準）を設定
  'detail-header': '12px 16px',
  // 詳細画面スペースフィールドは周囲フィールドや同一スペース内の他要素と密着しないよう全周 8px を設定
  'detail-space': '8px',
  // 一覧画面ヘッダーメニュースペースは 48px ツールバー行内に横並びとなるため左右 8px のみ設定
  'index-header': '0px 8px',
};

export const applyDesktopMountSpacing = (
  host: HTMLElement,
  placement: DesktopMountPlacement
): void => {
  host.style.margin = DESKTOP_MOUNT_HOST_MARGINS[placement];
  host.style.verticalAlign = 'middle';
};
