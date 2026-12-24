import { getAppId, type kintoneAPI } from '@konomi-app/kintone-utilities';
import { mountShadowRoot, type ShadowRootMount } from '@repo/design-system/shadow';
import {
  allowedChildValues,
  collectInvalidated,
  findInvalidChildren,
  isChildValueAllowed,
} from '@/lib/cascade';
import { manager } from '@/lib/event-manager';
import { PLUGIN_ID } from '@/lib/global';
import { t } from '@/lib/i18n';
import {
  type FieldMeta,
  getLoadedFieldMeta,
  getSpaceElement,
  isMobileEvent,
  loadFieldMeta,
  type RecordLike,
  readRecord,
  setFieldShown,
  toValueMap,
  writeRecord,
} from '@/lib/kintone';
import { isPluginConditionMet, restorePluginConfig } from '@/lib/plugin';
import type { PluginCondition } from '@/schema/plugin-config';
import { ChildSelect } from './components/child-select';
import { getDesktopShadowStyleSheets } from './shadow-styles';

const conditions: PluginCondition[] =
  restorePluginConfig().config.conditions.filter(isPluginConditionMet);

/** 連動に関わるフィールド（大分類・小分類のどちらか） */
const linkedCodes = [...new Set(conditions.flatMap((c) => [c.parentFieldCode, c.childFieldCode]))];

const optionsOfFrom =
  (meta: Record<string, FieldMeta>) =>
  (code: string): string[] =>
    meta[code]?.options ?? [];
const labelOfFrom = (meta: Record<string, FieldMeta>, code: string): string =>
  meta[code]?.label ?? code;

const formatNotAllowedError = (
  meta: Record<string, FieldMeta>,
  condition: PluginCondition,
  parentValue: string
): string => {
  const parentLabel = labelOfFrom(meta, condition.parentFieldCode);
  return parentValue === ''
    ? t('desktop.error.parentEmpty', parentLabel)
    : t('desktop.error.notAllowed', parentLabel, parentValue);
};

/** 同一小分類に複数条件がある場合、全条件が許可する選択肢の積集合を返す */
const resolveAllowedOptionsForChild = (
  childFieldCode: string,
  values: Record<string, string>,
  meta: Record<string, FieldMeta>
): { options: string[]; waitingParentCode: string | null } => {
  const childConditions = conditions.filter((c) => c.childFieldCode === childFieldCode);
  const baseOptions = meta[childFieldCode]?.options ?? [];
  let allowed = baseOptions;
  let waitingParentCode: string | null = null;

  for (const condition of childConditions) {
    const parentValue = values[condition.parentFieldCode] ?? '';
    if (parentValue === '' && condition.whenParentEmpty === 'none' && waitingParentCode === null) {
      waitingParentCode = condition.parentFieldCode;
    }
    const perCondition = allowedChildValues({
      parentValue,
      mappings: condition.mappings,
      whenParentEmpty: condition.whenParentEmpty,
      childOptions: baseOptions,
    });
    const perSet = new Set(perCondition);
    allowed = allowed.filter((option) => perSet.has(option));
  }

  return { options: allowed, waitingParentCode };
};

/** スペースに出している代わりのドロップダウン（childFieldCode 単位で 1 つ） */
const mounts = new Map<string, { mount: ShadowRootMount; condition: PluginCondition }>();
/** 保存エラー等で一時的に元フィールドを再表示した子フィールド */
const temporarilyShownFields = new Set<string>();
let currentMobile = false;
let currentApp = '';
let mountEpoch = 0;

const unmountAll = (): void => {
  mountEpoch += 1;
  for (const { mount } of mounts.values()) {
    try {
      mount.unmount();
    } catch {
      // アンマウント時の例外は後続処理を阻害しないよう無視
    }
  }
  mounts.clear();
  temporarilyShownFields.clear();
};

const restoreHiddenIfResolved = (
  mobile: boolean,
  childFieldCode: string,
  hasError: boolean
): void => {
  if (!hasError && temporarilyShownFields.has(childFieldCode) && mounts.has(childFieldCode)) {
    setFieldShown(mobile, childFieldCode, false);
    temporarilyShownFields.delete(childFieldCode);
  }
};

