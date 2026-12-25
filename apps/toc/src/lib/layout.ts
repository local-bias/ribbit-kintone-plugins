import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import type { HeadingTargetType, PluginCondition, PluginConfig } from '@/schema/plugin-config';
import { sanitizeColor } from './color';
import { DEFAULT_COLOR } from './constants';
import { generateConditionId } from './plugin';

/**
 * 要素IDを持ちうるレイアウト要素
 *
 * kintoneのアップデートによりラベルにも要素IDを設定できるようになったが、
 * 型定義側に未反映のためここで補う。
 */
type WithElementId<T> = T & { elementId?: string };

/** レイアウトから抽出したグループフィールド情報 */
export type LayoutGroupEntry = {
  code: string;
  label: string;
  /** フォーム上のグループ要素における0始まりの出現順 */
  domIndex: number;
};

/** レイアウトから抽出したラベルフィールド情報 */
export type LayoutLabelEntry = {
  elementId: string;
  /** HTMLタグ除去・前後空白除去後の表示テキスト */
  text: string;
  /** 設定保存用の識別キー（elementId優先、未設定時はtext） */
  key: string;
  /** 所属する親グループのフィールドコード（グループ外ならundefined） */
  parentGroupCode?: string;
  /** フォーム上の全ラベル要素における0始まりの出現順（空ラベルも含めてカウント） */
  domIndex: number;
};

/** レイアウトから抽出したスペースフィールド情報 */
export type LayoutSpacerEntry = {
  elementId: string;
  /** 所属する親グループのフィールドコード（グループ外ならundefined） */
  parentGroupCode?: string;
};

export type OrderedLayoutTarget =
  | { targetType: 'group'; targetKey: string; defaultLabel: string; parentGroupCode?: string }
  | { targetType: 'label'; targetKey: string; defaultLabel: string; parentGroupCode?: string }
  | { targetType: 'space'; targetKey: string; defaultLabel: string; parentGroupCode?: string };

/** フォームレイアウトの解析結果 */
export type FormLayoutCatalog = {
  groups: LayoutGroupEntry[];
  /** キーを持つ（要素IDまたはテキストが空でない）ラベル一覧 */
  labels: LayoutLabelEntry[];
  /** フォーム上に存在する全ラベル数（空ラベル含む。DOMインデックス照合用） */
  totalLabelCount: number;
  spaces: LayoutSpacerEntry[];
  /** フォームの上から下の出現順に並んだ全見出し候補 */
  orderedTargets: OrderedLayoutTarget[];
};

/** デスクトップ側で扱う解決済み見出し定義（DOM要素解決前） */
export type TocHeadingSpec = {
  /** 目次アイテムの一意ID */
  id: string;
  targetType: HeadingTargetType;
  targetKey: string;
  label: string;
  color: string;
  renderHeading: boolean;
  /** 階層レベル（0: トップレベル, 1: グループ配下） */
  level: 0 | 1;
  /** 所属する親グループコード（グループ自身の場合はundefined） */
  parentGroupCode?: string;
};

/**
 * ラベルフィールドのHTML文字列から表示テキストを抽出します
 */
export const parseLabelText = (rawHtml: string): string => {
  if (!rawHtml) {
    return '';
  }
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(rawHtml, 'text/html');
    return doc.body.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  }
  return rawHtml
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
};

const getElementId = (field: WithElementId<{ type: string }>): string => field.elementId ?? '';

/**
 * kintone のフォームレイアウトおよびフィールド定義から、
 * グループ・ラベル・スペースの一覧と出現順カタログを構築します
 */
