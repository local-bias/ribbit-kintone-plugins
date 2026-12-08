import { createRestorePluginConfig } from '@repo/plugin';
import { nanoid } from 'nanoid';
import type {
  AnyPluginConfig,
  IconSize,
  IconType,
  PluginCommonConfig,
  PluginCondition,
  PluginConfig,
  TargetEvent,
  TooltipDesign,
  TooltipPlacement,
  TooltipTrigger,
} from '@/schema/plugin-config';
import { PLUGIN_ID } from './global';
import { sanitizeTooltipHtml } from './tooltip-html';

export const DEFAULT_ICON_COLOR = '#9ca3af';
export const DEFAULT_BACKGROUND_COLOR = '#4b5563';
export const DEFAULT_FOREGROUND_COLOR = '#f9fafb';
export const DEFAULT_MAX_WIDTH = 360;
export const MIN_MAX_WIDTH = 160;
export const MAX_MAX_WIDTH = 800;

const HEX_COLOR_PATTERN = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const VALID_ICON_TYPES = new Set<IconType>(['info', 'help', 'warning', 'error', 'success']);
const VALID_ICON_SIZES = new Set<IconSize>(['sm', 'md', 'lg']);
const VALID_TRIGGERS = new Set<TooltipTrigger>(['hover', 'click', 'focus']);
const VALID_PLACEMENTS = new Set<TooltipPlacement>(['auto', 'top', 'bottom', 'left', 'right']);
const VALID_TARGET_EVENTS = new Set<TargetEvent>(['create', 'edit', 'index', 'detail']);

function sanitizeColor(value: string, fallback: string): string {
  const trimmed = value.trim();
  return HEX_COLOR_PATTERN.test(trimmed) ? trimmed : fallback;
}

export function sanitizeMaxWidth(value: unknown): number {
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) {
    return DEFAULT_MAX_WIDTH;
  }
  const rounded = Math.round(numeric);
  return Math.min(MAX_MAX_WIDTH, Math.max(MIN_MAX_WIDTH, rounded));
}

function sanitizeTargetEvents(events: readonly TargetEvent[] | undefined): TargetEvent[] {
  if (!Array.isArray(events)) {
    return ['create', 'edit', 'index', 'detail'];
  }
  return Array.from(new Set(events.filter((event) => VALID_TARGET_EVENTS.has(event))));
}

function sanitizeDesign(design: Partial<TooltipDesign> | undefined): TooltipDesign {
  const fallback = getDefaultDesign();
  return {
    type: design?.type === 'emoji' ? 'emoji' : 'icon',
    emoji: typeof design?.emoji === 'string' && design.emoji.trim() ? design.emoji : fallback.emoji,
    iconType:
      design?.iconType && VALID_ICON_TYPES.has(design.iconType)
        ? design.iconType
        : fallback.iconType,
    iconColor:
      typeof design?.iconColor === 'string'
        ? sanitizeColor(design.iconColor, DEFAULT_ICON_COLOR)
        : DEFAULT_ICON_COLOR,
    iconSize:
      design?.iconSize && VALID_ICON_SIZES.has(design.iconSize)
        ? design.iconSize
        : fallback.iconSize,
    backgroundColor:
      typeof design?.backgroundColor === 'string'
        ? sanitizeColor(design.backgroundColor, DEFAULT_BACKGROUND_COLOR)
        : DEFAULT_BACKGROUND_COLOR,
    foregroundColor:
      typeof design?.foregroundColor === 'string'
        ? sanitizeColor(design.foregroundColor, DEFAULT_FOREGROUND_COLOR)
        : DEFAULT_FOREGROUND_COLOR,
    trigger:
      design?.trigger && VALID_TRIGGERS.has(design.trigger) ? design.trigger : fallback.trigger,
    placement:
      design?.placement && VALID_PLACEMENTS.has(design.placement)
        ? design.placement
        : fallback.placement,
    maxWidth: sanitizeMaxWidth(design?.maxWidth),
  };
}

export const getDefaultDesign = (): TooltipDesign => ({
  type: 'icon',
  iconType: 'info',
  iconColor: DEFAULT_ICON_COLOR,
  iconSize: 'md',
  emoji: '😀',
  backgroundColor: DEFAULT_BACKGROUND_COLOR,
  foregroundColor: DEFAULT_FOREGROUND_COLOR,
  trigger: 'hover',
  placement: 'auto',
  maxWidth: DEFAULT_MAX_WIDTH,
});

