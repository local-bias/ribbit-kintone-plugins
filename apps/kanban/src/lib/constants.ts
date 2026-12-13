import config from '@/../plugin.config.mjs';

export const PLUGIN_NAME = config.manifest.base.name.ja;

/** カラム／優先度の色分けパレット（最大12色） */
export const COLOR_PALETTE = [
  '#3b82f6',
  '#ef4444',
  '#f59e0b',
  '#22c55e',
  '#f97316',
  '#06b6d4',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
  '#84cc16',
  '#fb923c',
  '#a855f7',
] as const;