export const buildFormLayoutCatalog = (
  layout: kintoneAPI.Layout,
  properties?: kintoneAPI.FieldProperties,
  labelParser: (html: string) => string = parseLabelText
): FormLayoutCatalog => {
  const groups: LayoutGroupEntry[] = [];
  const labels: LayoutLabelEntry[] = [];
  const spaces: LayoutSpacerEntry[] = [];
  const orderedTargets: OrderedLayoutTarget[] = [];

  let groupDomIndex = 0;
  let labelDomIndex = 0;

  const visitFields = (fields: kintoneAPI.LayoutField[], parentGroupCode?: string) => {
    for (const field of fields) {
      if (field.type === 'LABEL') {
        const elementId = getElementId(field);
        const text = labelParser(field.label);
        const key = elementId || text;
        const currentLabelIndex = labelDomIndex++;

        if (key) {
          labels.push({
            elementId,
            text,
            key,
            parentGroupCode,
            domIndex: currentLabelIndex,
          });
          orderedTargets.push({
            targetType: 'label',
            targetKey: key,
            defaultLabel: text || elementId,
            parentGroupCode,
          });
        }
      } else if (field.type === 'SPACER' && field.elementId) {
        spaces.push({
          elementId: field.elementId,
          parentGroupCode,
        });
        orderedTargets.push({
          targetType: 'space',
          targetKey: field.elementId,
          defaultLabel: field.elementId,
          parentGroupCode,
        });
      }
    }
  };

  for (const item of layout) {
    if (item.type === 'GROUP') {
      const prop = properties?.[item.code];
      const label = prop?.label || item.code;
      groups.push({
        code: item.code,
        label,
        domIndex: groupDomIndex++,
      });
      orderedTargets.push({
        targetType: 'group',
        targetKey: item.code,
        defaultLabel: label,
      });

      for (const row of item.layout) {
        visitFields(row.fields, item.code);
      }
    } else if (item.type === 'ROW') {
      visitFields(item.fields, undefined);
    }
  }

  return {
    groups,
    labels,
    totalLabelCount: labelDomIndex,
    spaces,
    orderedTargets,
  };
};

/**
 * 自動生成モード用の見出し定義一覧を構築します
 *
 * 自動生成のスペースは既存スペースの内容を破壊しないよう renderHeading=false とします。
 */
export const buildAutoTocHeadingSpecs = (
  catalog: FormLayoutCatalog,
  autoTargets: PluginConfig['common']['autoTargets'],
  defaultColor: string
): TocHeadingSpec[] => {
  const color = sanitizeColor(defaultColor);
  const specs: TocHeadingSpec[] = [];
  const seenKeys = new Set<string>();

  for (const target of catalog.orderedTargets) {
    if (target.targetType === 'group' && !autoTargets.groups) {
      continue;
    }
    if (target.targetType === 'label' && !autoTargets.labels) {
      continue;
    }
    if (target.targetType === 'space' && !autoTargets.spaces) {
      continue;
    }

    const dedupeKey = `${target.targetType}:${target.targetKey}`;
    if (seenKeys.has(dedupeKey)) {
      continue;
    }
    seenKeys.add(dedupeKey);

    const level: 0 | 1 = target.parentGroupCode && autoTargets.groups ? 1 : 0;

    specs.push({
      id: `auto:${specs.length}:${target.targetType}:${target.targetKey}`,
      targetType: target.targetType,
      targetKey: target.targetKey,
      label: target.defaultLabel,
      color,
      renderHeading: false,
      level,
      parentGroupCode: target.parentGroupCode,
    });
  }

  return specs;
};

/**
 * 手動設定モード用の見出し定義一覧を構築します
 */
