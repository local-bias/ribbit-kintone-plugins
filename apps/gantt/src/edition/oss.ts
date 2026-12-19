import { URL_BANNER } from '@repo/constants';
import type { GanttEdition } from './contract';

export const ganttEdition: GanttEdition = {
  id: 'oss',
  bannerUrl: URL_BANNER,
  limits: {
    maxCategories: 1,
    maxTooltipFields: 1,
  },
  features: {
    search: false,
    dependencies: false,
  },
  normalizePluginConfig: (config) => ({
    ...config,
    conditions: config.conditions.map((condition) => ({
      ...condition,
      categories: condition.categories.slice(0, 1),
      tooltipFieldCodes: condition.tooltipFieldCodes.slice(0, 1),
    })),
  }),
};
