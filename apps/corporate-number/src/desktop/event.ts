import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { toast } from '@repo/ui/web-components';
import { manager } from '@/lib/event-manager';
import type { KintoneRecordLike } from '@/lib/nta';
import { isPluginConditionMet, restorePluginConfig } from '@/lib/plugin';
import { mountLookupButton } from './button';
import {
  consumeSuppressedChange,
  markLastTouchedField,
  prepareLookupOnRecordSync,
  runAsyncLookupAndApply,
} from './lookup-action';

const { config } = restorePluginConfig();
const activeConditions = config.conditions.filter(isPluginConditionMet);

if (activeConditions.length > 0) {
  // レコード作成・編集画面表示時に手動取得ボタンを配置
  const buttonConditions = activeConditions.filter(
    (condition) => condition.triggerOnButton && Boolean(condition.buttonSpaceId)
  );

  if (buttonConditions.length > 0) {
    manager.add(['app.record.create.show', 'app.record.edit.show'], (event) => {
      for (const condition of buttonConditions) {
        mountLookupButton({
          common: config.common,
          condition,
          allConditions: activeConditions,
        });
      }
      return event;
    });
  }

  // 入力フィールドごとの値変更イベントを登録
  for (const condition of activeConditions) {
    const fieldCodes = Array.from(
      new Set(
        [condition.corporateNumberFieldCode, condition.invoiceNumberFieldCode].filter(Boolean)
      )
    );

    for (const fieldCode of fieldCodes) {
      const changeEvents: kintoneAPI.js.EventType[] = [
        `app.record.create.change.${fieldCode}` as kintoneAPI.js.EventType,
        `app.record.edit.change.${fieldCode}` as kintoneAPI.js.EventType,
      ];
      manager.addChangeEvents(changeEvents, (event) => {
        const record = (event.record ?? {}) as KintoneRecordLike;
        const field = record[fieldCode];
        const rawValue = typeof field?.value === 'string' ? field.value : '';

        // 手動ボタン押下時の優先対象判定のために最終操作フィールドを記録
        markLastTouchedField(condition.id, fieldCode);

        if (!condition.triggerOnChange) {
          return event;
        }

        // プラグイン自身の setCurrentRecord 書き込みによる再発火は条件単位で無視する
        if (consumeSuppressedChange(condition.id, fieldCode, rawValue)) {
          return event;
        }

        // ハンドラ内では kintone.app.record.get/set を呼ばず、event.record に対して同期前処理のみ行う
        const prep = prepareLookupOnRecordSync({
          record,
          condition,
          allConditions: activeConditions,
          triggerFieldCode: fieldCode,
          rawValue,
          source: 'change',
        });

        // 非同期の API 照会は必ずイベントハンドラ終了後（setTimeout 0）に起動する
        if (prep.shouldFetch) {
          const parsed = prep.parsed;
          setTimeout(() => {
            void runAsyncLookupAndApply({
              common: config.common,
              condition,
              allConditions: activeConditions,
              triggerFieldCode: fieldCode,
              rawValue,
              parsed,
            }).catch((error) => {
              const message = error instanceof Error ? error.message : String(error);
              toast.error(`国税庁 Web-API 照会処理で予期しないエラーが発生しました: ${message}`);
            });
          }, 0);
        }

        return event;
      });
    }
  }
}
