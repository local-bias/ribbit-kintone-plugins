import createCache, { type EmotionCache } from '@emotion/cache';
import { CacheProvider } from '@emotion/react';
import type { ReactNode } from 'react';
import {
  createShadowCore,
  findHost,
  HOST_ATTRIBUTE,
  type KeyboardIsolation,
  PORTAL_CLASS_NAME,
  ROOT_CLASS_NAME,
  unmountDisconnectedMounts,
} from './core';
import { getBaseStyleSheet } from './style-sheet';

export { HOST_ATTRIBUTE, type KeyboardIsolation, PORTAL_CLASS_NAME, ROOT_CLASS_NAME };

export interface ShadowMountOptions {
  /** ホスト要素を追加する先（kintone のスペースやカスタムビューの要素） */
  container: HTMLElement;
  /**
   * プラグインを識別するキー（プラグインIDを推奨）。
   * 同じページに複数のプラグインや版（OSS版とPlus版など）が載っても混ざらないよう、プラグインごとに変える。
   */
  key: string;
  /** 共通のスタイルシートの後ろに追加するスタイルシート */
  styleSheets?: readonly CSSStyleSheet[];
  /** キーボードイベントをホスト要素より外に伝えないようにする（既定: true） */
  isolateKeyboardEvents?: KeyboardIsolation;
}

export interface ShadowMount {
  readonly host: HTMLElement;
  readonly shadowRoot: ShadowRoot;
  /** Shadow Root の中に描画する。emotion のキャッシュと Shadow Root の Context を自動で与える */
  render(node: ReactNode): void;
  /** React ルートを破棄し、ホスト要素をページから取り除く */
  unmount(): void;
}

const mountsByHost = new Map<HTMLElement, ShadowMount>();

/**
 * 1つのマウントポイントに Shadow Root を1つ作り、その中に React ルートを作る。
 *
 * `app.record.index.show` などは同じページで何度も発火するため、何度呼んでも安全にしてある。
 * - 同じコンテナとキーで呼ぶと、既存のマウントをそのまま返す（attachShadow や createRoot を重ねない）
 * - kintone が要素を作り直してページから切り離されたホスト要素は、次に呼ばれたときに片付ける
 */
export function mountShadowApp(options: ShadowMountOptions): ShadowMount {
  unmountDisconnectedMounts(mountsByHost);

  const existingHost = findHost(options.container, options.key);
  if (existingHost) {
    const existing = mountsByHost.get(existingHost);
    if (existing) {
      return existing;
    }
    // 別のバンドルが作ったなど、管理外のホスト要素は作り直す
    existingHost.remove();
  }

  return createMount(options);
}

function createMount(options: ShadowMountOptions): ShadowMount {
  const { container, key, styleSheets = [], isolateKeyboardEvents = true } = options;

  const core = createShadowCore({
    container,
    key,
    styleSheets: [getBaseStyleSheet(), ...styleSheets],
    isolateKeyboardEvents,
    createNodeWrapper: (shadowRoot) => {
      const emotionCache = createEmotionCache(key, shadowRoot);
      return (node) => <CacheProvider value={emotionCache}>{node}</CacheProvider>;
    },
    onUnmount: (host) => {
      mountsByHost.delete(host);
    },
  });

  const mount: ShadowMount = {
    host: core.host,
    shadowRoot: core.shadowRoot,
    render: core.render,
    unmount: core.unmount,
  };

  mountsByHost.set(core.host, mount);
  return mount;
}

/**
 * emotion（@emotion/styled と MUI）のスタイルの挿入先を Shadow Root にする。
 *
 * emotion のキーには英小文字とハイフンしか使えないため、それ以外の文字はハイフンに置き換える。
 */
export function createEmotionCache(key: string, shadowRoot: ShadowRoot): EmotionCache {
  const emotionKey = `rb-${key.toLowerCase().replace(/[^a-z-]/g, '-')}`;
  return createCache({ key: emotionKey, container: shadowRoot });
}
