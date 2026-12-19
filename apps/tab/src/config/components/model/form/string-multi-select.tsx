import { type ComboboxOption, MultiCombobox } from '@repo/design-system';
import { type Atom, type PrimitiveAtom, useAtom, useAtomValue } from 'jotai';
import { useMemo } from 'react';

type Props = {
  /** 選択中の値を保持するatom */
  valuesAtom: PrimitiveAtom<string[]>;
  /** 選択肢を提供するatom */
  optionsAtom: Atom<Promise<string[]>>;
  label: string;
  placeholder: string;
  noOptionsText: string;
  /**
   * 選択肢に存在しない値の入力を許可するかどうか
   *
   * ラベルのようにキー情報を持たない対象では、アプリ側の変更によって
   * 選択肢から消えた値を保持できるよう`true`を指定します
   */
  freeSolo?: boolean;
  /** キーから表示ラベルへの対応表(要素ID付きラベルの文言併記などに使用) */
  labelMap?: Readonly<Record<string, string>>;
};

/**
 * 文字列の一覧から複数の値を選択するオートコンプリートです
 *
 * グループフィールドのコード・スペースの要素ID・ラベルの文言など、
 * 文字列そのものが識別子となる設定で使用します
 */
export function StringMultiSelect(props: Props) {
  const {
    valuesAtom,
    optionsAtom,
    label,
    placeholder,
    noOptionsText,
    freeSolo = false,
    labelMap,
  } = props;
  const rawOptions = useAtomValue(optionsAtom);
  const [values, setValues] = useAtom(valuesAtom);

  const options = useMemo<ComboboxOption[]>(() => {
    const seen = new Set<string>();
    const list: ComboboxOption[] = [];
    for (const item of rawOptions) {
      if (seen.has(item)) continue;
      seen.add(item);
      list.push({
        value: item,
        label: labelMap?.[item] ?? item,
      });
    }
    for (const val of values) {
      if (!seen.has(val)) {
        seen.add(val);
        list.push({
          value: val,
          label: labelMap?.[val] ?? val,
        });
      }
    }
    return list;
  }, [rawOptions, values, labelMap]);

  return (
    <MultiCombobox
      label={label}
      options={options}
      values={values}
      freeSolo={freeSolo}
      placeholder={placeholder}
      labels={{ noOptions: noOptionsText }}
      width='lg'
      onChange={(nextValues) => setValues(nextValues)}
    />
  );
}