export const getDefaultCommonConfig = (): PluginCommonConfig => ({
  ...getDefaultDesign(),
  targetEvents: ['create', 'edit', 'index', 'detail'],
});

export const getNewCondition = (common?: PluginCommonConfig): PluginCondition => {
  const base = common ?? getDefaultCommonConfig();
  return {
    id: nanoid(),
    fieldCode: '',
    label: '',
    contentMode: 'richText',
    html: '',
    enabled: true,
    useCommonDesign: true,
    type: base.type,
    iconType: base.iconType,
    iconColor: base.iconColor,
    iconSize: base.iconSize,
    emoji: base.emoji,
    targetEvents: [...base.targetEvents],
    backgroundColor: base.backgroundColor,
    foregroundColor: base.foregroundColor,
    trigger: base.trigger,
    placement: base.placement,
    maxWidth: base.maxWidth,
  };
};

/**
 * 条件と共通設定から、実際に描画に使用するデザイン設定を解決します。
 */
export const resolveTooltipDesign = (
  condition: PluginCondition,
  common: PluginCommonConfig
): TooltipDesign => {
  const source = condition.useCommonDesign ? common : condition;
  return {
    type: source.type,
    emoji: source.emoji,
    iconType: source.iconType,
    iconColor: source.iconColor,
    iconSize: source.iconSize,
    backgroundColor: source.backgroundColor,
    foregroundColor: source.foregroundColor,
    trigger: source.trigger,
    placement: source.placement,
    maxWidth: source.maxWidth,
  };
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export const sanitizeCondition = (
  condition: Partial<PluginCondition>,
  options?: { sanitizeHtml?: (value: string) => string }
): PluginCondition => {
  const target = isPlainObject(condition) ? (condition as Partial<PluginCondition>) : {};
  const sanitizeHtml = options?.sanitizeHtml ?? sanitizeTooltipHtml;
  return {
    ...sanitizeDesign(target),
    id: typeof target.id === 'string' && target.id.trim() ? target.id : nanoid(),
    fieldCode: typeof target.fieldCode === 'string' ? target.fieldCode : '',
    contentMode: target.contentMode === 'html' ? 'html' : 'richText',
    enabled: typeof target.enabled === 'boolean' ? target.enabled : true,
    useCommonDesign: typeof target.useCommonDesign === 'boolean' ? target.useCommonDesign : false,
    targetEvents: sanitizeTargetEvents(target.targetEvents),
    label: sanitizeHtml(typeof target.label === 'string' ? target.label : ''),
    html: sanitizeHtml(typeof target.html === 'string' ? target.html : ''),
  };
};

export const sanitizePluginConfig = (
  config: PluginConfig,
  options?: { sanitizeHtml?: (value: string) => string }
): PluginConfig => {
  const target = isPlainObject(config) ? (config as Partial<PluginConfig>) : {};
  const conditions = Array.isArray(target.conditions)
    ? target.conditions.filter((item): item is PluginCondition => isPlainObject(item))
    : [];
  const common = isPlainObject(target.common) ? (target.common as Partial<PluginCommonConfig>) : {};
  return {
    version: 6,
    common: {
      ...sanitizeDesign(common),
      targetEvents: sanitizeTargetEvents(common.targetEvents),
    },
    conditions: conditions.map((condition) => sanitizeCondition(condition, options)),
  };
};

/**
 * プラグインの設定情報のひな形を返却します
 */
export const createConfig = (): PluginConfig => {
  const common = getDefaultCommonConfig();
  return {
    version: 6,
    common,
    conditions: [getNewCondition(common)],
  };
};

function normalizeConfigVersion(version: unknown): number | undefined {
  if (version === undefined || version === null) {
    return undefined;
  }
  if (typeof version === 'number' && Number.isInteger(version)) {
    return version;
  }
  if (typeof version === 'string' && /^\d+$/.test(version.trim())) {
    return Number(version.trim());
  }
  return undefined;
}

const passthroughHtml = (value: string): string => value;

/**
 * 古いバージョンの設定情報を新しいバージョンに変換します
 * @param anyConfig 保存されている設定情報
 * @returns 新しいバージョンの設定情報
 */
export const migrateConfig = (anyConfig: AnyPluginConfig): PluginConfig => {
  const input: unknown = anyConfig;
  if (!isPlainObject(input)) {
    return createConfig();
  }

  const rawConditions: Record<string, unknown>[] = Array.isArray(input.conditions)
    ? input.conditions.filter((item): item is Record<string, unknown> => isPlainObject(item))
    : [];

  const version = normalizeConfigVersion(input.version);
  switch (version) {
    case undefined:
    case 1:
      return migrateConfig({
        version: 2,
        conditions: rawConditions.map((condition) => ({
          fieldCode:
            typeof condition.field === 'string'
              ? condition.field
              : typeof condition.fieldCode === 'string'
                ? condition.fieldCode
                : '',
          label: typeof condition.label === 'string' ? condition.label : '',
          type: 'icon',
          iconType: 'info',
          iconColor: DEFAULT_ICON_COLOR,
          emoji: '😀',
        })),
      });
    case 2:
      return migrateConfig({
        version: 3,
        conditions: rawConditions.map((condition) => ({
          fieldCode: typeof condition.fieldCode === 'string' ? condition.fieldCode : '',
          label: typeof condition.label === 'string' ? condition.label : '',
          type: condition.type === 'emoji' ? 'emoji' : 'icon',
          emoji: typeof condition.emoji === 'string' ? condition.emoji : '😀',
          iconType:
            condition.iconType === 'warning' ||
            condition.iconType === 'error' ||
            condition.iconType === 'success'
              ? condition.iconType
              : 'info',
          iconColor:
            typeof condition.iconColor === 'string' ? condition.iconColor : DEFAULT_ICON_COLOR,
          id: nanoid(),
        })),
      });
    case 3:
      return migrateConfig({
        version: 4,
        conditions: rawConditions.map((condition) => ({
          id: typeof condition.id === 'string' && condition.id.trim() ? condition.id : nanoid(),
          fieldCode: typeof condition.fieldCode === 'string' ? condition.fieldCode : '',
          type: condition.type === 'emoji' ? 'emoji' : 'icon',
          emoji: typeof condition.emoji === 'string' ? condition.emoji : '😀',
          iconType:
            condition.iconType === 'warning' ||
            condition.iconType === 'error' ||
            condition.iconType === 'success'
              ? condition.iconType
              : 'info',
          iconColor:
            typeof condition.iconColor === 'string' ? condition.iconColor : DEFAULT_ICON_COLOR,
          label:
            typeof condition.label === 'string' ? condition.label.split(/\n/).join('<br>') : '',
          targetEvents: ['create', 'edit', 'index', 'detail'],
          backgroundColor: DEFAULT_BACKGROUND_COLOR,
          foregroundColor: DEFAULT_FOREGROUND_COLOR,
        })),
      });
    case 4:
      return migrateConfig({
        version: 5,
        conditions: rawConditions.map((condition) => ({
          ...(condition as PluginConfig['conditions'][number]),
          iconType:
            condition.iconType === 'warning' ||
            condition.iconType === 'error' ||
            condition.iconType === 'success'
              ? condition.iconType
              : 'info',
          contentMode: 'richText',
          html: '',
        })),
      });
    case 5:
      return migrateConfig({
        version: 6,
        common: getDefaultCommonConfig(),
        conditions: rawConditions.map((condition) => ({
          ...(condition as PluginConfig['conditions'][number]),
          enabled: true,
          useCommonDesign: false,
          iconSize: 'md',
          trigger: 'hover',
          placement: 'auto',
          maxWidth: DEFAULT_MAX_WIDTH,
        })),
      });
    default:
      return sanitizePluginConfig(
        {
          version: 6,
          common: isPlainObject(input.common)
            ? (input.common as PluginCommonConfig)
            : getDefaultCommonConfig(),
          conditions: rawConditions as unknown as PluginCondition[],
        },
        { sanitizeHtml: passthroughHtml }
      );
  }
};

/**
 * プラグインの設定情報を復元します（エラー情報付き・復元失敗時は初期設定へフォールバック）
 */
export const restorePluginConfigResult = createRestorePluginConfig<AnyPluginConfig, PluginConfig>({
  pluginId: PLUGIN_ID,
  createConfig,
  migrateConfig: (config) => {
    if (!isPlainObject(config) || !Array.isArray(config.conditions)) {
      throw new Error('保存済みプラグイン設定の構造が不正です');
    }
    return sanitizePluginConfig(migrateConfig(config));
  },
});

/**
 * プラグインの設定情報を復元します
 */
export const restorePluginConfig = (): PluginConfig => restorePluginConfigResult().config;
