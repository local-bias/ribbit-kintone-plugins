import {
  getCurrentRecord,
  getFieldValueAsString,
  getRecords,
  type kintoneAPI,
  setCurrentRecord,
} from '@konomi-app/kintone-utilities';
import type { OptionsObject, SnackbarKey, SnackbarMessage } from 'notistack';
import type { SetStateAction } from 'react';
import { PLUGIN_NAME } from '@/lib/constants';
import { isProd } from '@/lib/global';
import { t } from '@/lib/i18n';
import {
  getQueryValue,
  isMultipleSearchableFieldType,
  isTextSearchableFieldType,
  someFieldValue,
} from '@/lib/kintone-api';
import { store } from '@/lib/store';
import type { PluginCondition } from '@/schema/plugin-config';
import { convertFieldValueByTargetType, getDstField, getDstSubtable } from '../common';
import { authAtom, isAlreadyLookupedAtom, valueAtLookupAtom } from '../states';
import type { AttachmentProps } from './app';
import { alreadyCacheAtom } from './states';
import { srcAppPropertiesAtom } from './states/kintone';
import { filteredRecordsAtom, srcAllHandledRecordsAtom } from './states/records';

type CurrentKintoneField = kintoneAPI.Field & {
  lookup?: boolean | 'CLEAR';
  error?: null | string;
};

type EnqueueSnackbar = (
  message: SnackbarMessage,
  options?: OptionsObject | undefined
) => SnackbarKey;

export const lookup = async (params: {
  condition: PluginCondition;
  record: kintoneAPI.RecordData;
  attachmentProps: AttachmentProps;
  option?: {
    input: string;
    enqueueSnackbar: EnqueueSnackbar;
    setShown: (value: SetStateAction<boolean>) => void;
  };
}): Promise<kintoneAPI.RecordData> => {
  const { attachmentProps, condition, record, option } = params;

  const dstField = getDstField({ condition, record, rowIndex: attachmentProps.rowIndex });
  if (!dstField) {
    throw new Error(t('desktop.error.dstFieldNotFound'));
  }

  const isAlreadyCached = store.get(alreadyCacheAtom(attachmentProps.conditionId));
  if (isAlreadyCached) {
    !isProd &&
      console.log('♻ 全てのレコードがキャッシュ済みのため、キャッシュされたレコードから検索します');

    const allRecords = store.get(srcAllHandledRecordsAtom(attachmentProps.conditionId));

    const filtered = allRecords.filter((r) => {
      const srcField = r.record[condition.srcField];
      if (!srcField) {
        return false;
      }
      return someFieldValue(srcField, getFieldValueAsString(dstField));
    });
    if (filtered.length === 1) {
      const applied = apply({
        condition,
        targetRecord: record,
        sourceRecord: filtered[0]!.record,
        attachmentProps,
        option,
      });
      return applied;
    } else if (filtered.length === 0) {
      const yuruFilteredRecords = await store.get(filteredRecordsAtom(attachmentProps));
      console.log('yuruFilteredRecords', yuruFilteredRecords);
      if (yuruFilteredRecords.length === 1) {
        const applied = apply({
          condition,
          targetRecord: record,
          sourceRecord: yuruFilteredRecords[0]!,
          attachmentProps,
          option,
        });
        return applied;
      }
    }

    if (option?.setShown) {
      option.setShown(true);
    } else {
      if (filtered.length > 1) {
        throw new Error(t('desktop.error.multipleSrcRecordsFound'));
      }
      throw new Error(t('desktop.error.srcRecordNotFound'));
    }
    return record;
  }

  const app = condition.srcAppId;
  const additionalQuery = condition.filterQuery || '';
  const srcAppProperties = await store.get(srcAppPropertiesAtom(attachmentProps.conditionId));
  const srcField = srcAppProperties[condition.srcField];

  let query = '';
  if (dstField.value) {
    const queryValue = getQueryValue(dstField);

    if (isMultipleSearchableFieldType(srcField?.type)) {
      if (Array.isArray(queryValue)) {
        query = `${condition.srcField} in (${queryValue.join(',')})`;
      } else {
        query = `${condition.srcField} in (${queryValue})`;
      }
    } else {
      const operator = isTextSearchableFieldType(srcField?.type) ? 'like' : '=';
      if (Array.isArray(queryValue)) {
        query = `(${queryValue.map((v) => `${condition.srcField} ${operator} ${v}`).join(' or ')})`;
      } else {
        query = `${condition.srcField} ${operator} ${queryValue}`;
      }
    }

    if (additionalQuery) {
      query += ` and ${additionalQuery}`;
    }
  } else {
    if (additionalQuery) {
      query += additionalQuery;
    }
  }
  query += ' limit 2';

  !isProd && console.log(`[${PLUGIN_NAME}] 検索クエリ`, query);

  const fields = getLookupSrcFields(condition);

  const { records: lookupRecords } = await getRecords({
    app,
    query,
    fields,
    guestSpaceId: condition.isSrcAppGuestSpace ? (condition.srcSpaceId ?? undefined) : undefined,
    debug: !isProd,
  });

  if (lookupRecords.length !== 1) {
    if (!option?.setShown) {
      // 一覧を表示できない経路(保存時ルックアップなど)では、
      // ユーザーが次に取るべき行動がわかるよう、0件と複数件でメッセージを出し分ける
      throw new Error(
        lookupRecords.length > 1
          ? t('desktop.error.multipleSrcRecordsFound')
          : t('desktop.error.srcRecordNotFound')
      );
    }
    option.setShown(true);
    return record;
  }

  return apply({
    condition,
    targetRecord: record,
    attachmentProps,
    sourceRecord: lookupRecords[0]!,
    option,
  });
};

