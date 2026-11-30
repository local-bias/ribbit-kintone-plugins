import { DEFAULT_COLORS } from '@/desktop/static';
import { DEFAULT_SLOT_DURATION } from '@/schema/calendar';
import {
  type AnyPluginConfig,
  LatestPluginConditionSchema,
  type PluginCondition,
  type PluginConfig,
} from '@/schema/plugin-config';
import { restorePluginConfig as restoreStorage } from '@konomi-app/kintone-utilities';
import { produce } from 'immer';
import { nanoid } from 'nanoid';
import { PLUGIN_ID } from './global';

export const validateCondition = (condition: unknown): PluginCondition => {
  return LatestPluginConditionSchema.parse(condition);
};

export const getNewCondition = (): PluginCondition => ({
  id: nanoid(),
  viewId: '',
  initialView: 'timeGridWeek',
  enablesAllDay: true,
  allDayOption: '',
  enablesNote: false,
  slotMinTime: '0:00:00',
  slotMaxTime: '24:00:00',
  colors: DEFAULT_COLORS,
  daysOfWeek: [1, 2, 3, 4, 5],
  firstDay: 0,
  enablesRecurrence: false,
  calendarEvent: {
    inputTitleField: '',
    displayTitleField: '',
    startField: '',
    endField: '',
    allDayField: '',
    noteField: '',
    categoryField: '',
    recurrenceField: '',
    backgroundEventField: '',
    sortField: '',
    assigneeField: '',
  },
  // 新規作成時は、必須フィールドがあっても予定を追加できる詳細編集を既定にする
  // (既存設定の移行時は、これまでの挙動を変えないよう`simple`で補完する)
  editMode: 'detailed',
  slotDuration: DEFAULT_SLOT_DURATION,
  scrollsToNow: true,
  visibleViews: [],
  enablesDragAndDrop: true,
  confirmsReschedule: false,
  preventsOverlap: false,
  showsLegend: true,
  enablesBackgroundEvent: false,
  backgroundEventOption: '',
  sortOrder: 'asc',
});

/**
 * プラグインの設定情報のひな形を返却します
 */
export const createConfig = (): PluginConfig => ({
  version: 8,
  common: {},
  conditions: [getNewCondition()],
});

/**
 * 古いバージョンの設定情報を新しいバージョンに変換します
 * @param anyConfig 保存されている設定情報
 * @returns 新しいバージョンの設定情報
 */
export const migrateConfig = (config: AnyPluginConfig): PluginConfig => {
  const { version } = config;
  switch (version) {
    case undefined:
    case 1: {
      return migrateConfig({
        version: 2,
        conditions: config.conditions.map((condition) => ({
          ...condition,
          colors: DEFAULT_COLORS,
        })),
      });
    }
    case 2: {
      return migrateConfig({
        version: 3,
        common: {},
        conditions: config.conditions.map((condition) => ({
          ...condition,
          id: nanoid(),
          daysOfWeek: [1, 2, 3, 4, 5],
          calendarEvent: {
            ...condition.calendarEvent,
            inputTitleField: condition.calendarEvent.titleField,
            displayTitleField: '',
          },
        })),
      });
    }
    case 3: {
      return migrateConfig({
        version: 4,
        common: {},
        conditions: config.conditions.map((condition) => ({
          ...condition,
          firstDay: 0,
        })),
      });
    }
    case 4: {
      return migrateConfig({
        version: 5,
        common: {},
        conditions: config.conditions.map((condition) => ({
          ...condition,
          enablesRecurrence: false,
          calendarEvent: {
            ...condition.calendarEvent,
            recurrenceField: '',
          },
        })),
      });
    }
    case 5: {
      return migrateConfig({
        version: 6,
        common: {},
        conditions: config.conditions.map((condition) => ({
          ...condition,
          editMode: 'simple',
        })),
      });
    }
    case 6: {
      // 追加項目は、これまでの挙動が変わらない値で補完する
      return migrateConfig({
        version: 7,
        common: {},
        conditions: config.conditions.map((condition) => ({
          ...condition,
          calendarEvent: {
            ...condition.calendarEvent,
            backgroundEventField: '',
            sortField: '',
          },
          slotDuration: DEFAULT_SLOT_DURATION,
          scrollsToNow: false,
          visibleViews: [],
          enablesDragAndDrop: true,
          confirmsReschedule: false,
          preventsOverlap: false,
          showsLegend: false,
          enablesBackgroundEvent: false,
          backgroundEventOption: '',
          sortOrder: 'asc',
        })),
      });
    }
    case 7: {
      return migrateConfig({
        version: 8,
        common: {},
        conditions: config.conditions.map((condition) => ({
          ...condition,
          calendarEvent: { ...condition.calendarEvent, assigneeField: '' },
        })),
      });
    }
    default: {
      return config;
    }
  }
};

/**
 * プラグインの設定情報を復元します
 */
export const restorePluginConfig = (): PluginConfig => {
  const config = restoreStorage<AnyPluginConfig>(PLUGIN_ID) ?? createConfig();
  return migrateConfig(config);
};

export const getUpdatedStorage = <T extends keyof PluginCondition>(
  storage: PluginConfig,
  props: {
    conditionIndex: number;
    key: T;
    value: PluginCondition[T];
  }
) => {
  const { conditionIndex, key, value } = props;
  return produce(storage, (draft) => {
    const condition = draft.conditions[conditionIndex];
    if (!condition) return;
    condition[key] = value;
  });
};

export const getConditionField = <T extends keyof PluginCondition>(
  storage: PluginConfig,
  props: {
    conditionIndex: number;
    key: T;
    defaultValue: NonNullable<PluginCondition[T]>;
  }
): NonNullable<PluginCondition[T]> => {
  const { conditionIndex, key, defaultValue } = props;
  if (!storage.conditions[conditionIndex]) {
    return defaultValue;
  }
  return storage.conditions[conditionIndex][key] ?? defaultValue;
};
