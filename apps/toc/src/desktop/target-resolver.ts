import { getMetaFieldId_UNSTABLE, getSpaceElement } from '@konomi-app/kintone-utilities';
import type { FormLayoutCatalog, TocHeadingSpec } from '@/lib/layout';

/** DOM要素の解決が完了した見出し情報 */
export type ResolvedTocHeading = TocHeadingSpec & {
  /** スクロール・監視対象となるDOM要素 */
  element: HTMLElement;
  /** 所属する親グループのDOM要素（グループ外または未解決時はnull） */
  parentGroupElement: HTMLElement | null;
};

const RECORD_ROOT_SELECTOR = '#record-gaia';

const escapeCssIdent = (value: string): string => {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(value);
  }
  return value.replace(/[^a-zA-Z0-9_-]/g, '\\$&');
};

const normalizeText = (text: string | null | undefined): string =>
  text?.replace(/\s+/g, ' ').trim() ?? '';

const getRecordRoot = (root: Document | HTMLElement): HTMLElement | Document => {
  return root.querySelector<HTMLElement>(RECORD_ROOT_SELECTOR) ?? root;
};

/**
 * 要素リストから同一参照および先祖要素に含まれる子孫要素を除外し、
 * 1 フィールド = 1 要素のドキュメント順配列へ正規化します
 */
const normalizeTopLevelElements = (elements: Iterable<HTMLElement>): HTMLElement[] => {
  const unique: HTMLElement[] = [];
  const seen = new Set<HTMLElement>();
  for (const el of elements) {
    if (!seen.has(el)) {
      seen.add(el);
      unique.push(el);
    }
  }

  return unique.filter(
    (candidate) => !unique.some((other) => other !== candidate && other.contains(candidate))
  );
};

/**
 * 画面上のグループフィールドDOM要素をレイアウト順に取得します
 */
export const getGroupElements = (root: Document | HTMLElement = document): HTMLElement[] => {
  const scope = getRecordRoot(root);
  const candidates = scope.querySelectorAll<HTMLElement>(
    '.control-group-field-gaia, .control-group-gaia'
  );
  return normalizeTopLevelElements(candidates);
};

/**
 * 画面上のラベルフィールドDOM要素をレイアウト順に取得します
 */
export const getLabelElements = (root: Document | HTMLElement = document): HTMLElement[] => {
  const scope = getRecordRoot(root);
  const candidates = scope.querySelectorAll<HTMLElement>(
    '.control-label-field-gaia, .control-value-label-gaia'
  );
  return normalizeTopLevelElements(candidates);
};

const getMetaFieldIdSafe = (fieldCode: string): string | null => {
  try {
    return getMetaFieldId_UNSTABLE(fieldCode);
  } catch {
    return null;
  }
};

/**
 * グループコードからグループフィールドのDOM要素を解決します
 */
export const resolveGroupElement = (
  groupCode: string,
  catalog: FormLayoutCatalog | null,
  root: Document | HTMLElement = document
): HTMLElement | null => {
  const scope = getRecordRoot(root);

  // 1. 内部フィールドIDから .field-{id} を優先取得（詳細・追加・編集すべてで一意に特定可能）
  const fieldId = getMetaFieldIdSafe(groupCode);
  if (fieldId) {
    const byFieldId = scope.querySelector<HTMLElement>(`.field-${escapeCssIdent(fieldId)}`);
    if (byFieldId) {
      return byFieldId;
    }
  }

  // 2. フォールバック: レイアウト順のグループDOM一覧とカタログのインデックス照合
  const domGroups = getGroupElements(root);
  const entry = catalog?.groups.find((g) => g.code === groupCode);

  if (entry && catalog && domGroups.length === catalog.groups.length) {
    const byIndex = domGroups[entry.domIndex];
    if (byIndex) {
      return byIndex;
    }
  }

  // 3. フォールバック: グループラベル文言による一致
  const expectedLabel = entry?.label ?? groupCode;
  for (const groupEl of domGroups) {
    const labelEl = groupEl.querySelector<HTMLElement>('.group-label-gaia');
    if (normalizeText(labelEl?.textContent) === expectedLabel) {
      return groupEl;
    }
  }

  return null;
};

/**
 * ラベル識別キー（要素IDまたはテキスト）からラベルフィールドのDOM要素を解決します
 */
export const resolveLabelElement = (
  targetKey: string,
  catalog: FormLayoutCatalog | null,
  root: Document | HTMLElement = document
): HTMLElement | null => {
  const domLabels = getLabelElements(root);
  if (domLabels.length === 0) {
    return null;
  }

  const entry = catalog
    ? (catalog.labels.find((l) => l.elementId !== '' && l.elementId === targetKey) ??
      catalog.labels.find((l) => l.key === targetKey || l.text === targetKey))
    : undefined;

  // 1. レイアウト上の全ラベル数とDOM上のラベル数が一致する場合はインデックスで正確に特定
  if (entry && catalog && domLabels.length === catalog.totalLabelCount) {
    const byIndex = domLabels[entry.domIndex];
    if (byIndex) {
      return byIndex;
    }
  }

  // 2. フォールバック: テキスト一致で検索
  const expectedText = entry?.text || targetKey;
  if (expectedText) {
    for (const labelEl of domLabels) {
      if (normalizeText(labelEl.textContent) === expectedText) {
        return labelEl;
      }
    }
  }

  return null;
};

