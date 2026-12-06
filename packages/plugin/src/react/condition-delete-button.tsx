import { PluginConditionDeleteButton } from '@repo/kintone-react';
import { type Atom, useAtomValue, useSetAtom, type WritableAtom } from 'jotai';

export type ConfigConditionDeleteButtonProps = {
  /** 複数条件が存在するかどうかを表す atom */
  hasMultipleConditionsAtom: Atom<boolean>;
  /** 選択中条件を削除する write-only atom */
  deleteConditionAtom: WritableAtom<null, [], void>;
};

function ConditionDeleteButtonContent({
  deleteConditionAtom,
}: Pick<ConfigConditionDeleteButtonProps, 'deleteConditionAtom'>) {
  const onClick = useSetAtom(deleteConditionAtom);
  return <PluginConditionDeleteButton onClick={onClick} />;
}

/**
 * 複数条件が存在する場合のみ表示される、選択中条件の削除ボタンです。
 * 操作対象の atom は `createPluginConfigStore` / `createToastPluginConfigStore` が生成したものを渡してください。
 */
export function ConfigConditionDeleteButton({
  hasMultipleConditionsAtom,
  deleteConditionAtom,
}: ConfigConditionDeleteButtonProps) {
  const isShown = useAtomValue(hasMultipleConditionsAtom);
  return isShown ? (
    <ConditionDeleteButtonContent deleteConditionAtom={deleteConditionAtom} />
  ) : null;
}
