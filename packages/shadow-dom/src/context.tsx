import { createContext, useContext } from 'react';

export interface ShadowRootContextValue {
  /** プラグインの描画先の Shadow Root */
  shadowRoot: ShadowRoot;
  /**
   * ポータルの出力先。Shadow Root の直下にあり、Shadow Root のスタイルが当たる。
   *
   * 最上位レイヤー（top layer）ではなく、ホスト要素の中の通常の描画であることに注意する。
   * - 祖先（kintone の要素）の transform / filter / contain / overflow の影響を受けうる
   * - showModal() した <dialog> や popover の中から使うと、その背面に描画されて操作できなくなる
   *   （dialog の中のポップアップは dialog の中に描画するか、popover で重ねる）
   * 置き換えられるものは <dialog> や popover 属性で最上位レイヤーに描画し、これは置き換えが難しいものだけに使う。
   */
  portalContainer: HTMLElement;
}

const ShadowRootContext = createContext<ShadowRootContextValue | null>(null);

export const ShadowRootProvider = ShadowRootContext.Provider;

/** Shadow Root の中で描画されていればその情報を、そうでなければ null を返す */
export function useShadowRootContext(): ShadowRootContextValue | null {
  return useContext(ShadowRootContext);
}

/**
 * ポータルの出力先を返す。
 *
 * Shadow Root の外で描画されている場合は undefined を返す。
 * Radix や MUI は container が undefined なら document.body に出力するため、
 * Shadow DOM に移行していないプラグインでもこれまでどおりに動く。
 */
export function usePortalContainer(): HTMLElement | undefined {
  return useContext(ShadowRootContext)?.portalContainer;
}
