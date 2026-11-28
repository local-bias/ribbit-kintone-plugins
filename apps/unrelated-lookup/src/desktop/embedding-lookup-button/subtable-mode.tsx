import { css } from '@emotion/css';
import {
  getMetaSubtableFields_UNSTABLE,
  isMobile,
  type kintoneAPI,
} from '@konomi-app/kintone-utilities';
import { ComponentManager } from '@repo/kintone-react';
import { isProd, PLUGIN_ID } from '@/lib/global';
import type { PluginCondition } from '@/schema/plugin-config';
import App from './app';

export const embeddingSubtableMode = (params: {
  condition: PluginCondition;
  record: kintoneAPI.RecordData;
}) => {
  const { condition, record } = params;

  const subtable = record[condition.dstSubtableFieldCode];
  if (!subtable || subtable.type !== 'SUBTABLE') {
    !isProd && console.error('サブテーブルフィールドが見つかりません');
    return;
  }

  for (const { value } of subtable.value) {
    // 対象フィールドは入力可
    if (value[condition.dstInsubtableFieldCode]) {
      //@ts-expect-error @kintone/dts-genに`disabled`がないため
      value[condition.dstInsubtableFieldCode].disabled = false;
    }

    // コピーするフィールドは、プラグイン設定に従って入力可/不可を切り替える
    for (const { to, disabled } of condition.insubtableCopies) {
      if (value[to]) {
        //@ts-expect-error @kintone/dts-genに`disabled`がないため
        value[to].disabled = disabled;
      }
    }
  }

  const subtableFields = getMetaSubtableFields_UNSTABLE(condition.dstSubtableFieldCode) ?? [];
  const fieldId =
    subtableFields.find((field) => field?.var === condition.dstInsubtableFieldCode)?.id ?? '';

  const selector = isMobile() ? `.value-${fieldId}` : `.value-${fieldId} > div:first-of-type`;
  const wrapperElements = Array.from(document.querySelectorAll<HTMLDivElement>(selector));

  const componentManager = ComponentManager.getInstance();

  const createId = (i: number) => `${PLUGIN_ID}-${condition.id}-${i}`;

  wrapperElements.forEach((wapperElement, i) => {
    wapperElement.classList.remove('disabled-cybozu');
    wapperElement.classList.add(css`
      display: ${isMobile() ? 'grid' : 'flex'};
      position: relative;
      gap: ${isMobile() ? '4px' : '0'};

      /** 標準機能のルックアップボタンを非表示 */
      .input-lookup-gaia,
      .input-clear-gaia {
        display: none;
      }
    `);

    componentManager.renderComponent({
      id: createId(i),
      component: <App conditionId={condition.id} rowIndex={i} />,
      parentElement: wapperElement,
      onRootElementReady: (element) => {
        element.classList.add(css`
          display: flex;
        `);
      },
    });
  });

  let rowIndex = wrapperElements.length;
  while (componentManager.hasComponent(createId(rowIndex))) {
    componentManager.destroyComponent(createId(rowIndex));
    rowIndex++;
  }
};
