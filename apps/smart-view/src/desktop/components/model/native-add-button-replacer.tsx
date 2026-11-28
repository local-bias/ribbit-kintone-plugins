import styled from '@emotion/styled';
import { Add as AddIcon } from '@mui/icons-material';
import { Tooltip } from '@mui/material';
import { useAtomValue, useSetAtom } from '@repo/jotai';
import { lazyStyleSheet, ShadowPortal } from '@repo/shadow-dom';
import { useEffect, useState } from 'react';
import { handleIframeCreateOpenAtom } from '@/desktop/states/create-mode';
import { pluginConditionAtom } from '@/desktop/states/plugin';
import { PLUGIN_ID } from '@/lib/global';
import { t } from '@/lib/i18n';

const NATIVE_SELECTOR = '.gaia-argoui-app-menu-add';
const HOST_DATA_ATTR = 'data-ksvp-add-button-host';

/**
 * ボタンを置くホスト要素（kintone のツールバーの中）のスタイル。
 * 共通のスタイルはホスト要素を display: block にするため、同じレイヤーで上書きして標準ボタンと横に並べる
 */
const getHostStyleSheet = lazyStyleSheet(`@layer reset {
  :host {
    display: inline-flex !important;
    align-items: center !important;
    vertical-align: middle !important;
  }
}`);

/**
 * kintone標準の新規レコード追加ボタン（`.gaia-argoui-app-menu-add`）を非表示にし、
 * 同じ位置にプラグイン独自のボタンをPortalで描画する。
 * ボタンはプラグインの Shadow Root の外（kintone のツールバー）にあるため、ホスト要素に別の Shadow Root を付けて描画する。
 *
 * 標準ボタンと同じく「グレーの円に白の+アイコン、ホバーで青背景」のデザインとする。
 */
const ReplacementButton = styled.button`
  width: 32px;
  height: 32px;
  padding: 0;
  margin-right: 10px;
  border: 0;
  border-radius: 50%;
  background-color: #f0f0f0;
  color: #888888;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  vertical-align: middle;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;

  &:hover {
    background-color: #3498db;
    color: #ffffff;
  }

  &:focus-visible {
    outline: 2px solid #3498db;
    outline-offset: 2px;
  }

  & svg {
    width: 20px;
    height: 20px;
  }
`;

/**
 * 標準ボタンを探し、見つかったら非表示にしてPortal用のホスト要素を挿入する。
 * `app.record.index.show` が改ページなしに複数回発火すると、kintone側がツールバー内に
 * `.gaia-argoui-app-menu-add` を新たに追加し直すことがある。初回発見時点で監視を止めてしまうと
 * 後から現れた標準ボタンを非表示にできず、ボタンが重複表示されてしまうため、
 * enabled の間は MutationObserver を止めずに継続監視し、見つかった標準ボタンを都度すべて非表示にする。
 */
const useNativeAddButtonHost = (enabled: boolean): HTMLElement | null => {
  const [host, setHost] = useState<HTMLElement | null>(null);

  useEffect(() => {
    if (!enabled) {
      setHost(null);
      return;
    }

    let cancelled = false;
    let hostEl: HTMLElement | null = null;
    const hiddenElements = new Map<HTMLElement, string>();

    const hideNative = (native: HTMLElement) => {
      if (hiddenElements.has(native)) return;
      hiddenElements.set(native, native.style.display);
      native.style.display = 'none';
    };

    const sync = () => {
      if (cancelled) return;

      // kintone側の再描画でDOMから切り離された古いノードへの参照を溜め込まないよう掃除する
      hiddenElements.forEach((_, native) => {
        if (!native.isConnected) {
          hiddenElements.delete(native);
        }
      });

      const natives = document.querySelectorAll<HTMLElement>(NATIVE_SELECTOR);
      if (natives.length === 0) return;

      // ホスト要素がまだ無い、あるいはkintone側の再描画でDOMから外れていたら作り直す
      if (!hostEl?.isConnected) {
        const anchor = natives[0];
        const anchorParent = anchor?.parentElement;
        if (!anchorParent) return;
        const existingHost = anchorParent.querySelector<HTMLElement>(`[${HOST_DATA_ATTR}]`);
        if (existingHost) {
          hostEl = existingHost;
        } else {
          // 表示はホスト要素の Shadow Root のスタイル（getHostStyleSheet）で指定する
          const span = document.createElement('span');
          span.setAttribute(HOST_DATA_ATTR, '');
          anchorParent.insertBefore(span, anchor);
          hostEl = span;
        }
        setHost(hostEl);
      }

      natives.forEach(hideNative);
    };

    sync();

    // 標準ボタンが未描画のケースや、再発火で新たに追加されるケースの両方に対応する
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      cancelled = true;
      observer.disconnect();
      hiddenElements.forEach((originalDisplay, native) => {
        native.style.display = originalDisplay;
      });
      if (hostEl?.parentElement) {
        hostEl.parentElement.removeChild(hostEl);
      }
    };
  }, [enabled]);

  return host;
};

export default function NativeAddButtonReplacer() {
  const condition = useAtomValue(pluginConditionAtom);
  const onOpen = useSetAtom(handleIframeCreateOpenAtom);
  const enabled = !!condition?.isRecordCreateReplaced;
  const host = useNativeAddButtonHost(enabled);

  if (!enabled || !host) return null;

  return (
    <ShadowPortal
      host={host}
      cacheKey={`${PLUGIN_ID}-add-button`}
      styleSheets={[getHostStyleSheet()]}
    >
      {/*
       * ツールチップの見た目は ShadowPortal の emotion キャッシュ（このホスト要素の Shadow Root）に入るため、
       * プラグインの Shadow Root のポータル用の要素ではなく、同じ Shadow Root の中に描画する。
       * fixed で配置し、ツールバーの overflow で切れないようにする
       */}
      <Tooltip
        title={t('desktop.app.newRecord.button')}
        slotProps={{ popper: { disablePortal: true, popperOptions: { strategy: 'fixed' } } }}
      >
        <ReplacementButton
          type='button'
          aria-label={t('desktop.app.newRecord.button')}
          onClick={() => onOpen(null)}
        >
          <AddIcon />
        </ReplacementButton>
      </Tooltip>
    </ShadowPortal>
  );
}
