import { restorePluginConfig as restore } from '@konomi-app/kintone-utilities';
import type {
  AnyPluginConfig,
  HeadingTargetType,
  PluginCondition,
  PluginConfig,
} from '@/schema/plugin-config';
import { sanitizeColor } from './color';
import { isProd, PLUGIN_ID } from './global';
import { DEFAULT_COLOR } from './static';

let conditionIdSeq = 0;

/**
 * 設定行の一意IDを生成します
 */
export const generateConditionId = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  conditionIdSeq += 1;
  return `toc-cond-${Date.now()}-${conditionIdSeq}`;
};

/**
 * 新規の見出し設定（1行分）を作成します
 */
export const createCondition = (targetType: HeadingTargetType = 'group'): PluginCondition => ({
  id: generateConditionId(),
  targetType,
  targetKey: '',
  label: '',
  color: DEFAULT_COLOR,
  renderHeading: targetType === 'space',
});

/**
 * プラグインの設定情報のひな形を返却します
 *
 * 新規導入時は、フォームに配置されたグループフィールドから自動生成する設定を初期値とし、
 * フォーム改修なしですぐに使い始められるようにしています。
 */
export const createConfig = (): PluginConfig => ({
  version: 3,
  common: {
    type: 'sticky-left',
    tocTitle: '目次',
    maxWidth: 250,
    mode: 'auto',
    autoTargets: {
      groups: true,
      labels: false,
      spaces: false,
    },
    autoDefaultColor: DEFAULT_COLOR,
    autoOpenGroup: true,
    hideHiddenTargets: true,
  },
  conditions: [],
});

const normalizeMaxWidth = (maxWidth: number | null): number | null => {
  if (maxWidth === null || !Number.isFinite(maxWidth) || maxWidth <= 0) {
    return null;
  }
  return maxWidth;
};

/**
 * v3 設定の整合性（ID一意性・色サニタイズ・幅の範囲）を正規化します
 */
const normalizeV3Config = (config: PluginConfig): PluginConfig => {
  const usedIds = new Set<string>();
  const normalizedConditions = config.conditions.map((condition) => {
    let id = condition.id.trim();
    if (!id || usedIds.has(id)) {
      id = generateConditionId();
    }
    usedIds.add(id);

    return {
      ...condition,
      id,
      color: sanitizeColor(condition.color),
    };
  });

  return {
    ...config,
    common: {
      ...config.common,
      maxWidth: normalizeMaxWidth(config.common.maxWidth),
      autoDefaultColor: sanitizeColor(config.common.autoDefaultColor),
    },
    conditions: normalizedConditions,
  };
};

/**
 * 古いバージョンの設定情報を新しいバージョンに変換します
 * @param anyConfig 保存されている設定情報
 * @returns 新しいバージョンの設定情報
 */
export const migrateConfig = (anyConfig: AnyPluginConfig): PluginConfig => {
  const { version } = anyConfig;
  switch (version) {
    case undefined:
    case 1:
      return migrateConfig({
        version: 2,
        common: {
          type: 'sticky-left',
          tocTitle: anyConfig.tocTitle ?? '目次',
          maxWidth: anyConfig.maxWidth ?? 250,
        },
        conditions: anyConfig.headings.map((heading) => ({
          spaceId: heading.spaceId,
          label: heading.label,
          color: heading.color ?? DEFAULT_COLOR,
        })),
      });
    case 2:
      return normalizeV3Config({
        version: 3,
        common: {
          type: anyConfig.common.type,
          tocTitle: anyConfig.common.tocTitle,
          maxWidth: anyConfig.common.maxWidth,
          mode: 'manual',
          autoTargets: {
            groups: true,
            labels: false,
            spaces: false,
          },
          autoDefaultColor: DEFAULT_COLOR,
          autoOpenGroup: true,
          hideHiddenTargets: true,
        },
        conditions: anyConfig.conditions.map((condition, index) => ({
          id: `migrated-${index}-${condition.spaceId || 'empty'}`,
          targetType: 'space',
          targetKey: condition.spaceId,
          label: condition.label,
          color: condition.color || DEFAULT_COLOR,
          renderHeading: true,
        })),
      });
    case 3:
      return normalizeV3Config(anyConfig);
    default:
      return normalizeV3Config(anyConfig);
  }
};

/**
 * プラグインの設定情報を復元します
 */
export const restorePluginConfig = (): PluginConfig => {
  const config = restore<AnyPluginConfig>(PLUGIN_ID, { debug: !isProd }) ?? createConfig();
  return migrateConfig(config);
};
