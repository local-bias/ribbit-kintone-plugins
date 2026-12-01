import { atom } from 'jotai';
import type { DependencyArrow, GanttAuthResult, GanttDesktopEdition } from './contract';

const EMPTY_ARROWS: DependencyArrow[] = [];
const EMPTY_PREDECESSORS: string[] = [];

const ossAuthAtom = atom<Promise<GanttAuthResult>>(async () => ({
  authorized: true,
}));

const NoopDependencyArrowLayer = () => null;

export const ganttDesktopEdition: GanttDesktopEdition = {
  authAtom: ossAuthAtom,
  parsePredecessorIds: () => EMPTY_PREDECESSORS,
  filterTasks: (tasks) => tasks,
  useDependencyArrows: () => EMPTY_ARROWS,
  DependencyArrowLayer: NoopDependencyArrowLayer,
};
