/**
 * kintone フォームレイアウトレスポンスからスペースフィールドの要素ID一覧を抽出する。
 */
export const extractSpaceElementIds = (layout: readonly unknown[]): string[] => {
  const ids = new Set<string>();

  const visitNodes = (nodes: readonly unknown[]) => {
    for (const node of nodes) {
      if (!node || typeof node !== 'object') continue;
      const item = node as Record<string, unknown>;
      if (item.type === 'SPACER' && typeof item.elementId === 'string') {
        const trimmed = item.elementId.trim();
        if (trimmed) {
          ids.add(trimmed);
        }
      }
      if (Array.isArray(item.fields)) {
        visitNodes(item.fields);
      }
      if (Array.isArray(item.layout)) {
        visitNodes(item.layout);
      }
    }
  };

  visitNodes(layout);
  return Array.from(ids);
};
