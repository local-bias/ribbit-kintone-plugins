import createCache, { type EmotionCache } from '@emotion/cache';
import { CacheProvider } from '@emotion/react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { type ShadowRootContextValue, ShadowRootProvider } from './context';
import { getBaseStyleSheet } from './style-sheet';

/** ホスト要素に付ける属性。値はマウント時に指定したキー */
export const HOST_ATTRIBUTE = 'data-rb-plugin';
/** アプリ本体を描画する要素のクラス名 */
export const ROOT_CLASS_NAME = 'rb-root';
/** ポータルの出力先の要素のクラス名 */
export const PORTAL_CLASS_NAME = 'rb-portal';

/**
 * ホスト要素より外に伝えないイベント。
 *
 * Shadow Root の外から見ると event.target がホスト要素（div）に付け替えられるため、
 * kintone や顧客のカスタマイズのグローバルなキーボードショートカットが、
 * 入力欄での入力を「入力欄以外でのキー操作」と誤って判定してしまう。
 */
const ISOLATED_EVENT_TYPES = ['keydown', 'keyup', 'keypress'] as const;

/**
 * 文字や選択肢を入力する要素。contenteditable は isContentEditable で判定する。
 * MUI の Select は div[role="combobox"] で、文字を打つと選択肢へ移る（タイプアヘッド）ため含める
 */
const EDITABLE_SELECTOR = 'input, textarea, select, [role="combobox"], [role="textbox"]';

/**
 * キーボードイベントをホスト要素より外に伝えるかどうか。
 * - true: すべて止める
 * - 'editable': 入力欄（input / textarea / select / contenteditable）で起きたものだけ止める。
 *   ボタンなどで起きたものは外に伝わるため、document や window で keydown を受けるライブラリ
 *   （dnd-kit の KeyboardSensor など）が動く。外側のショートカットが入力中に誤って動くことは防げる
 * - false: 止めない
 */
export type KeyboardIsolation = boolean | 'editable';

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
  unmountDisconnected();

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

function unmountDisconnected(): void {
  for (const [host, mount] of mountsByHost) {
    if (!host.isConnected) {
      mount.unmount();
    }
  }
}

function findHost(container: HTMLElement, key: string): HTMLElement | undefined {
  // キーを CSS セレクタに埋め込まずに済むよう、直下の子要素を属性で比較する
  return Array.from(container.children).find(
    (child): child is HTMLElement =>
      child instanceof HTMLElement && child.getAttribute(HOST_ATTRIBUTE) === key
  );
}

function createMount(options: ShadowMountOptions): ShadowMount {
  const { container, key, styleSheets = [], isolateKeyboardEvents = true } = options;

  const host = document.createElement('div');
  host.setAttribute(HOST_ATTRIBUTE, key);
  const shadowRoot = host.attachShadow({ mode: 'open' });
  shadowRoot.adoptedStyleSheets = [getBaseStyleSheet(), ...styleSheets];

  const appElement = document.createElement('div');
  appElement.className = ROOT_CLASS_NAME;
  // MUI はポータル先の親が DocumentFragment（Shadow Root）のとき body をスクロールロックするため、直下に置く
  const portalElement = document.createElement('div');
  portalElement.className = PORTAL_CLASS_NAME;
  shadowRoot.append(appElement, portalElement);

  if (isolateKeyboardEvents) {
    const listener =
      isolateKeyboardEvents === 'editable' ? stopPropagationFromEditable : stopPropagation;
    for (const type of ISOLATED_EVENT_TYPES) {
      host.addEventListener(type, listener);
    }
  }

  container.appendChild(host);

  const root = createRoot(appElement);
  const emotionCache = createEmotionCache(key, shadowRoot);
  const context: ShadowRootContextValue = { shadowRoot, portalContainer: portalElement };
  let isUnmounted = false;

  const mount: ShadowMount = {
    host,
    shadowRoot,
    render(node) {
      if (isUnmounted) {
        return;
      }
      root.render(
        <ShadowRootProvider value={context}>
          <CacheProvider value={emotionCache}>{node}</CacheProvider>
        </ShadowRootProvider>
      );
    },
    unmount() {
      if (isUnmounted) {
        return;
      }
      isUnmounted = true;
      mountsByHost.delete(host);
      root.unmount();
      host.remove();
    },
  };

  mountsByHost.set(host, mount);
  return mount;
}

function stopPropagation(event: Event): void {
  event.stopPropagation();
}

function stopPropagationFromEditable(event: Event): void {
  // event.target はホスト要素に付け替えられているため、Shadow Root の中の本来の発生元を見る
  const origin = event.composedPath()[0];
  if (
    origin instanceof HTMLElement &&
    (origin.isContentEditable || origin.matches(EDITABLE_SELECTOR))
  ) {
    event.stopPropagation();
  }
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