export const buildManualTocHeadingSpecs = (
  conditions: PluginCondition[],
  catalog: FormLayoutCatalog | null
): TocHeadingSpec[] => {
  const includedGroupCodes = new Set(
    conditions.filter((c) => c.targetType === 'group' && c.targetKey).map((c) => c.targetKey)
  );

  const specs: TocHeadingSpec[] = [];

  for (let i = 0; i < conditions.length; i++) {
    const condition = conditions[i];
    if (!condition?.targetKey) {
      continue;
    }

    let defaultLabel = condition.targetKey;
    let parentGroupCode: string | undefined;

    if (catalog) {
      if (condition.targetType === 'group') {
        const found = catalog.groups.find((g) => g.code === condition.targetKey);
        if (found) {
          defaultLabel = found.label;
        }
      } else if (condition.targetType === 'label') {
        const found =
          catalog.labels.find((l) => l.elementId !== '' && l.elementId === condition.targetKey) ??
          catalog.labels.find(
            (l) => l.key === condition.targetKey || l.text === condition.targetKey
          );
        if (found) {
          defaultLabel = found.text || found.elementId;
          parentGroupCode = found.parentGroupCode;
        }
      } else if (condition.targetType === 'space') {
        const found = catalog.spaces.find((s) => s.elementId === condition.targetKey);
        if (found) {
          parentGroupCode = found.parentGroupCode;
        }
      }
    }

    const level: 0 | 1 = parentGroupCode && includedGroupCodes.has(parentGroupCode) ? 1 : 0;

    specs.push({
      id: `manual:${i}:${condition.targetType}:${condition.targetKey}`,
      targetType: condition.targetType,
      targetKey: condition.targetKey,
      label: condition.label || defaultLabel,
      color: sanitizeColor(condition.color),
      renderHeading: condition.targetType === 'space' && condition.renderHeading,
      level,
      parentGroupCode,
    });
  }

  return specs;
};

/**
 * 設定画面の「フォームから一括取り込み」用に、既存条件と重複しない項目を末尾へ追加します
 */
export const buildImportedConditions = (
  catalog: FormLayoutCatalog,
  existingConditions: PluginCondition[],
  targetTypes: HeadingTargetType[],
  defaultColor: string = DEFAULT_COLOR
): PluginCondition[] => {
  const targetTypeSet = new Set<HeadingTargetType>(targetTypes);
  const existingKeys = new Set(
    existingConditions
      .filter((c) => c.targetKey !== '')
      .map((c) => `${c.targetType}:${c.targetKey}`)
  );

  // 未入力の空行だけがある場合はクリーンに置き換える
  const base = existingConditions.filter((c) => c.targetKey !== '' || c.label !== '');
  const appended: PluginCondition[] = [];

  for (const target of catalog.orderedTargets) {
    if (!targetTypeSet.has(target.targetType)) {
      continue;
    }
    const key = `${target.targetType}:${target.targetKey}`;
    if (existingKeys.has(key)) {
      continue;
    }
    existingKeys.add(key);

    appended.push({
      id: generateConditionId(),
      targetType: target.targetType,
      targetKey: target.targetKey,
      label: target.defaultLabel,
      color: defaultColor,
      renderHeading: false,
    });
  }

  if (appended.length === 0) {
    return existingConditions;
  }

  return [...base, ...appended];
};

/**
 * デスクトップ表示時にフォームレイアウト／フィールド定義APIの取得が必要かどうかを判定します
 */
export const needsFormMetadata = (
  config: PluginConfig
): {
  needsLayout: boolean;
  needsFields: boolean;
} => {
  if (config.common.mode === 'auto') {
    const { groups, labels, spaces } = config.common.autoTargets;
    const anyTarget = groups || labels || spaces;
    return {
      needsLayout: anyTarget,
      needsFields: groups,
    };
  }

  const hasGroup = config.conditions.some((c) => c.targetType === 'group' && c.targetKey !== '');
  const hasLabel = config.conditions.some((c) => c.targetType === 'label' && c.targetKey !== '');
  const hasSpace = config.conditions.some((c) => c.targetType === 'space' && c.targetKey !== '');

  // スペースがグループ内にある可能性を考慮し、autoOpenGroup または hideHiddenTargets が有効ならレイアウトも取得
  // ただし既存スペースのみの設定でも安全にフォールバックできるよう、API取得失敗時は null として継続する
  return {
    needsLayout:
      hasGroup ||
      hasLabel ||
      (hasSpace && (config.common.autoOpenGroup || config.common.hideHiddenTargets)),
    needsFields: hasGroup,
  };
};
