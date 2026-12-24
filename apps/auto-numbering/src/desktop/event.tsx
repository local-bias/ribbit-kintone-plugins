import { getAppId, getHeaderSpace } from '@konomi-app/kintone-utilities';
import { mountShadowRoot, type ShadowRootMount } from '@repo/design-system/shadow';
import { manager } from '@/lib/event-manager';
import { PLUGIN_ID } from '@/lib/global';
import { t } from '@/lib/i18n';
import { assignNumber, resolveBaseDate } from '@/lib/kintone';
import { isPluginConditionMet, restorePluginConfig, toNumberingRule } from '@/lib/plugin';
import type { PluginCondition } from '@/schema/plugin-config';
import { BulkNumberButton } from './components/bulk-number-button';
import { getDesktopShadowStyleSheets } from './shadow-styles';

type RecordLike = Record<string, { value?: unknown; disabled?: boolean } | undefined>;

const activeMounts: ShadowRootMount[] = [];

const unmountAll = (): void => {
  while (activeMounts.length > 0) {
    try {
      activeMounts.pop()?.unmount();
    } catch {
      // アンマウント時の例外は後続処理を阻害しないよう無視
    }
  }
};

const getActiveConditions = (): PluginCondition[] =>
  restorePluginConfig().config.conditions.filter(isPluginConditionMet);

// 画面を移ったら一覧の一括採番ボタンを片付ける
manager.add(
  ['app.record.detail.show', 'mobile.app.record.detail.show', 'app.record.print.show'],
  (event) => {
    unmountAll();
    return event;
  }
);

// 作成・編集画面: 番号のフィールドを編集できないようにする。
// 作成画面では、レコードの再利用やロック設定時にコピーされた番号を消す（保存後に新しい番号を付けるため）。
manager.add(
  [
    'app.record.create.show',
    'app.record.edit.show',
    'mobile.app.record.create.show',
    'mobile.app.record.edit.show',
  ],
  (event) => {
    unmountAll();
    const record = event.record as RecordLike;
    const isCreate = event.type.endsWith('.create.show');
    const isReuse = Boolean((event as { reuse?: boolean }).reuse);
    for (const condition of getActiveConditions()) {
      const field = record[condition.fieldCode];
      if (!field) {
        continue;
      }
      if (isCreate && (condition.lockField || isReuse)) {
        field.value = '';
      }
      if (condition.lockField) {
        field.disabled = true;
      }
    }
    return event;
  }
);

// 一覧のインライン編集でもロック設定を反映する
manager.add(['app.record.index.edit.show'], (event) => {
  const record = event.record as RecordLike;
  for (const condition of getActiveConditions()) {
    const field = record[condition.fieldCode];
    if (field && condition.lockField) {
      field.disabled = true;
    }
  }
  return event;
});

// 保存の直後に番号を付ける。kintone は Promise が終わるまで詳細画面へ移らないため、
// 詳細画面には付けた番号が表示される。
manager.add(
  [
    'app.record.create.submit.success',
    'app.record.edit.submit.success',
    'mobile.app.record.create.submit.success',
    'mobile.app.record.edit.submit.success',
  ],
  async (event) => {
    const record = event.record as RecordLike;
    const app = String(event.appId ?? getAppId() ?? '');
    const recordId = String(event.recordId ?? record.$id?.value ?? '');
    if (!app || !recordId) {
      return event;
    }
    const isEdit = event.type.includes('.edit.');
    const processedFields = new Set<string>();
    const failures: string[] = [];
    for (const condition of getActiveConditions()) {
      if (processedFields.has(condition.fieldCode)) {
        continue;
      }
      const field = record[condition.fieldCode];
      if (!field || String(field.value ?? '') !== '') {
        // 既に番号があるレコード（編集）は付け直さない
        continue;
      }
      processedFields.add(condition.fieldCode);
      try {
        await assignNumber({
          app,
          recordId,
          fieldCode: condition.fieldCode,
          rule: toNumberingRule(condition),
          date: resolveBaseDate(record, condition.baseDateFieldCode, new Date()),
          isEdit,
        });
      } catch (error) {
        console.error('[auto-numbering] 採番に失敗しました', error);
        failures.push(condition.fieldCode);
      }
    }
    if (failures.length > 0) {
      window.alert(t('desktop.error.assignWithFields', failures.join(', ')));
    }
    return event;
  }
);

manager.add(['app.record.index.show'], (event) => {
  unmountAll();
  const conditions = getActiveConditions().filter((condition) => condition.showBulkButton);
  const header = getHeaderSpace(event.type);
  const app = String(event.appId ?? getAppId() ?? '');
  if (conditions.length === 0 || !header || !app) {
    return event;
  }
  const needsSuffix = conditions.length > 1;
  for (const condition of conditions) {
    const mount = mountShadowRoot({
      container: header,
      key: `${PLUGIN_ID}-bulk-number-${condition.id}`,
      surface: 'desktop',
      inlineHost: true,
      styleSheets: getDesktopShadowStyleSheets(),
    });
    mount.host.style.marginLeft = '8px';
    mount.render(
      <BulkNumberButton
        condition={condition}
        app={app}
        labelSuffix={needsSuffix ? condition.memo.trim() || condition.fieldCode : undefined}
      />
    );
    activeMounts.push(mount);
  }
  return event;
});
