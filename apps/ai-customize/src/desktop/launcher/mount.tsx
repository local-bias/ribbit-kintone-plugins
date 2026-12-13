import { lazyStyleSheet, renderShadowDesktop } from '@repo/design-system/shadow';
import { store } from '@repo/jotai';
import { LAUNCHER_ROOT_ID } from '@/lib/constants';
import { PLUGIN_ID } from '@/lib/global';
import desktopCss from '@/styles/desktop-shadow.css?inline';
import type { BootstrapResult } from '../bootstrap';
import { whenBodyReady } from '../dom';
import { mutedIdsAtom, panelStateAtom, runtimeViewAtom, servicesAtom } from '../states/launcher';
import { LauncherApp } from './app';

const getDesktopStyleSheet = lazyStyleSheet(desktopCss);

/**
 * ランチャーをストアへつなぎ、Shadow Root 内で本文の末尾へ描画します
 *
 * `ComponentManager`(約760KB)は使わず、`@repo/design-system/shadow` の軽量ランタイムで隔離描画する
 *
 * @returns 実行基盤の状態が変わったときに呼ぶ関数
 */
export const startLauncher = (result: BootstrapResult): (() => void) => {
  const publish = () => store.set(runtimeViewAtom, result.view());
  store.set(servicesAtom, result.services);
  store.set(mutedIdsAtom, result.services.readMuted());
  store.set(panelStateAtom, result.services.readPanelState());
  publish();

  whenBodyReady(() => {
    const mount = renderShadowDesktop(<LauncherApp />, {
      container: document.body,
      key: PLUGIN_ID,
      styleSheets: [getDesktopStyleSheet()],
      isolateKeyboardEvents: 'editable',
    });
    mount.host.id = LAUNCHER_ROOT_ID;
  });
  return publish;
};
