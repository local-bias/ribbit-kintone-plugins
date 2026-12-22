import {
  getAllApps,
  getFormFields,
  getRecords,
  type kintoneAPI,
} from '@konomi-app/kintone-utilities';
import { atom } from 'jotai';
import { GUEST_SPACE_ID } from '@/lib/global';
import { buildReferenceQuery } from '@/lib/query';
import type { PluginCondition } from '@/schema/plugin-config';

export type ReferenceFieldData = {
  appName: string | null;
  fieldLabel: string;
  field: kintoneAPI.Field | null;
  subtableColumns: Array<{ code: string; label: string }>;
};

let allAppsPromise: Promise<kintoneAPI.App[]> | null = null;
const formFieldsCache = new Map<string, Promise<Record<string, kintoneAPI.FieldProperty>>>();

const getCachedAllApps = (): Promise<kintoneAPI.App[]> => {
  if (!allAppsPromise) {
    allAppsPromise = getAllApps({ guestSpaceId: GUEST_SPACE_ID }).catch(() => {
      allAppsPromise = null;
      return [];
    });
  }
  return allAppsPromise;
};

const getCachedFormFields = (appId: string): Promise<Record<string, kintoneAPI.FieldProperty>> => {
  let promise = formFieldsCache.get(appId);
  if (!promise) {
    promise = getFormFields({ app: appId, guestSpaceId: GUEST_SPACE_ID })
      .then((res) => res.properties)
      .catch(() => {
        formFieldsCache.delete(appId);
        return {};
      });
    formFieldsCache.set(appId, promise);
  }
  return promise;
};

export const createReferenceDataAtom = (
  condition: PluginCondition,
  currentRecord: kintoneAPI.RecordData
) =>
  atom<Promise<ReferenceFieldData | null>>(async () => {
    const currentKeyField = currentRecord[condition.keyField];
    if (!currentKeyField) {
      return null;
    }

    const [apps, properties] = await Promise.all([
      getCachedAllApps(),
      getCachedFormFields(condition.referenceAppId),
    ]);

    const referenceKeyFieldType = properties[condition.referenceKeyField]?.type;
    const query = buildReferenceQuery(
      condition.referenceKeyField,
      currentKeyField,
      referenceKeyFieldType
    );
    if (!query) {
      return null;
    }

    const recordsRes = await getRecords({
      app: condition.referenceAppId,
      query: `${query} limit 1`,
      guestSpaceId: GUEST_SPACE_ID,
    }).catch(() => ({ records: [] as kintoneAPI.RecordData[] }));

    const referenceRecord = recordsRes.records[0];
    if (!referenceRecord) {
      return null;
    }

    const field = referenceRecord[condition.referenceField] ?? null;
    if (!field) {
      return null;
    }

    const app = apps.find((item) => item.appId === condition.referenceAppId);
    const property = properties[condition.referenceField];
    const subtableColumns =
      property?.type === 'SUBTABLE'
        ? Object.values(property.fields).map((subField) => ({
            code: subField.code,
            label: subField.label,
          }))
        : [];

    return {
      appName: app?.name ?? null,
      fieldLabel: property?.label ?? condition.referenceField,
      field,
      subtableColumns,
    };
  });
