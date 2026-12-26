import { z } from 'zod';
import { PLUGIN_ID } from '@/lib/global';

const CollapsedLanesSchema = z.array(z.string());

interface KanbanViewKey {
  appId: number;
  viewId: string;
}

const getStorageKey = ({ appId, viewId }: KanbanViewKey): string =>
  `${PLUGIN_ID}:collapsed-lanes:${appId}:${viewId}`;

/** 折りたたんでいるカラム（2階層の場合はグループ）の内部キーを、このブラウザの保存値から復元する */
export function loadCollapsedLanes(view: KanbanViewKey): string[] {
  try {
    const stored = localStorage.getItem(getStorageKey(view));
    const parsed = CollapsedLanesSchema.safeParse(stored ? JSON.parse(stored) : []);
    return parsed.success ? parsed.data : [];
  } catch (error) {
    console.warn('[kanban] Failed to load collapsed lanes:', error);
    return [];
  }
}

export function saveCollapsedLanes(view: KanbanViewKey, keys: readonly string[]): void {
  try {
    localStorage.setItem(getStorageKey(view), JSON.stringify(keys));
  } catch (error) {
    // 保存できなくても表示中の折りたたみは機能するため、処理は続ける
    console.warn('[kanban] Failed to save collapsed lanes:', error);
  }
}

export function toggleLaneKey(keys: readonly string[], key: string): string[] {
  return keys.includes(key) ? keys.filter((current) => current !== key) : [...keys, key];
}
