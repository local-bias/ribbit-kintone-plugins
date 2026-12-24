import type { OptionMapping, PluginCondition } from '@/schema/plugin-config';

/** 選択肢を、kintone の設定画面での並び順に並べる */
export const sortOptions = (
  options: Record<string, { label: string; index: string | number }> | undefined
): string[] =>
  Object.values(options ?? {})
    .sort((a, b) => Number(a.index) - Number(b.index))
    .map((option) => option.label);

/**
 * 大分類の値に対して、小分類で選べる選択肢を返す。並びは小分類の元の並び順。
 * 大分類が空なら設定に従い、すべてか、なし。設定にない大分類の値なら、なし。
 */
export const allowedChildValues = (params: {
  parentValue: string;
  mappings: OptionMapping[];
  whenParentEmpty: PluginCondition['whenParentEmpty'];
  childOptions: string[];
}): string[] => {
  const { parentValue, mappings, whenParentEmpty, childOptions } = params;
  if (parentValue === '') {
    return whenParentEmpty === 'all' ? childOptions : [];
  }
  const mapping = mappings.find((item) => item.parentValue === parentValue);
  if (!mapping) {
    return [];
  }
  const allowed = new Set(mapping.childValues);
  return childOptions.filter((option) => allowed.has(option));
};

/** 小分類の値が、大分類の値に対して選べるものか（空はいつも選べる） */
export const isChildValueAllowed = (params: {
  parentValue: string;
  childValue: string;
  mappings: OptionMapping[];
  whenParentEmpty: PluginCondition['whenParentEmpty'];
  childOptions: string[];
}): boolean => {
  if (params.childValue === '') {
    return true;
  }
  return allowedChildValues(params).includes(params.childValue);
};

type CascadeCondition = Pick<
  PluginCondition,
  'parentFieldCode' | 'childFieldCode' | 'mappings' | 'whenParentEmpty'
>;

/**
 * あるフィールドの値が変わったとき、選べなくなった下の階層の値を空にする。
 * 大分類 → 中分類 → 小分類のように続く場合や合流グラフでも、新たに空になったフィールドから
 * 下流へ順にたどって空にする。操作元フィールド自身や disabled フィールドは空にしない。
 * 戻り値は空にするフィールドコードの一覧（値の変更は呼び出し側で行う）。
 */
export const collectInvalidated = (params: {
  changedFieldCode: string;
  values: Record<string, string>;
  conditions: CascadeCondition[];
  optionsOf: (fieldCode: string) => string[];
  isDisabled?: (fieldCode: string) => boolean;
}): string[] => {
  const { conditions, optionsOf, isDisabled } = params;
  const values = { ...params.values };
  const cleared: string[] = [];
  const clearedSet = new Set<string>();
  const queue = [params.changedFieldCode];
  const queued = new Set<string>([params.changedFieldCode]);

  while (queue.length > 0) {
    const fieldCode = queue.shift() as string;
    for (const condition of conditions) {
      if (condition.parentFieldCode !== fieldCode) {
        continue;
      }
      const child = condition.childFieldCode;
      if (child === params.changedFieldCode || clearedSet.has(child) || isDisabled?.(child)) {
        continue;
      }
      const currentChildValue = values[child] ?? '';
      if (currentChildValue === '') {
        continue;
      }
      const allowed = isChildValueAllowed({
        parentValue: values[fieldCode] ?? '',
        childValue: currentChildValue,
        mappings: condition.mappings,
        whenParentEmpty: condition.whenParentEmpty,
        childOptions: optionsOf(child),
      });
      if (!allowed) {
        values[child] = '';
        cleared.push(child);
        clearedSet.add(child);
        if (!queued.has(child)) {
          queued.add(child);
          queue.push(child);
        }
      }
    }
  }
  return cleared;
};

export type InvalidChildViolation<T extends CascadeCondition = CascadeCondition> = {
  childFieldCode: string;
  condition: T;
};

/**
 * 保存時の確かめ。選べない組み合わせになっている小分類とその違反条件を返す。
 * 同じ小分類に複数の違反条件がある場合は最初の違反条件を返す。
 */
export const findInvalidChildren = <T extends CascadeCondition>(params: {
  values: Record<string, string>;
  conditions: T[];
  optionsOf: (fieldCode: string) => string[];
}): InvalidChildViolation<T>[] => {
  const seen = new Set<string>();
  const violations: InvalidChildViolation<T>[] = [];
  for (const condition of params.conditions) {
    if (seen.has(condition.childFieldCode)) {
      continue;
    }
    const allowed = isChildValueAllowed({
      parentValue: params.values[condition.parentFieldCode] ?? '',
      childValue: params.values[condition.childFieldCode] ?? '',
      mappings: condition.mappings,
      whenParentEmpty: condition.whenParentEmpty,
      childOptions: params.optionsOf(condition.childFieldCode),
    });
    if (!allowed) {
      seen.add(condition.childFieldCode);
      violations.push({ childFieldCode: condition.childFieldCode, condition });
    }
  }
  return violations;
};

/**
 * 設定の見直し。有効な小分類の選択肢が1つも決まっていない大分類の選択肢を返す。
 */
export const findUnmappedParents = (params: {
  parentOptions: string[];
  childOptions?: string[];
  mappings: OptionMapping[];
}): string[] => {
  const validChildren = params.childOptions ? new Set(params.childOptions) : null;
  return params.parentOptions.filter(
    (option) =>
      !params.mappings.some((item) => {
        if (item.parentValue !== option) {
          return false;
        }
        return validChildren
          ? item.childValues.some((value) => validChildren.has(value))
          : item.childValues.length > 0;
      })
  );
};