export const getLookupSrcFields = (condition: PluginCondition) => {
  const fields = [
    ...new Set(
      [
        condition.copies.map(({ from }) => from),
        condition.insubtableCopies.map(({ from }) => from),
        condition.displayFields.map((field) => field.fieldCode),
        condition.srcField,
        condition.dynamicConditions.map((condition) => condition.srcAppFieldCode),
        condition.sortCriteria.map((criteria) => criteria.fieldCode),
      ].flat()
    ),
  ];
  return fields;
};

export const apply = async (params: {
  condition: PluginCondition;
  /** 値を反映するレコード */
  targetRecord: kintoneAPI.RecordData;
  /** 値を参照するレコード */
  sourceRecord: kintoneAPI.RecordData;
  attachmentProps: AttachmentProps;
  option?: Pick<NonNullable<Parameters<typeof lookup>[0]['option']>, 'enqueueSnackbar'>;
}) => {
  const { attachmentProps, condition, targetRecord, sourceRecord, option } = params;
  const record = { ...targetRecord };

  // 認証チェック
  const auth = await store.get(authAtom);
  if (!auth.authorized) {
    throw new Error(t('desktop.error.invalidLicense'));
  }

  const dstField = getDstField({ condition, record, rowIndex: attachmentProps.rowIndex });
  if (!dstField) {
    throw new Error(t('desktop.error.dstFieldNotFound'));
  }

  const srcField = sourceRecord[condition.srcField];
  if (!srcField) {
    throw new Error(t('desktop.error.srcFieldNotFound'));
  }

  const srcValue = srcField.value;

  const { value, dstError } = await convertFieldValueByTargetType({
    condition,
    destinationFieldType: dstField.type,
    destinationFieldCode:
      condition.type === 'single' ? condition.dstField : condition.dstInsubtableFieldCode,
    sourceField: srcField,
  });

  if (value !== null) {
    dstField.value = value;
  }
  if (dstError && option?.enqueueSnackbar) {
    option.enqueueSnackbar(dstError, { variant: 'error' });
  }

  (dstField as CurrentKintoneField).lookup = true;
  store.set(valueAtLookupAtom(attachmentProps), srcValue);

  (dstField as CurrentKintoneField).error = null;
  if (condition.type === 'single') {
    for (const { from, to } of condition.copies) {
      const fromField = sourceRecord[from];
      const toField = record[to];
      if (!fromField || !toField) {
        console.error(
          `[${PLUGIN_NAME}] ⚠️ ルックアップ時にコピーするフィールドが見つかりませんでした。プラグインの設定を確認してください。`,
          { fromField, toField }
        );
        continue;
      }

      const { value: sourceValue, dstError } = await convertFieldValueByTargetType({
        condition,
        destinationFieldType: toField.type,
        destinationFieldCode: to,
        sourceField: fromField,
      });

      if (sourceValue !== null) {
        toField.value = sourceValue;
      }
      if (dstError && option?.enqueueSnackbar) {
        option.enqueueSnackbar(dstError, { variant: 'warning' });
      }

      if (option && condition.autoLookup && ['SINGLE_LINE_TEXT', 'NUMBER'].includes(toField.type)) {
        setTimeout(() => {
          const { record } = getCurrentRecord()!;
          //@ts-expect-error
          record[to].lookup = true;
          setCurrentRecord({ record });
        }, 200);
      }
    }
  } else {
    const subtable = getDstSubtable({ condition, record });
    if (!subtable) {
      throw new Error(t('desktop.error.dstSubtableFieldNotFound'));
    }
    for (const { from, to } of condition.insubtableCopies) {
      const toField = subtable.value[attachmentProps.rowIndex!]?.value[to];
      const sourceField = sourceRecord[from];
      if (!toField || !sourceField) {
        console.error(
          `[${PLUGIN_NAME}] ⚠️ ルックアップ時にコピーするフィールドが見つかりませんでした。プラグインの設定を確認してください。`,
          { toField, sourceField }
        );
        continue;
      }

      const { value: sourceValue, dstError } = await convertFieldValueByTargetType({
        condition,
        destinationFieldType: toField.type,
        destinationFieldCode: to,
        sourceField,
      });

      if (sourceValue !== null) {
        toField.value = sourceValue as kintoneAPI.field.InSubtable['value'];
      }
      if (dstError && option?.enqueueSnackbar) {
        option.enqueueSnackbar(dstError, { variant: 'warning' });
      }

      if (option && condition.autoLookup && ['SINGLE_LINE_TEXT', 'NUMBER'].includes(toField.type)) {
        setTimeout(() => {
          const { record } = getCurrentRecord()!;
          const subtable = record[condition.dstSubtableFieldCode] as kintoneAPI.field.Subtable;
          const toField = subtable.value[attachmentProps.rowIndex!]?.value[to];
          //@ts-expect-error
          toField.lookup = true;
          setCurrentRecord({ record });
        }, 200);
      }
    }
  }

  store.set(isAlreadyLookupedAtom(attachmentProps), true);
  !isProd && console.log('✨ ルックアップ適用後のレコード', { attachmentProps, record });
  return record;
};

