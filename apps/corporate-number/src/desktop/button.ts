import { getCurrentRecord, getSpaceElement } from '@konomi-app/kintone-utilities';
import type { KintoneRecordLike } from '@/lib/nta';
import type { PluginCommonConfig, PluginCondition } from '@/schema/plugin-config';
import { executeLookupFromButton, resolveButtonTriggerField } from './lookup-action';

const BUTTON_ATTR = 'data-corporate-number-condition-id';

/**
 * 指定されたスペース要素に手動取得ボタンを配置する。
 */
export function mountLookupButton(params: {
  common: PluginCommonConfig;
  condition: PluginCondition;
  allConditions: readonly PluginCondition[];
}): void {
  const { common, condition, allConditions } = params;
  if (!condition.triggerOnButton || !condition.buttonSpaceId) {
    return;
  }

  const spaceEl = getSpaceElement(condition.buttonSpaceId);
  if (!spaceEl) {
    return;
  }

  // セレクタインジェクション / DOMException を防ぐため属性値の完全一致で既存ボタンを探索・除去する
  const existing = Array.from(spaceEl.querySelectorAll('button')).find(
    (el) => el.getAttribute(BUTTON_ATTR) === condition.id
  );
  if (existing) {
    existing.remove();
  }

  const label = condition.buttonLabel.trim() || '国税庁APIから取得';

  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute(BUTTON_ATTR, condition.id);
  button.textContent = label;
  button.className =
    'rad:inline-flex rad:items-center rad:justify-center rad:gap-1.5 rad:px-4 rad:py-2 rad:text-sm rad:font-medium rad:rounded rad:border rad:border-sky-600 rad:bg-sky-600 rad:text-white rad:cursor-pointer rad:transition-colors hover:rad:bg-sky-700 disabled:rad:opacity-50 disabled:rad:cursor-not-allowed rad:mt-5';

  button.addEventListener('click', async () => {
    if (button.disabled) {
      return;
    }
    const { record } = getCurrentRecord();
    const target = resolveButtonTriggerField(condition, record as KintoneRecordLike);
    if (!target) {
      return;
    }
    button.disabled = true;
    button.textContent = '取得中...';
    try {
      await executeLookupFromButton({
        common,
        condition,
        allConditions,
        triggerFieldCode: target.fieldCode,
        rawValue: target.rawValue,
      });
    } finally {
      button.disabled = false;
      button.textContent = label;
    }
  });

  spaceEl.appendChild(button);
}
