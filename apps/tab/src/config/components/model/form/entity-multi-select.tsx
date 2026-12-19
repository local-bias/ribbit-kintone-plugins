import { type EntityComboboxType, MultiEntityCombobox } from '@repo/design-system';
import { type Atom, type PrimitiveAtom, useAtom, useAtomValue } from 'jotai';
import type { EntityOption } from '@/config/states/kintone';
import { LANGUAGE } from '@/lib/global';

type Props = {
  /** 選択中のコードを保持するatom */
  valuesAtom: PrimitiveAtom<string[]>;
  /** 選択肢を提供するatom */
  optionsAtom: Atom<Promise<EntityOption[]>>;
  label: string;
  entityType?: EntityComboboxType;
  placeholder?: string;
  noOptionsText?: string;
};

/**
 * ユーザー・グループ・組織・グループフィールドのように、コードと表示名を持つ選択肢から複数選択します
 *
 * 選択肢に存在しないコード(削除されたユーザーなど)も、設定情報からは失われないよう保持します
 */
export function EntityMultiSelect({
  valuesAtom,
  optionsAtom,
  label,
  entityType,
  placeholder,
  noOptionsText,
}: Props) {
  const options = useAtomValue(optionsAtom);
  const [values, setValues] = useAtom(valuesAtom);

  const entities = (() => {
    const map = new Map(options.map((option) => [option.code, option]));
    const merged = [...options];
    for (const code of values) {
      if (!map.has(code)) {
        merged.push({ code, name: code });
      }
    }
    return merged;
  })();

  return (
    <MultiEntityCombobox
      label={label}
      entities={entities}
      values={values}
      entityType={entityType}
      lang={LANGUAGE === 'en' ? 'en' : 'ja'}
      placeholder={placeholder}
      labels={noOptionsText ? { noOptions: noOptionsText } : undefined}
      width='lg'
      onChange={(nextCodes) => setValues(nextCodes)}
    />
  );
}
