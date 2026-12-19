import type { kintoneAPI } from '@konomi-app/kintone-utilities';

/**
 * kintone フォームレイアウトの 1 行からフィールド配列を取り出す
 */
export function flatLayoutRow(row: kintoneAPI.layout.Row): kintoneAPI.LayoutField[] {
  return [...row.fields];
}

/**
 * kintone フォームレイアウトを平坦化してフィールド一覧を返す。
 * グループ内のフィールドも再帰的に展開する。
 */
export function flatLayout(layout: kintoneAPI.Layout): kintoneAPI.LayoutField[] {
  return layout.flatMap((item: kintoneAPI.Layout[number]) => {
    switch (item.type) {
      case 'GROUP':
        return flatLayout(item.layout);
      case 'ROW':
      case 'SUBTABLE':
        return item.fields;
      default:
        return [];
    }
  });
}

/**
 * kintone フォームレイアウトレスポンスからスペースフィールド（`SPACER`）の要素 ID 一覧を重複なく抽出する。
 * グループやサブテーブル内のノードも再帰的に走査する。
 */
export function extractSpacerElementIds(layout: kintoneAPI.Layout | readonly unknown[]): string[] {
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
}
