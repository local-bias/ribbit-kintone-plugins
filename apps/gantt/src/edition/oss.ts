import { atom } from '@repo/jotai';
import type { DependencyArrow, GanttAuthResult, GanttEdition } from './contract';

const EMPTY_ARROWS: DependencyArrow[] = [];
const EMPTY_PREDECESSORS: string[] = [];

const ossAuthAtom = atom<Promise<GanttAuthResult>>(async () => ({
  authorized: true,
}));

const NoopDependencyArrowLayer = () => null;

export const ganttEdition: GanttEdition = {
  id: 'oss',
  limits: {
    maxCategories: 1,
    maxTooltipFields: 1,
  },
  features: {
    search: false,
    dependencies: false,
  },
  authAtom: ossAuthAtom,
  normalizePluginConfig: (config) => ({
    ...config,
    conditions: config.conditions.map((condition) => ({
      ...condition,
      categories: condition.categories.slice(0, 1),
      tooltipFieldCodes: condition.tooltipFieldCodes.slice(0, 1),
    })),
  }),
  parsePredecessorIds: () => EMPTY_PREDECESSORS,
  filterTasks: (tasks) => tasks,
  useDependencyArrows: () => EMPTY_ARROWS,
  DependencyArrowLayer: NoopDependencyArrowLayer,
};