/** 代わりのドロップダウンを今の値・活性状態・エラーで描き直す */
const renderAll = (record: RecordLike, meta: Record<string, FieldMeta>): void => {
  const values = toValueMap(record, linkedCodes);
  for (const [childFieldCode, { mount, condition }] of mounts.entries()) {
    const { options, waitingParentCode } = resolveAllowedOptionsForChild(
      childFieldCode,
      values,
      meta
    );
    const field = record[childFieldCode];
    const error = typeof field?.error === 'string' && field.error !== '' ? field.error : undefined;
    mount.render(
      <ChildSelect
        label={labelOfFrom(meta, childFieldCode)}
        parentLabel={labelOfFrom(meta, waitingParentCode ?? condition.parentFieldCode)}
        value={values[childFieldCode] ?? ''}
        options={options}
        waitingForParent={waitingParentCode !== null}
        disabled={field?.disabled === true}
        error={error}
        onChange={(value) => handleSelect(childFieldCode, value)}
      />
    );
  }
};

/**
 * 代わりのドロップダウンで値を選んだとき。レコードに値を入れ、選べなくなった下の階層を空にする。
 */
const handleSelect = (childFieldCode: string, value: string): void => {
  const meta = getLoadedFieldMeta(currentApp);
  if (!meta) {
    return;
  }
  const record = readRecord(currentMobile);
  if (!record) {
    return;
  }
  const childField = record[childFieldCode];
  if (!childField || childField.disabled === true) {
    return;
  }
  const optionsOf = optionsOfFrom(meta);
  const values = { ...toValueMap(record, linkedCodes), [childFieldCode]: value };
  const cleared = collectInvalidated({
    changedFieldCode: childFieldCode,
    values,
    conditions,
    optionsOf,
    isDisabled: (code) => record[code]?.disabled === true,
  });

  childField.value = value;
  childField.error = null;
  restoreHiddenIfResolved(currentMobile, childFieldCode, false);

  for (const code of cleared) {
    const field = record[code];
    if (field) {
      field.value = '';
      field.error = null;
      restoreHiddenIfResolved(currentMobile, code, false);
    }
    values[code] = '';
  }

  writeRecord(currentMobile, record);
  const refreshed = readRecord(currentMobile) ?? record;
  renderAll(refreshed, meta);
};

const SHOW_EVENTS: kintoneAPI.js.EventType[] = [
  'app.record.create.show',
  'app.record.edit.show',
  'mobile.app.record.create.show',
  'mobile.app.record.edit.show',
];

