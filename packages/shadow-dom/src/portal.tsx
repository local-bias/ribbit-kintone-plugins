import type { EmotionCache } from '@emotion/cache';
import { CacheProvider } from '@emotion/react';
import { type ReactNode, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { createEmotionCache, ROOT_CLASS_NAME } from './mount';
import { getBaseStyleSheet } from './style-sheet';

export interface ShadowPortalProps {
  /**
   * Shadow Root を付ける要素。kintone のツールバーなど、プラグインの Shadow Root の外にある要素を渡す。
   * カスタム要素ではなく、div や span を使うこと
   */
  host: HTMLElement;
  /** emotion のキャッシュのキー（プラグインIDと用途を組み合わせる。英小文字とハイフン以外はハイフンに置き換える） */
  cacheKey: string;
  /**
   * 共通のスタイルシートの後ろに追加するスタイルシート。
   * 共通のスタイルはホスト要素を display: block にする。インラインで並べたい場合は、
   * `@layer reset { :host { display: inline-flex !important; } }` のように同じレイヤーで上書きする
   */
  styleSheets?: readonly CSSStyleSheet[];
  children: ReactNode;
}

interface PortalShadow {
  target: HTMLElement;
  cache: EmotionCache;
}

const portalShadows = new WeakMap<HTMLElement, PortalShadow>();

/** ホスト要素ごとに1度だけ Shadow Root を作る（再レンダリングや再マウントで attachShadow を重ねない） */
function getPortalShadow(
  host: HTMLElement,
  cacheKey: string,
  styleSheets: readonly CSSStyleSheet[]
): PortalShadow {
  const existing = portalShadows.get(host);
  if (existing) {
    return existing;
  }
  const shadowRoot = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  shadowRoot.adoptedStyleSheets = [getBaseStyleSheet(), ...styleSheets];
  const target = document.createElement('div');
  target.className = ROOT_CLASS_NAME;
  shadowRoot.replaceChildren(target);
  const portalShadow: PortalShadow = { target, cache: createEmotionCache(cacheKey, shadowRoot) };
  portalShadows.set(host, portalShadow);
  return portalShadow;
}

/**
 * プラグインの Shadow Root の外にある要素へ、別の Shadow Root を介してポータルで描画する。
 *
 * createPortal で外側の要素に直接描画すると、emotion のスタイルはプラグインの Shadow Root に入るため当たらず、
 * kintone や顧客の CSS の影響も受ける。ホスト要素に Shadow Root を付け、その中に emotion のスタイルを入れる。
 *
 * React のツリーはつながったままなので、Context（Jotai や MUI のテーマ）はそのまま使える。
 *
 * 注意: 中の MUI のポップアップ（Tooltip など）は、テーマの設定どおりプラグインの Shadow Root 内の
 * ポータル用の要素に出力される一方、スタイルはこのホスト要素の Shadow Root に入るため、見た目が当たらない。
 * ポップアップは disablePortal にして、同じ Shadow Root の中に描画すること。
 */
export function ShadowPortal({ host, cacheKey, styleSheets = [], children }: ShadowPortalProps) {
  // styleSheets は作成時の1度だけ使う
  // biome-ignore lint/correctness/useExhaustiveDependencies: ホスト要素ごとに1度だけ作る
  const { target, cache } = useMemo(() => getPortalShadow(host, cacheKey, styleSheets), [host]);
  return createPortal(<CacheProvider value={cache}>{children}</CacheProvider>, target);
}
