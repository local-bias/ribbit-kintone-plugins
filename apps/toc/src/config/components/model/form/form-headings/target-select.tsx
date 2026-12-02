import { Autocomplete, Skeleton, TextField } from '@mui/material';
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
  displayLabel: string;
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

  const options = useMemo<OptionItem[]>(() => {
    if (targetType === 'group') {
      return groups.map((g) => ({
        key: g.code,
        displayLabel: g.label === g.code ? g.code : `${g.label} (${g.code})`,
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
          displayLabel:
            l.elementId && l.text ? `${l.text} (${l.elementId})` : l.text || l.elementId,
          defaultHeadingLabel: l.text || l.elementId,
          fallbackText: l.text || undefined,
        });
      }
      return items;
    }
    return spaces.map((s) => ({
      key: s.elementId,
      displayLabel: s.elementId,
      defaultHeadingLabel: s.elementId,
    }));
  }, [targetType, groups, labels, spaces]);

  const inputLabel =
    targetType === 'group'
      ? '対象グループ'
      : targetType === 'label'
        ? '対象ラベル'
        : '対象スペース';

  const matchedOption =
    options.find((opt) => opt.key === targetKey) ??
    (targetType === 'label' && targetKey
      ? options.find((opt) => opt.fallbackText === targetKey)
      : undefined) ??
    null;

  // 保存済みキーが現在のフォームに見つからない場合でも設定値を見える状態に保つ
  const selectedOption: OptionItem | null =
    matchedOption ??
    (targetKey
      ? {
          key: targetKey,
          displayLabel: `${targetKey}（フォームに見つかりません）`,
          defaultHeadingLabel: targetKey,
        }
      : null);

  const onChange = (option: OptionItem | null) => {
    const nextKey = option?.key ?? '';
    setTargetKey(nextKey);
    if (option && !label.trim()) {
      setLabel(option.defaultHeadingLabel);
    }
  };

  return (
    <Autocomplete
      value={selectedOption}
      size='small'
      sx={{ width: '280px' }}
      options={options}
      isOptionEqualToValue={(option, v) => option.key === v.key}
      getOptionLabel={(option) => option.displayLabel}
      onChange={(_, option) => onChange(option)}
      noOptionsText='対象の要素がフォームに見つかりません'
      renderInput={(params) => (
        <TextField {...params} label={inputLabel} variant='outlined' color='primary' />
      )}
    />
  );
};

const PlaceHolder: FC = () => {
  return <Skeleton variant='rounded' width={280} height={40} />;
};

const Container: FC<Props> = (props) => {
  return (
    <Suspense fallback={<PlaceHolder />}>
      <Component {...props} />
    </Suspense>
  );
};

export default memo(Container);