if (conditions.length > 0) {
  manager.add(SHOW_EVENTS, async (event) => {
    unmountAll();
    const epoch = mountEpoch;
    const mobile = isMobileEvent(event.type);
    const app = String(event.appId ?? getAppId() ?? '');
    currentMobile = mobile;
    currentApp = app;
    if (!app) {
      return event;
    }

    let meta: Record<string, FieldMeta>;
    try {
      meta = await loadFieldMeta(app);
    } catch (error) {
      console.error('[cascading-dropdown] フィールド情報を取得できませんでした', error);
      return event;
    }
    if (epoch !== mountEpoch) {
      return event;
    }

    const record = event.record as RecordLike;
    const usedSpaceIds = new Set<string>();
    for (const condition of conditions) {
      const spaceId = condition.spaceId.trim();
      if (!spaceId || mounts.has(condition.childFieldCode) || usedSpaceIds.has(spaceId)) {
        continue;
      }
      if (!(condition.childFieldCode in record)) {
        continue;
      }
      const space = getSpaceElement(mobile, spaceId);
      if (!space) {
        continue;
      }
      setFieldShown(mobile, condition.childFieldCode, false);
      const mount = mountShadowRoot({
        container: space,
        key: `${PLUGIN_ID}-child-${condition.childFieldCode}`,
        surface: 'desktop',
        styleSheets: getDesktopShadowStyleSheets(),
      });
      mounts.set(condition.childFieldCode, { mount, condition });
      usedSpaceIds.add(spaceId);
    }
    renderAll(record, meta);
    return event;
  });

  manager.add(
    [
      'app.record.detail.show',
      'mobile.app.record.detail.show',
      'app.record.index.show',
      'mobile.app.record.index.show',
    ],
    (event) => {
      unmountAll();
      return event;
    }
  );

  // 大分類（や中分類）が変わったら、選べなくなった下の階層を空にする。
  // 小分類が変わったら、選べる値かを確かめる（元のドロップダウンを使う場合の案内）。
  const changeEvents = linkedCodes.flatMap((code) =>
    [
      `app.record.create.change.${code}`,
      `app.record.edit.change.${code}`,
      `mobile.app.record.create.change.${code}`,
      `mobile.app.record.edit.change.${code}`,
    ].map((type) => type as kintoneAPI.js.EventType)
  );
  manager.add(changeEvents, (event) => {
    const app = String(event.appId ?? getAppId() ?? currentApp);
    const meta = getLoadedFieldMeta(app);
    if (!meta) {
      return event;
    }
    const mobile = isMobileEvent(event.type);
    const changedFieldCode = event.type.slice(event.type.lastIndexOf('.change.') + 8);
    const record = event.record as RecordLike;
    const values = toValueMap(record, linkedCodes);
    const optionsOf = optionsOfFrom(meta);

    const childConditions = conditions.filter((c) => c.childFieldCode === changedFieldCode);
    if (childConditions.length > 0) {
      const field = record[changedFieldCode];
      if (field) {
        const violated = childConditions.find(
          (condition) =>
            !isChildValueAllowed({
              parentValue: values[condition.parentFieldCode] ?? '',
              childValue: values[changedFieldCode] ?? '',
              mappings: condition.mappings,
              whenParentEmpty: condition.whenParentEmpty,
              childOptions: optionsOf(changedFieldCode),
            })
        );
        field.error = violated
          ? formatNotAllowedError(meta, violated, values[violated.parentFieldCode] ?? '')
          : null;
        restoreHiddenIfResolved(mobile, changedFieldCode, Boolean(violated));
      }
    }

    const cleared = collectInvalidated({
      changedFieldCode,
      values,
      conditions,
      optionsOf,
      isDisabled: (code) => record[code]?.disabled === true,
    });
    for (const code of cleared) {
      const field = record[code];
      if (field) {
        field.value = '';
        field.error = null;
        restoreHiddenIfResolved(mobile, code, false);
      }
      values[code] = '';
    }

    // 親の変更により正当化された子フィールドのエラーと一時表示を解消する
    const recheckChildCodes = new Set<string>([
      ...conditions
        .filter((c) => c.parentFieldCode === changedFieldCode)
        .map((c) => c.childFieldCode),
      ...temporarilyShownFields,
    ]);
    for (const childCode of recheckChildCodes) {
      const field = record[childCode];
      if (!field) {
        continue;
      }
      const childConds = conditions.filter((c) => c.childFieldCode === childCode);
      const stillInvalid = childConds.some(
        (condition) =>
          !isChildValueAllowed({
            parentValue: values[condition.parentFieldCode] ?? '',
            childValue: values[childCode] ?? '',
            mappings: condition.mappings,
            whenParentEmpty: condition.whenParentEmpty,
            childOptions: optionsOf(childCode),
          })
      );
      if (!stillInvalid) {
        field.error = null;
        restoreHiddenIfResolved(mobile, childCode, false);
      }
    }

    renderAll(record, meta);
    return event;
  });

  // 選べない組み合わせのままでは保存させない
  manager.add(
    [
      'app.record.create.submit',
      'app.record.edit.submit',
      'mobile.app.record.create.submit',
      'mobile.app.record.edit.submit',
    ],
    (event) => {
      const app = String(event.appId ?? getAppId() ?? currentApp);
      const meta = getLoadedFieldMeta(app);
      if (!meta) {
        return event;
      }
      const mobile = isMobileEvent(event.type);
      const record = event.record as RecordLike;
      const values = toValueMap(record, linkedCodes);
      const violations = findInvalidChildren({
        values,
        conditions,
        optionsOf: optionsOfFrom(meta),
      });
      if (violations.length === 0) {
        return event;
      }
      for (const { childFieldCode, condition } of violations) {
        const field = record[childFieldCode];
        if (field) {
          field.error = formatNotAllowedError(
            meta,
            condition,
            values[condition.parentFieldCode] ?? ''
          );
        }
        if (mounts.has(childFieldCode)) {
          setFieldShown(mobile, childFieldCode, true);
          temporarilyShownFields.add(childFieldCode);
        }
      }
      renderAll(record, meta);
      event.error = t('desktop.error.submit');
      return event;
    }
  );
}
