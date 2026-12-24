import { getAppId, getHeaderSpace, getSpaceElement } from '@konomi-app/kintone-utilities';
import { mountShadowRoot, type ShadowRootMount } from '@repo/design-system/shadow';
import { manager } from '@/lib/event-manager';
import { PLUGIN_ID } from '@/lib/global';
import { getFieldInfos, isMobileEvent } from '@/lib/kintone';
import { isPluginConditionMet, restorePluginConfig } from '@/lib/plugin';
import { normalizePrefillValue, prefillStorageKey, readPendingPrefill } from '@/lib/scan-plan';
import type { PluginCondition } from '@/schema/plugin-config';
import { InputScanButton } from './components/input-scan-button';
import { SearchScanButton } from './components/search-scan-button';
import { getDesktopShadowStyleSheets } from './shadow-styles';

const activeMounts: ShadowRootMount[] = [];

const unmountAll = (): void => {
  while (activeMounts.length > 0) {
    const mount = activeMounts.pop();
    try {
      mount?.unmount();
    } catch {
      // アンマウント時の例外は後続処理を阻害しないよう無視
    }
  }
};

const getActiveConditions = (mode: PluginCondition['mode']): PluginCondition[] => {
  const { config } = restorePluginConfig();
  return config.conditions.filter(
    (condition) => condition.mode === mode && isPluginConditionMet(condition)
  );
};

/**
 * 入力用ボタンの置き場所。スペースフィールド → モバイルのヘッダーの順に探し、なければ null（右下へ配置）。
 */
const resolveInlineInputContainer = (eventType: string, spaceId: string): HTMLElement | null => {
  const mobile = isMobileEvent(eventType);
  const trimmed = spaceId.trim();
  if (trimmed) {
    try {
      const space = mobile
        ? kintone.mobile.app.record.getSpaceElement(trimmed)
        : getSpaceElement(trimmed);
      if (space) {
        return space;
      }
    } catch {
      // スペースが見つからないときは下の置き場所を使う
    }
  }
  if (mobile) {
    try {
      const header = kintone.mobile.app.getHeaderSpaceElement();
      if (header) {
        return header;
      }
    } catch {
      // ヘッダーが取れないときは右下に置く
    }
  }
  return null;
};

const mountInline = (
  container: HTMLElement,
  key: string,
  node: Parameters<ShadowRootMount['render']>[0]
): void => {
  const shadow = mountShadowRoot({
    container,
    key: `${PLUGIN_ID}-${key}`,
    surface: 'desktop',
    inlineHost: true,
    styleSheets: getDesktopShadowStyleSheets(),
  });
  shadow.host.style.margin = '4px';
  shadow.render(node);
  activeMounts.push(shadow);
};

/**
 * PC の作成・編集画面はヘッダーにボタンを置けないため、1つの Shadow Root 内で画面右下に配置する。
 */
const mountFloatingButtons = (
  conditions: PluginCondition[],
  app: string,
  eventType: string
): void => {
  if (conditions.length === 0) {
    return;
  }
  const shadow = mountShadowRoot({
    container: document.body,
    key: `${PLUGIN_ID}-input-floating`,
    surface: 'desktop',
    styleSheets: getDesktopShadowStyleSheets(),
  });
  shadow.render(
    <div className='fixed right-6 bottom-6 z-(--rb-z-fab) flex flex-col items-end gap-2'>
      {conditions.map((condition) => (
        <InputScanButton key={condition.id} condition={condition} app={app} eventType={eventType} />
      ))}
    </div>
  );
  activeMounts.push(shadow);
};

// 画面を移ったら前の画面のボタンを片付ける
manager.add(
  ['app.record.detail.show', 'mobile.app.record.detail.show', 'app.record.print.show'],
  (event) => {
    unmountAll();
    return event;
  }
);

manager.add(['app.record.index.show', 'mobile.app.record.index.show'], (event) => {
  unmountAll();
  const conditions = getActiveConditions('search');
  if (conditions.length === 0) {
    return event;
  }
  const mobile = isMobileEvent(event.type);
  const header = mobile ? kintone.mobile.app.getHeaderSpaceElement() : getHeaderSpace(event.type);
  const app = String(event.appId ?? getAppId() ?? '');
  if (!header || !app) {
    return event;
  }
  for (const condition of conditions) {
    mountInline(
      header,
      `search-${condition.id}`,
      <SearchScanButton condition={condition} app={app} mobile={mobile} />
    );
  }
  return event;
});

manager.add(
  [
    'app.record.create.show',
    'app.record.edit.show',
    'mobile.app.record.create.show',
    'mobile.app.record.edit.show',
  ],
  async (event) => {
    unmountAll();
    const app = String(event.appId ?? getAppId() ?? '');

    // 一覧の読み取りで見つからなかった値を、作成画面に入れておく
    if (event.type.endsWith('.create.show') && app) {
      const key = prefillStorageKey(PLUGIN_ID);
      let raw: string | null = null;
      try {
        raw = sessionStorage.getItem(key);
        sessionStorage.removeItem(key);
      } catch {
        raw = null;
      }
      const prefill = readPendingPrefill({ raw, appId: app, now: Date.now() });
      const usable = prefill
        ? getActiveConditions('search').some((c) => c.searchFieldCode === prefill.fieldCode)
        : false;
      const field = prefill ? event.record[prefill.fieldCode] : undefined;
      if (prefill && usable && field) {
        let fieldType: string = field.type;
        let isLookup = false;
        try {
          const infos = await getFieldInfos(app);
          const info = infos[prefill.fieldCode];
          if (info) {
            fieldType = info.type;
            isLookup = info.lookup === true;
          }
        } catch {
          // フィールド情報が取れない場合はレコードの型情報で検証する
        }
        const normalized = normalizePrefillValue(fieldType, prefill.value);
        if (normalized !== null) {
          field.value = normalized;
          if (isLookup) {
            (field as { lookup?: boolean }).lookup = true;
          }
        }
      }
    }

    const conditions = getActiveConditions('input');
    if (app) {
      const floatingConditions: PluginCondition[] = [];
      for (const condition of conditions) {
        const container = resolveInlineInputContainer(event.type, condition.spaceId);
        if (container) {
          mountInline(
            container,
            `input-${condition.id}`,
            <InputScanButton condition={condition} app={app} eventType={event.type} />
          );
        } else {
          floatingConditions.push(condition);
        }
      }
      mountFloatingButtons(floatingConditions, app, event.type);
    }
    return event;
  }
);