export const clearLookup = async (params: {
  condition: PluginCondition;
  attachmentProps: AttachmentProps;
}) => {
  const { condition, attachmentProps } = params;
  const { record } = getCurrentRecord()!;

  if (condition.type === 'single') {
    const dstField = record[condition.dstField];
    if (!dstField) {
      throw new Error(t('desktop.error.dstFieldNotFound'));
    }
    clearField(dstField);
    // @ts-expect-error `lookup`プロパティが未定義のため
    dstField.lookup = 'CLEAR';
    // @ts-expect-error dts-genの型情報に`error`プロパティが存在しないため
    dstField.error = null;
    for (const { to } of condition.copies) {
      const field = record[to];
      if (!field) {
        console.error(
          `[${PLUGIN_NAME}] ⚠️ ルックアップ時にコピーするフィールドが見つかりませんでした。プラグインの設定を確認してください。`,
          { field }
        );
        continue;
      }
      clearField(field);

      if (condition.autoLookup) {
        // @ts-expect-error `lookup`プロパティが未定義のため
        record[to].lookup = 'CLEAR';
      }
    }
  } else {
    const { rowIndex } = attachmentProps;
    if (rowIndex === undefined) {
      throw new Error(t('desktop.toast.error.missingRowNumberInSubtableMode'));
    }

    const subtable = getDstSubtable({ condition, record });
    if (!subtable) {
      throw new Error(t('desktop.error.dstSubtableFieldNotFound'));
    }

    const subtableRow = subtable.value[rowIndex];
    if (!subtableRow) {
      throw new Error(t('desktop.error.dstSubtableRowNotFound'));
    }

    const dstField = subtableRow.value[condition.dstInsubtableFieldCode];
    if (!dstField) {
      throw new Error(t('desktop.error.dstFieldNotFound'));
    }

    dstField.value = '';
    // @ts-expect-error `lookup`プロパティが未定義のため
    dstField.lookup = 'CLEAR';
    // @ts-expect-error dts-genの型情報に`error`プロパティが存在しないため
    dstField.error = null;
    for (const { to } of condition.insubtableCopies) {
      const field = subtableRow.value[to];
      if (!field) {
        console.error(
          `[${PLUGIN_NAME}] ⚠️ ルックアップ時にコピーするフィールドが見つかりませんでした。プラグインの設定を確認してください。`,
          { field }
        );
        continue;
      }

      clearField(field);

      if (condition.autoLookup) {
        // @ts-expect-error `lookup`プロパティが未定義のため
        field.lookup = 'CLEAR';
      }
    }
  }

  store.set(isAlreadyLookupedAtom(attachmentProps), false);
  setCurrentRecord({ record });
};

const clearField = (field: kintoneAPI.Field) => {
  switch (field.type) {
    case 'SINGLE_LINE_TEXT':
    case 'MULTI_LINE_TEXT':
    case 'RICH_TEXT':
    case 'DROP_DOWN':
    case 'DATE':
    case 'NUMBER':
    case 'CREATED_TIME':
    case 'UPDATED_TIME':
    case 'TIME':
    case 'DATETIME':
    case 'LINK':
      field.value = '';
      break;
    case 'CREATOR':
    case 'MODIFIER':
      field.value = { code: '', name: '' };
      break;
    case 'CATEGORY':
    case 'CHECK_BOX':
    case 'MULTI_SELECT':
    case 'FILE':
    case 'GROUP_SELECT':
    case 'ORGANIZATION_SELECT':
    case 'USER_SELECT':
    case 'STATUS_ASSIGNEE':
    case 'SUBTABLE':
      field.value = [];
      break;
    case 'RADIO_BUTTON':
    case 'STATUS':
      // WIP: 未実装
      break;
    case 'CALC':
    case 'RECORD_NUMBER':
    case '__ID__':
    case '__REVISION__':
    default:
      break;
  }
};
