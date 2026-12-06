export const INDEX_TOOLTIP_INTEGRATION = {
  pluginKey: 'tooltip',
  globalKey: 'ribbitKintoneTooltip',
  version: 1,
} as const;

export type IndexTooltipApi = Readonly<{
  version: typeof INDEX_TOOLTIP_INTEGRATION.version;
  /** 一覧ヘッダーのスロットに自アプリのフィールドのヒントを描画し、破棄関数を返す。 */
  mountIndexTooltip: (fieldCode: string, slot: HTMLSlotElement) => (() => void) | undefined;
}>;
