import { z } from 'zod';
import { PLUGIN_ID } from '@/lib/global';

interface KanbanViewKey {
  appId: number;
  viewId: string;
}

/** 一覧ごとの表示状態を、このブラウザに保存・復元する */
function createViewState<T>(name: string, schema: z.ZodType<T>, defaultValue: T) {
  const getStorageKey = ({ appId, viewId }: KanbanViewKey): string =>
    `${PLUGIN_ID}:${name}:${appId}:${viewId}`;

  return {
    load(view: KanbanViewKey): T {
      try {
        const stored = localStorage.getItem(getStorageKey(view));
        const parsed = schema.safeParse(stored ? JSON.parse(stored) : defaultValue);
        return parsed.success ? parsed.data : defaultValue;
      } catch (error) {
        console.warn(`[kanban] Failed to load ${name}:`, error);
        return defaultValue;
      }
    },
    save(view: KanbanViewKey, value: T): void {
      try {
        localStorage.setItem(getStorageKey(view), JSON.stringify(value));
      } catch (error) {
        // 保存できなくても表示中の状態は変えられるため、処理は続ける
        console.warn(`[kanban] Failed to save ${name}:`, error);
      }
    },
  };
}

/** 折りたたんでいるカラム（2階層の場合はグループ）の内部キー */
export const collapsedLanesState = createViewState<readonly string[]>(
  'collapsed-lanes',
  z.array(z.string()),
  []
);

/** ボードを画面全体に広げているか */
export const maximizedState = createViewState('maximized', z.boolean(), false);

export function toggleLaneKey(keys: readonly string[], key: string): string[] {
  return keys.includes(key) ? keys.filter((current) => current !== key) : [...keys, key];
}
