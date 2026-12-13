import {
  getAllRecords,
  getAppId,
  getQueryCondition,
  type kintoneAPI,
  type UpdateAllRecordsParams,
  updateAllRecords,
} from '@konomi-app/kintone-utilities';
import { appFormFieldsAtom, currentAppIdAtom } from '@repo/jotai';
import { atom } from 'jotai';
import { z } from 'zod';
import { GUEST_SPACE_ID } from '@/lib/global';
import { t } from '@/lib/i18n';
import type { PluginCondition } from '@/schema/plugin-config';
import { buildBulkUpdatePayload } from '../common-actions';

export const currentAppFormFieldsAtom = atom((get) => {
  return get(
    appFormFieldsAtom({
      app: get(currentAppIdAtom),
      guestSpaceId: GUEST_SPACE_ID,
    })
  );
});

export type FieldErrorItem = {
  fieldCode: string;
  message: string;
};

export type BulkUpdateModalState =
  | { status: 'idle' }
  | { status: 'fetching'; targetLabel: string }
  | { status: 'notFound'; targetLabel: string }
  | {
      status: 'confirm';
      targetLabel: string;
      condition: PluginCondition;
      recordsToUpdate: UpdateAllRecordsParams['records'];
      skipped: { id: string; reason: string }[];
    }
  | { status: 'updating'; targetLabel: string; total: number; done: number }
  | { status: 'success'; targetLabel: string; updatedCount: number }
  | {
      status: 'error';
      targetLabel: string;
      title: string;
      message?: string;
      fieldErrors?: FieldErrorItem[];
    };

export const visibleBulkUpdateConditionsAtom = atom<PluginCondition[]>([]);
export const bulkUpdateModalAtom = atom<BulkUpdateModalState>({ status: 'idle' });

let operationSeq = 0;

export const resetBulkUpdateOperation = (): void => {
  operationSeq++;
};

export const closeBulkUpdateModalAtom = atom(null, (get, set) => {
  const current = get(bulkUpdateModalAtom);
  if (current.status === 'fetching' || current.status === 'updating') {
    return;
  }
  operationSeq++;
  set(bulkUpdateModalAtom, { status: 'idle' });
});

export const startBulkUpdateAtom = atom(
  null,
  async (_get, set, params: { condition: PluginCondition; targetLabel: string }) => {
    const { condition, targetLabel } = params;
    const seq = ++operationSeq;
    const isProd = process.env.NODE_ENV !== 'development';

    set(bulkUpdateModalAtom, { status: 'fetching', targetLabel });

    let targetRecords: kintoneAPI.RecordData[];
    try {
      const appId = getAppId();
      if (!appId) {
        throw new Error('App ID could not be resolved.');
      }
      const queryCondition = getQueryCondition() ?? '';
      targetRecords = await getAllRecords({
        app: appId,
        query: queryCondition,
        guestSpaceId: GUEST_SPACE_ID,
        debug: !isProd,
      });
    } catch (error) {
      if (seq !== operationSeq) return;
      if (!isProd) {
        console.error(error);
      }
      set(bulkUpdateModalAtom, {
        status: 'error',
        targetLabel,
        title: t('desktop.bulkUpdate.dialog.content.error.getRecords'),
        message: getErrorMessage(error),
      });
      return;
    }

    if (seq !== operationSeq) return;

    let recordsToUpdate: UpdateAllRecordsParams['records'];
    let skipped: { id: string; reason: string }[];
    try {
      ({ recordsToUpdate, skipped } = buildBulkUpdatePayload({
        records: targetRecords,
        condition,
        isProd,
      }));
    } catch (error) {
      if (!isProd) {
        console.error(error);
      }
      set(bulkUpdateModalAtom, {
        status: 'error',
        targetLabel,
        title: t('desktop.bulkUpdate.dialog.content.error.updateRecords'),
        message: getErrorMessage(error),
      });
      return;
    }

    if (recordsToUpdate.length === 0) {
      set(bulkUpdateModalAtom, { status: 'notFound', targetLabel });
      return;
    }

    set(bulkUpdateModalAtom, {
      status: 'confirm',
      targetLabel,
      condition,
      recordsToUpdate,
      skipped,
    });
  }
);

