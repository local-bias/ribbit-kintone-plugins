import { getMetaSubtableFields_UNSTABLE } from '@konomi-app/kintone-utilities';
import { manager } from '@/lib/event-manager';
import { PLUGIN_ID } from '@/lib/global';
import { isPluginConditionMet, restorePluginConfig } from '@/lib/plugin';
import {
  buildSubtableWidthCss,
  SUBTABLE_WIDTH_SCOPE_ATTR,
  type SubtableColumnStyleRule,
} from '@/lib/subtable-style';

const STYLE_ELEMENT_ID = `ribbit-subtable-width-style-${PLUGIN_ID}`;

const clearStyle = (): void => {
  document.getElementById(STYLE_ELEMENT_ID)?.remove();
  document.body?.removeAttribute(SUBTABLE_WIDTH_SCOPE_ATTR);
};

const applyStyle = (cssText: string): void => {
  if (!cssText) {
    clearStyle();
    return;
  }

  const existing = document.getElementById(STYLE_ELEMENT_ID);
  const styleElement =
    existing instanceof HTMLStyleElement ? existing : document.createElement('style');
  styleElement.id = STYLE_ELEMENT_ID;
  styleElement.textContent = cssText;
  if (!styleElement.parentNode) {
    document.head.appendChild(styleElement);
  }
  document.body?.setAttribute(SUBTABLE_WIDTH_SCOPE_ATTR, 'true');
};

manager.add(
  ['app.record.detail.show', 'app.record.edit.show', 'app.record.create.show'],
  (event) => {
    clearStyle();
    return event;
  }
);

manager.add(['app.record.index.show'], (event) => {
  const { config } = restorePluginConfig();
  const activeConditions = config.conditions.filter(isPluginConditionMet);

  const rules: SubtableColumnStyleRule[] = [];

  for (const { targetSubtableCode, fields } of activeConditions) {
    const subTableFields = getMetaSubtableFields_UNSTABLE(targetSubtableCode);
    if (!subTableFields) {
      continue;
    }

    for (const field of fields) {
      if (!field.code) {
        continue;
      }
      for (const subTableField of subTableFields) {
        if (subTableField.var !== field.code) {
          continue;
        }
        rules.push({
          fieldId: String(subTableField.id),
          width: field.width,
        });
      }
    }
  }

  applyStyle(buildSubtableWidthCss(rules));
  return event;
});
