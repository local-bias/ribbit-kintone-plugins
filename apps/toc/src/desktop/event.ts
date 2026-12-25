import { css } from '@emotion/css';
import {
  getAppId,
  getFormFields,
  getFormLayout,
  getSpaceElement,
  type kintoneAPI,
} from '@konomi-app/kintone-utilities';
import { sanitizeColor } from '@/lib/color';
import { manager } from '@/lib/event-manager';
import { GUEST_SPACE_ID, isDev } from '@/lib/global';
import {
  buildAutoTocHeadingSpecs,
  buildFormLayoutCatalog,
  buildManualTocHeadingSpecs,
  type FormLayoutCatalog,
  needsFormMetadata,
} from '@/lib/layout';
import { store } from '@/lib/store';
import { embeddingSidebarRight } from './embedding-sidebar-right';
import { embeddingStickyLeft } from './embedding-sticky-left';
import { startHeadingObserver, stopHeadingObserver } from './heading-observer';
import { pluginConfigAtom, tocHeadingsAtom, visibleHeadingIdsAtom } from './state';
import { resolveTocHeadings } from './target-resolver';
import { startVisibilityObserver, stopVisibilityObserver } from './visibility-observer';

const RENDERED_HEADING_ATTR = 'data-ribbit-toc-rendered-heading';

const renderedHeadingClassName = css`
  font-size: 20px;
  font-weight: 600;
  margin: 32px 0 0;
  border-left-width: 4px;
  border-left-style: solid;
  padding-left: 16px;
`;

/** 非同期イベント実行の競合を防ぐための実行世代カウンタ */
let currentRunId = 0;

async function loadFormCatalog(params: {
  needsLayout: boolean;
  needsFields: boolean;
}): Promise<FormLayoutCatalog | null> {
  if (!params.needsLayout) {
    return null;
  }

  const app = getAppId();
  if (!app) {
    return null;
  }

  try {
    const [layoutResponse, fieldsResponse] = await Promise.all([
      getFormLayout({ app, guestSpaceId: GUEST_SPACE_ID }),
      params.needsFields
        ? getFormFields({ app, guestSpaceId: GUEST_SPACE_ID })
        : Promise.resolve<{ properties?: kintoneAPI.FieldProperties }>({ properties: undefined }),
    ]);

    return buildFormLayoutCatalog(layoutResponse.layout, fieldsResponse.properties);
  } catch (error) {
    console.warn('[toc] フォームレイアウト情報の取得に失敗しました', error);
    return null;
  }
}

function renderSpaceHeading(spaceElement: HTMLElement, label: string, color: string): void {
  const existing = spaceElement.querySelector<HTMLHeadingElement>(
    `[${RENDERED_HEADING_ATTR}="true"]`
  );
  const headingEl = existing ?? document.createElement('h2');
  headingEl.setAttribute(RENDERED_HEADING_ATTR, 'true');
  headingEl.className = renderedHeadingClassName;
  headingEl.style.borderLeftColor = sanitizeColor(color);
  headingEl.textContent = label;

  if (!existing) {
    spaceElement.replaceChildren(headingEl);
  }
}

manager.add(
  ['app.record.detail.show', 'app.record.create.show', 'app.record.edit.show'],
  async (event) => {
    const runId = ++currentRunId;
    stopVisibilityObserver();
    stopHeadingObserver();

    const config = store.get(pluginConfigAtom);
    const { common, conditions } = config;

    const metaNeeds = needsFormMetadata(config);
    const catalog = await loadFormCatalog(metaNeeds);

    // 待機中に別のイベントが開始された場合は古い結果を破棄
    if (runId !== currentRunId) {
      return event;
    }

    const specs =
      common.mode === 'auto'
        ? catalog
          ? buildAutoTocHeadingSpecs(catalog, common.autoTargets, common.autoDefaultColor)
          : []
        : buildManualTocHeadingSpecs(conditions, catalog);

    if (!specs.length) {
      store.set(tocHeadingsAtom, []);
      store.set(visibleHeadingIdsAtom, null);
      return event;
    }

    // 手動モードで「見出しを描画する」が有効なスペースへ安全に見出し要素を描画
    for (const spec of specs) {
      if (spec.targetType !== 'space' || !spec.renderHeading) {
        continue;
      }
      const spaceElement = getSpaceElement(spec.targetKey);
      if (!spaceElement) {
        isDev && console.log('[toc] スペースが見つかりませんでした:', spec.targetKey);
        continue;
      }
      renderSpaceHeading(spaceElement, spec.label, spec.color);
    }

    const resolvedHeadings = resolveTocHeadings(specs, catalog);
    if (!resolvedHeadings.length) {
      store.set(tocHeadingsAtom, []);
      store.set(visibleHeadingIdsAtom, null);
      return event;
    }

    store.set(tocHeadingsAtom, resolvedHeadings);

    if (isDev || common.type === 'sticky-left') {
      embeddingStickyLeft();
    }
    if (isDev || common.type === 'sidebar-right') {
      embeddingSidebarRight();
    }

    // 非表示要素の追従と、現在表示中の見出しハイライトを連動させる
    startVisibilityObserver(resolvedHeadings, common.hideHiddenTargets, (visibleIds) => {
      if (runId !== currentRunId) {
        return;
      }
      store.set(visibleHeadingIdsAtom, visibleIds);
      const visibleHeadings = resolvedHeadings.filter((h) => visibleIds.has(h.id));
      startHeadingObserver(visibleHeadings);
    });

    return event;
  }
);