/**
 * 見出し定義一覧からDOM要素を解決し、画面上に存在する見出しのみを返却します
 */
export const resolveTocHeadings = (
  specs: TocHeadingSpec[],
  catalog: FormLayoutCatalog | null,
  options: {
    root?: Document | HTMLElement;
    resolveSpace?: (spaceId: string) => HTMLElement | null;
  } = {}
): ResolvedTocHeading[] => {
  const { root = document, resolveSpace = getSpaceElement } = options;
  const resolved: ResolvedTocHeading[] = [];

  for (const spec of specs) {
    let element: HTMLElement | null = null;
    if (spec.targetType === 'space') {
      element = resolveSpace(spec.targetKey);
    } else if (spec.targetType === 'group') {
      element = resolveGroupElement(spec.targetKey, catalog, root);
    } else if (spec.targetType === 'label') {
      element = resolveLabelElement(spec.targetKey, catalog, root);
    }

    if (!element) {
      continue;
    }

    const parentGroupElement = spec.parentGroupCode
      ? resolveGroupElement(spec.parentGroupCode, catalog, root)
      : null;

    resolved.push({
      ...spec,
      element,
      parentGroupElement,
    });
  }

  return resolved;
};

const isNodeInlineOrAttrHidden = (el: HTMLElement): boolean => {
  return Boolean(el.hidden) || el.style.display === 'none' || el.style.visibility === 'hidden';
};

const isNodeHidden = (el: HTMLElement): boolean => {
  if (isNodeInlineOrAttrHidden(el)) {
    return true;
  }
  if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') {
      return true;
    }
  }
  return false;
};

/**
 * グループ要素が現在折りたたまれている（閉じている）かを判定します
 *
 * kintone の実 DOM では .field-{id} の内側に .control-group-gaia がネストするケースもあるため、
 * 自身および配下のクラス・aria-expanded の双方を確認します（kintone はグループのネスト不可）。
 */
export const isGroupElementCollapsed = (groupElement: HTMLElement): boolean => {
  if (
    groupElement.classList.contains('control-group-gaia-collapsed') ||
    groupElement.querySelector('.control-group-gaia-collapsed') !== null
  ) {
    return true;
  }
  const labelButton = groupElement.querySelector<HTMLElement>(
    '.group-label-gaia[aria-expanded], [aria-expanded]'
  );
  if (labelButton?.getAttribute('aria-expanded') === 'false') {
    return true;
  }
  return false;
};

const hasHiddenAncestorUntil = (
  start: HTMLElement,
  stopExclusive: HTMLElement | null,
  options: {
    skipCollapsedContainerOf?: HTMLElement | null;
    inlineOnly?: boolean;
  } = {}
): boolean => {
  const { skipCollapsedContainerOf = null, inlineOnly = false } = options;
  let current: HTMLElement | null = start;
  const checkHidden = inlineOnly ? isNodeInlineOrAttrHidden : isNodeHidden;

  while (current && current !== stopExclusive) {
    // 折りたたみ中グループの直下・内側グループラッパー（.control-group-gaia 等）の display:none は
    // 折りたたみ表現であり「要素自体の非表示」ではないため除外する
    const isCollapsedGroupWrapper =
      skipCollapsedContainerOf !== null &&
      current !== start &&
      (current.parentElement === skipCollapsedContainerOf ||
        current.classList.contains('control-group-gaia') ||
        current.parentElement?.classList.contains('control-group-gaia') === true);

    if (!isCollapsedGroupWrapper && checkHidden(current)) {
      return true;
    }
    current = current.parentElement;
  }

  return false;
};

/**
 * 見出しの対象要素が画面上に表示されているかどうかを判定します
 *
 * - 他プラグイン（条件分岐・タブ等）や setFieldShown で非表示にされた要素は false を返します
 * - グループ自体が表示されている状態で「折りたたまれているだけ」の配下要素は、
 *   クリック時に自動展開（または親グループへ移動）できるため true（表示扱い）とします
 */
export const isHeadingTargetVisible = (
  heading: ResolvedTocHeading,
  rootBoundary: HTMLElement | null = document.querySelector<HTMLElement>(RECORD_ROOT_SELECTOR)
): boolean => {
  const { element, parentGroupElement } = heading;

  if (!element.isConnected) {
    return false;
  }

  if (parentGroupElement?.isConnected) {
    // 1. 親グループ自体（またはその先祖）が非表示なら配下も非表示
    if (hasHiddenAncestorUntil(parentGroupElement, rootBoundary)) {
      return false;
    }

    // 2. 親グループが閉じている間は、CSSルール由来の折りたたみ display:none を誤判定しないよう
    //    要素自身・行・コントロールへの明示的な非表示（hidden / inline style）のみを評価する
    const collapsed = isGroupElementCollapsed(parentGroupElement);
    return !hasHiddenAncestorUntil(element, parentGroupElement, {
      skipCollapsedContainerOf: collapsed ? parentGroupElement : null,
      inlineOnly: collapsed,
    });
  }

  return !hasHiddenAncestorUntil(element, rootBoundary);
};
