import type { Atom } from 'jotai';
import type { FC } from 'react';
import type { FlatRow } from '@/desktop/hooks/use-gantt-layout';
import type { PluginConfig } from '@/schema/plugin-config';

export type GanttAuthResult = {
  authorized: boolean;
  errorMessage?: string;
};

export interface DependencyArrow {
  id: string;
  fromTaskId: string;
  toTaskId: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: string;
  isViolation: boolean;
}

export interface DependencyArrowLayerProps {
  arrows: DependencyArrow[];
  hoveredTaskId: string | null;
  totalHeight: number;
  totalWidth: number;
}

export interface SearchableTask {
  title: string;
  assignees: string[];
  categoryValues: string[];
}

export type GanttEdition = {
  readonly id: 'oss' | 'plus';
  readonly bannerUrl: string;
  readonly limits: {
    readonly maxCategories: number | null;
    readonly maxTooltipFields: number | null;
  };
  readonly features: {
    readonly search: boolean;
    readonly dependencies: boolean;
  };
  readonly normalizePluginConfig: (config: PluginConfig) => PluginConfig;
};

export type GanttDesktopEdition = {
  readonly authAtom: Atom<Promise<GanttAuthResult>>;
  readonly parsePredecessorIds: (rawValue: unknown) => string[];
  readonly filterTasks: <T extends SearchableTask>(tasks: T[], query: string) => T[];
  readonly useDependencyArrows: (
    flatRows: readonly FlatRow[],
    dateToX: (date: Date) => number,
    colorMap: ReadonlyMap<string, string>
  ) => DependencyArrow[];
  readonly DependencyArrowLayer: FC<DependencyArrowLayerProps>;
};
