import {
  createDesignSystemCustomViewSyncHook,
  createDesignSystemPluginConfigStore,
} from '@repo/plugin/design-system';
import { produce } from 'immer';
import { atom } from 'jotai';
import type { SetStateAction } from 'react';
import { PLUGIN_NAME, VIEW_ROOT_ID } from '@/lib/constants';
import { GUEST_SPACE_ID, isDev } from '@/lib/global';
import { t } from '@/lib/i18n-plugin';
import { createConfig, migrateConfig, restorePluginConfig } from '@/lib/plugin';
import type { AnyPluginConfig, PluginCondition, PluginConfig } from '@/schema/plugin-config';

export const {
  pluginConfigAtom,
  handlePluginConfigResetAtom,
  handlePluginConditionDeleteAtom,
  updatePluginConfig,
  importPluginConfigAtom,
  exportPluginConfigAtom,
  pluginConditionsAtom,
  hasMultipleConditionsAtom,
  conditionsLengthAtom,
  selectedConditionIdAtom,
  selectedConditionAtom,
  getConditionPropertyAtom,
  isConditionIdUnselectedAtom,
} = createDesignSystemPluginConfigStore<PluginConfig, AnyPluginConfig>({
  restorePluginConfig,
  createConfig,
  migrateConfig,
  t,
  pluginName: PLUGIN_NAME,
  enableCommonCondition: false,
  beforeSave: createDesignSystemCustomViewSyncHook<PluginConfig>({
    getViewIds: (pluginConfig) => pluginConfig.conditions.map((c) => c.viewId),
    viewRootId: VIEW_ROOT_ID,
    viewRootClassName: '🐸',
    guestSpaceId: GUEST_SPACE_ID,
    debug: isDev,
  }),
});

export const getCalendarEventAtom = <T extends keyof PluginCondition['calendarEvent']>(
  property: T
) =>
  atom(
    (get) => {
      return get(selectedConditionAtom).calendarEvent[property];
    },
    (_, set, newValue: SetStateAction<PluginCondition['calendarEvent'][T]>) => {
      set(selectedConditionAtom, (condition) =>
        produce(condition, (draft) => {
          draft.calendarEvent[property] =
            typeof newValue === 'function' ? newValue(draft.calendarEvent[property]) : newValue;
        })
      );
    }
  );

export const viewIdState = getConditionPropertyAtom('viewId');
export const initialViewState = getConditionPropertyAtom('initialView');
export const enablesAllDayState = getConditionPropertyAtom('enablesAllDay');
export const alldayOptionState = getConditionPropertyAtom('allDayOption');
export const enablesNoteState = getConditionPropertyAtom('enablesNote');
export const slotMinTimeState = getConditionPropertyAtom('slotMinTime');
export const slotMaxTimeState = getConditionPropertyAtom('slotMaxTime');
export const colorsAtom = getConditionPropertyAtom('colors');
export const daysOfWeekAtom = getConditionPropertyAtom('daysOfWeek');
export const firstDayAtom = getConditionPropertyAtom('firstDay');
export const enablesRecurrenceState = getConditionPropertyAtom('enablesRecurrence');
export const editModeState = getConditionPropertyAtom('editMode');
export const slotDurationState = getConditionPropertyAtom('slotDuration');
export const scrollsToNowState = getConditionPropertyAtom('scrollsToNow');
export const visibleViewsState = getConditionPropertyAtom('visibleViews');
export const enablesDragAndDropState = getConditionPropertyAtom('enablesDragAndDrop');
export const confirmsRescheduleState = getConditionPropertyAtom('confirmsReschedule');
export const preventsOverlapState = getConditionPropertyAtom('preventsOverlap');
export const showsLegendState = getConditionPropertyAtom('showsLegend');
export const enablesBackgroundEventState = getConditionPropertyAtom('enablesBackgroundEvent');
export const backgroundEventOptionState = getConditionPropertyAtom('backgroundEventOption');
export const sortOrderState = getConditionPropertyAtom('sortOrder');

export const calendarTitleState = getCalendarEventAtom('inputTitleField');
export const calendarStartState = getCalendarEventAtom('startField');
export const calendarEndState = getCalendarEventAtom('endField');
export const calendarAllDayState = getCalendarEventAtom('allDayField');
export const calendarNoteState = getCalendarEventAtom('noteField');
export const calendarCategoryState = getCalendarEventAtom('categoryField');
export const calendarRecurrenceState = getCalendarEventAtom('recurrenceField');
export const calendarDisplayTitleState = getCalendarEventAtom('displayTitleField');
export const calendarBackgroundEventState = getCalendarEventAtom('backgroundEventField');
export const calendarSortState = getCalendarEventAtom('sortField');
export const calendarAssigneeState = getCalendarEventAtom('assigneeField');
