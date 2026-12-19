import { Combobox, type ComboboxOption, Skeleton, SpaceCombobox } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { type FC, memo, Suspense, useMemo } from 'react';
import { appGroupsAtom, appLabelsAtom, appSpacesAtom } from '@/config/states/kintone';
import {
  getConditionLabelAtom,
  getConditionTargetKeyAtom,
  getConditionTargetTypeAtom,
} from '@/config/states/plugin';

type Props = {
  index: number;
};

type OptionItem = {
  key: string;
  label: string;
  meta?: string;
  defaultHeadingLabel: string;
  /** ラベル種別の場合のテキスト（要素ID付与前の既存キーとのフォールバック一致用） */
  fallbackText?: string;
};

const Component: FC<Props> = ({ index }) => {
  const targetTypeAtom = useMemo(() => getConditionTargetTypeAtom(index), [index]);
  const targetKeyAtom = useMemo(() => getConditionTargetKeyAtom(index), [index]);
  const labelAtom = useMemo(() => getConditionLabelAtom(index), [index]);

  const targetType = useAtomValue(targetTypeAtom);
  const [targetKey, setTargetKey] = useAtom(targetKeyAtom);
  const [label, setLabel] = useAtom(labelAtom);

  const groups = useAtomValue(appGroupsAtom);
  const labels = useAtomValue(appLabelsAtom);
  const spaces = useAtomValue(appSpacesAtom);

  const optionItems = useMemo<OptionItem[]>(() => {
    if (targetType === 'group') {
      return groups.map((g) => ({
        key: g.code,
        label: g.label || g.code,
        meta: g.label === g.code ? undefined : `コード: ${g.code}`,
        defaultHeadingLabel: g.label,
      }));
    }
    if (targetType === 'label') {
      const seen = new Set<string>();
      const items: OptionItem[] = [];
      for (const l of labels) {
        if (seen.has(l.key)) continue;
        seen.add(l.key);
        items.push({
          key: l.key,
          label: l.text || l.elementId,
          meta: l.elementId && l.text ? `ID: ${l.elementId}` : undefined,
          defaultHeadingLabel: l.text || l.elementId,
          fallbackText: l.text || undefined,
        });
      }
      return items;
    }
    return spaces.map((s) => ({
      key: s.elementId,
      label: s.elementId,
      defaultHeadingLabel: s.elementId,
    }));
  }, [targetType, groups, labels, spaces]);

  const matchedItem =
    optionItems.find((opt) => opt.key === targetKey) ??
    (targetType === 'label' && targetKey
      ? optionItems.find((opt) => opt.fallbackText === targetKey)
      : undefined) ??
    null;

  const isMissingSavedKey = Boolean(targetKey && !matchedItem);

  const comboboxOptions = useMemo<ComboboxOption[]>(() => {
    const base: ComboboxOption[] = optionItems.map((item) => ({
      value: item.key,
      label: item.label,
      meta: item.meta,
      keywords: item.fallbackText ? [item.fallbackText] : undefined,
    }));
    if (isMissingSavedKey) {
      base.unshift({
        value: targetKey,
        label: `${targetKey}（フォームに見つかりません）`,
      });
    }
    return base;
  }, [optionItems, isMissingSavedKey, targetKey]);

  const spaceIds = useMemo(() => {
    const ids = spaces.map((s) => s.elementId);
    if (targetType === 'space' && isMissingSavedKey) {
      return [targetKey, ...ids];
    }
    return ids;
  }, [spaces, targetType, isMissingSavedKey, targetKey]);

  const inputLabel =
    targetType === 'group'
      ? '対象グループ'
      : targetType === 'label'
        ? '対象ラベル'
        : '対象スペース';

  const effectiveValue = matchedItem?.key ?? targetKey;

  const handleChange = (nextKey: string) => {
    setTargetKey(nextKey);
    const selected = optionItems.find((opt) => opt.key === nextKey);
    if (selected && !label.trim()) {
      setLabel(selected.defaultHeadingLabel);
    } else if (targetType === 'space' && nextKey && !label.trim()) {
      setLabel(nextKey);
    }
  };

  if (targetType === 'space') {
    return (
      <SpaceCombobox
        size='sm'
        width='md'
        label={inputLabel}
        spaceIds={spaceIds}
        value={effectiveValue}
        onChange={handleChange}
        freeSolo
        helperText={isMissingSavedKey ? '現在のフォームに見つかりません' : undefined}
        labels={{ noOptions: '対象の要素がフォームに見つかりません' }}
      />
    );
  }

  return (
    <Combobox
      size='sm'
      width='md'
      label={inputLabel}
      options={comboboxOptions}
      value={effectiveValue}
      onChange={handleChange}
      labels={{ noOptions: '対象の要素がフォームに見つかりません' }}
    />
  );
};

const PlaceHolder: FC = () => <Skeleton width='md' height='input' />;

const Container: FC<Props> = (props) => (
  <Suspense fallback={<PlaceHolder />}>
    <Component {...props} />
  </Suspense>
);

export default memo(Container);
