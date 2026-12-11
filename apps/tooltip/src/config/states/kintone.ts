import { getFormFields, type kintoneAPI } from '@konomi-app/kintone-utilities';
import { loadable } from '@repo/jotai/utils';
import { atom } from 'jotai';
import { GUEST_SPACE_ID } from '@/lib/global';
import { getAppId } from '@/lib/kintone';

export type AppFieldOption = Exclude<kintoneAPI.FieldProperty, { type: 'SUBTABLE' }> & {
  /** サブテーブル内フィールドの場合に表示するグループ見出し */
  group?: string;
};

const getDisplayLabel = (field: { label?: string; code: string }): string =>
  field.label?.trim() || field.code;

const compareByDisplayLabel = (
  a: { label?: string; code: string },
  b: { label?: string; code: string }
): number =>
  getDisplayLabel(a).localeCompare(getDisplayLabel(b), 'ja') || a.code.localeCompare(b.code, 'ja');

/**
 * `getFormFields` の `properties` から選択肢一覧を構築します。
 * サブテーブルはコンテナ自体ではなく内包フィールドを展開し、テーブル名でグルーピングします。
 */
export function buildAppFieldOptions(properties: kintoneAPI.FieldProperties): AppFieldOption[] {
  const topLevelFields: AppFieldOption[] = [];
  const subtables: Extract<kintoneAPI.FieldProperty, { type: 'SUBTABLE' }>[] = [];

  for (const field of Object.values(properties)) {
    if (field.type === 'SUBTABLE') {
      subtables.push(field);
    } else {
      topLevelFields.push(field);
    }
  }

  topLevelFields.sort(compareByDisplayLabel);

  const baseLabelCounts = new Map<string, number>();
  for (const subtable of subtables) {
    const baseLabel = getDisplayLabel(subtable);
    baseLabelCounts.set(baseLabel, (baseLabelCounts.get(baseLabel) ?? 0) + 1);
  }

  const provisionalGroups = subtables.map((subtable) => {
    const trimmedLabel = subtable.label?.trim();
    const baseLabel = trimmedLabel || subtable.code;
    const isDuplicateBase = (baseLabelCounts.get(baseLabel) ?? 0) > 1;
    const provisionalName =
      trimmedLabel && isDuplicateBase
        ? `テーブル: ${trimmedLabel} (${subtable.code})`
        : `テーブル: ${baseLabel}`;
    return { subtable, provisionalName };
  });

  const provisionalNameCounts = new Map<string, number>();
  for (const entry of provisionalGroups) {
    provisionalNameCounts.set(
      entry.provisionalName,
      (provisionalNameCounts.get(entry.provisionalName) ?? 0) + 1
    );
  }

  const subtableGroups = provisionalGroups
    .map(({ subtable, provisionalName }) => {
      const groupName =
        (provisionalNameCounts.get(provisionalName) ?? 0) > 1
          ? `${provisionalName} (${subtable.code})`
          : provisionalName;

      const innerFields: AppFieldOption[] = Object.values(subtable.fields)
        .map((inner) => ({ ...inner, group: groupName }))
        .sort(compareByDisplayLabel);

      return { subtable, fields: innerFields };
    })
    .sort((a, b) => compareByDisplayLabel(a.subtable, b.subtable));

  return [...topLevelFields, ...subtableGroups.flatMap((entry) => entry.fields)];
}

export const appFieldsAtom = atom<Promise<AppFieldOption[]>>(async () => {
  const app = getAppId();
  if (!app) {
    throw new Error('アプリのフィールド情報が取得できませんでした');
  }

  const { properties } = await getFormFields({
    app,
    preview: true,
    guestSpaceId: GUEST_SPACE_ID,
  });

  return buildAppFieldOptions(properties);
});

export const appFieldsLoadableAtom = loadable(appFieldsAtom);

/**
 * アプリに存在するフィールドコードの集合（読み込み完了前は `null`）
 */
export const availableFieldCodesAtom = atom<ReadonlySet<string> | null>((get) => {
  const state = get(appFieldsLoadableAtom);
  if (state.state !== 'hasData') {
    return null;
  }
  return new Set(state.data.map((field) => field.code));
});
