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
