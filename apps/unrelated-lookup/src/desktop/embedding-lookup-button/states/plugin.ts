import { atom } from '@repo/jotai';
import { RESET } from '@repo/jotai/utils';
import { atomFamily } from 'jotai-family';
import type { ChangeEvent } from 'react';
import { pluginConfigAtom } from '@/desktop/states';
import type { PluginCondition } from '@/schema/plugin-config';
import type { AttachmentProps } from '../app';
import { dialogPageIndexAtom, focusedRowIndexAtom } from './dialog';

export type AttachmentAtomParams = AttachmentProps;

export const pluginConditionAtom = atomFamily((conditionId: string) =>
  atom<PluginCondition>((get) => {
    const config = get(pluginConfigAtom);
    return config.conditions.find((c) => c.id === conditionId)!;
  })
);

export type SwichableDynamicCondition = PluginCondition['dynamicConditions'][number] & {
  isEnabled: boolean;
};

const localDynamicConditionsAtom = atomFamily(
  (_attachmentProps: AttachmentProps) => atom<SwichableDynamicCondition[] | null>(null),
  areAttachmentsEqual
);

export const dynamicConditionsAtom = atomFamily(
  (attachmentProps: AttachmentProps) =>
    atom<SwichableDynamicCondition[], SwichableDynamicCondition[][], void>(
      (get) => {
        const local = get(localDynamicConditionsAtom(attachmentProps));
        if (local) {
          return local;
        }
        const condition = get(pluginConditionAtom(attachmentProps.conditionId));
        return condition.dynamicConditions.map((c) => ({ ...c, isEnabled: true }));
      },
      (_get, set, newValue) => {
        const localAtom = localDynamicConditionsAtom(attachmentProps);
        set(localAtom, newValue);
      }
    ),
  areAttachmentsEqual
);

export function areAttachmentsEqual(a: AttachmentAtomParams, b: AttachmentAtomParams) {
  return a.conditionId === b.conditionId && a.rowIndex === b.rowIndex;
}

const privateIsRecordCacheEnabledAtom = atomFamily((_conditionId: string) => atom(false));
export const isRecordCacheEnabledAtom = atomFamily((conditionId: string) =>
  atom(
    (get) => {
      const privateValue = get(privateIsRecordCacheEnabledAtom(conditionId));
      if (privateValue) {
        return true;
      }
      const condition = get(pluginConditionAtom(conditionId));
      return condition.enablesCache;
    },
    (_, set, newValue: boolean) => {
      set(privateIsRecordCacheEnabledAtom(conditionId), newValue);
    }
  )
);

export const alreadyCacheAtom = atomFamily((_conditionId: string) => atom(false));

export const cacheErrorAtom = atomFamily((_conditionId: string) => atom<string | null>(null));

/**
 * `true`の場合、永続キャッシュの再検証(差分同期)に失敗し、
 * 表示中のレコードが最新でない可能性があることを示す
 */
export const cacheStaleAtom = atomFamily((_conditionId: string) => atom(false));

export const searchInputAtom = atomFamily(
  (_params: AttachmentAtomParams) => atom<string>(''),
  areAttachmentsEqual
);

export const handleSearchInputChangeAtom = atomFamily(
  (attachmentProps: AttachmentProps) =>
    atom(null, (_, set, event: ChangeEvent<HTMLInputElement>) => {
      set(searchInputAtom(attachmentProps), event.target.value);
      set(dialogPageIndexAtom(attachmentProps), 1);
      set(focusedRowIndexAtom(attachmentProps), RESET);
    }),
  areAttachmentsEqual
);