export const executeBulkUpdateAtom = atom(null, async (get, set) => {
  const current = get(bulkUpdateModalAtom);
  if (current.status !== 'confirm') {
    return;
  }

  const { targetLabel, recordsToUpdate } = current;
  const seq = ++operationSeq;
  const isProd = process.env.NODE_ENV !== 'development';

  set(bulkUpdateModalAtom, {
    status: 'updating',
    targetLabel,
    total: recordsToUpdate.length,
    done: 0,
  });

  try {
    const appId = getAppId();
    if (!appId) {
      throw new Error('App ID could not be resolved.');
    }
    await updateAllRecords({
      app: appId,
      records: recordsToUpdate,
      guestSpaceId: GUEST_SPACE_ID,
      debug: !isProd,
      onProgress: ({ done }) => {
        if (seq !== operationSeq) return;
        set(bulkUpdateModalAtom, {
          status: 'updating',
          targetLabel,
          total: recordsToUpdate.length,
          done,
        });
      },
    });

    if (seq !== operationSeq) return;
    set(bulkUpdateModalAtom, {
      status: 'success',
      targetLabel,
      updatedCount: recordsToUpdate.length,
    });
  } catch (error) {
    if (seq !== operationSeq) return;
    if (!isProd) {
      console.error(error);
    }
    const fieldErrors = parseKintoneFieldErrors(error);
    if (fieldErrors.length > 0) {
      set(bulkUpdateModalAtom, {
        status: 'error',
        targetLabel,
        title: t('desktop.bulkUpdate.dialog.content.error.updateRecords'),
        fieldErrors,
      });
    } else {
      set(bulkUpdateModalAtom, {
        status: 'error',
        targetLabel,
        title: t('desktop.bulkUpdate.dialog.content.error.updateRecords'),
        message: getErrorMessage(error),
      });
    }
  }
});

export function resolveFieldLabel(
  fieldProperties: kintoneAPI.FieldProperty[],
  fieldCode: string,
  subtableCode: string
): string {
  if (subtableCode) {
    const subtable = fieldProperties.find(
      (field) => field.type === 'SUBTABLE' && field.code === subtableCode
    );
    if (subtable?.type === 'SUBTABLE') {
      const innerField = Object.values(subtable.fields).find((field) => field.code === fieldCode);
      if (innerField) {
        const subtableLabel = subtable.label || subtable.code;
        return `${subtableLabel} / ${innerField.label}`;
      }
    }
  }

  const topLevelProperty = fieldProperties.find(
    (field) => field.type !== 'SUBTABLE' && field.code === fieldCode
  );
  if (topLevelProperty) {
    return topLevelProperty.label;
  }

  for (const field of fieldProperties) {
    if (field.type === 'SUBTABLE') {
      const innerField = Object.values(field.fields).find((inner) => inner.code === fieldCode);
      if (innerField) {
        const subtableLabel = field.label || field.code;
        return `${subtableLabel} / ${innerField.label}`;
      }
    }
  }

  return fieldCode;
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  if (typeof error !== 'object' || error === null) {
    return String(error);
  }
  const err = error as Record<string, unknown>;
  if ('message' in err) {
    return typeof err.message === 'string' ? err.message : String(err.message);
  }
  if ('code' in err) {
    return String(err.code);
  }
  if ('errors' in err) {
    const errors = err.errors;
    if (typeof errors !== 'object' || errors === null) {
      return String(errors);
    }
    const errRecord = errors as Record<string, unknown>;
    if ('app' in errRecord) {
      const app = errRecord.app;
      if (typeof app !== 'object' || app === null) {
        return String(app);
      }
      if ('messages' in app && z.array(z.string()).safeParse(app.messages).success) {
        return (app.messages as string[]).join('\n');
      }
    }
    if ('query' in errRecord) {
      const q = errRecord.query;
      if (
        q &&
        typeof q === 'object' &&
        'messages' in q &&
        z.array(z.string()).safeParse(q.messages).success
      ) {
        return (q.messages as string[]).join('\n');
      }
    }
  }
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

/**
 * kintone API から返却されるレコードのフィールドエラーを解析し、
 * フィールドコードとメッセージの配列を返す。
 */
export function parseKintoneFieldErrors(error: unknown): FieldErrorItem[] {
  const results: FieldErrorItem[] = [];
  const seen = new Set<string>();

  let errorObjects: unknown[];
  if (Array.isArray(error)) {
    errorObjects = error;
  } else if (
    error &&
    typeof error === 'object' &&
    'results' in error &&
    Array.isArray((error as { results?: unknown }).results)
  ) {
    errorObjects = (error as { results: unknown[] }).results;
  } else {
    errorObjects = [error];
  }

  const fieldErrorSchema = z.object({ messages: z.array(z.string()) });

  for (const errObj of errorObjects) {
    if (!errObj || typeof errObj !== 'object' || !('errors' in errObj)) continue;
    const errors = (errObj as { errors?: unknown }).errors;
    if (!errors || typeof errors !== 'object') continue;

    for (const [key, value] of Object.entries(errors)) {
      const parsed = fieldErrorSchema.safeParse(value);
      if (!parsed.success) continue;

      const subtableMatch = key.match(/^records\[\d+\]\.(.+)\.value\[\d+\]\.value\.(.+)\.value$/);
      const match = key.match(/^records\[\d+\]\.(.+)\.value$/);
      const fieldCode = subtableMatch
        ? `${subtableMatch[1]} / ${subtableMatch[2]}`
        : (match?.[1] ?? key);

      for (const message of parsed.data.messages) {
        const dedupeKey = `${fieldCode}::${message}`;
        if (seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);
        results.push({ fieldCode, message });
      }
    }
  }

  return results;
}
